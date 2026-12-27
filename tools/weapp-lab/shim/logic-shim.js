/* 逻辑线程补丁。拼在编译产物 logic.js 最前面，只在本地实验室生效，绝不进正式包。
   补 dimina 网页容器缺的几样：同步存储、音频、录音、隐私授权、震动。 */
;(function () {
  if (typeof wx === 'undefined' || wx.__labShim) return
  var host = function (name, params) { return new Promise(function (ok, no) { wx[name](Object.assign({}, params, { success: ok, fail: no })) }) }
  var put = function (k, v) { try { wx[k] = v } catch (e) { console.error('[lab] 挂不上 wx.' + k, e.message) } }
  put('__labShim', true)

  /* 1. 同步存储：内存表 + 异步落盘。初值由宿主在启动前写进 __LAB_SEED__。 */
  var mem = new Map(Object.entries(typeof __LAB_SEED__ === 'object' && __LAB_SEED__ ? __LAB_SEED__ : {}))
  var clone = function (v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)) }
  var over = function (v) { return JSON.stringify(v === undefined ? null : v).length > 1024 * 1024 }
  put('setStorageSync', function (k, v) { if (over(v)) throw new Error('setStorageSync:fail entry size limit reached'); mem.set(k, clone(v)); wx.setStorage({ key: k, data: v }) })
  put('getStorageSync', function (k) { return mem.has(k) ? clone(mem.get(k)) : '' })
  put('removeStorageSync', function (k) { mem.delete(k); wx.removeStorage({ key: k }) })
  put('clearStorageSync', function () { mem.clear(); wx.clearStorage({}) })
  put('getStorageInfoSync', function () { return { keys: Array.from(mem.keys()), currentSize: Math.ceil(JSON.stringify(Array.from(mem)).length / 1024), limitSize: 10240 } })

  mem.forEach(function (v, k) { wx.setStorage({ key: k, data: v }) })

  /* 2. 事件总线：宿主 → 逻辑线程 */
  var subs = {}
  wx.onLabEvent(function (m) { (subs[m.id] || []).slice().forEach(function (f) { f(m) }) })

  /* 3. InnerAudioContext */
  var AUDIO_EV = ['Canplay', 'Play', 'Pause', 'Stop', 'Ended', 'TimeUpdate', 'Error', 'Waiting', 'Seeking', 'Seeked']
  var seq = 0
  put('createInnerAudioContext', function () {
    var id = 'a' + (++seq), h = {}, st = { src: '', volume: 1, loop: false, autoplay: false, playbackRate: 1, startTime: 0, obeyMuteSwitch: true, paused: true, duration: 0, currentTime: 0, buffered: 0 }
    var send = function (op, v) { return wx.labAudio({ id: id, op: op, value: v }) }
    subs[id] = [function (m) {
      if (m.duration !== undefined) st.duration = m.duration
      if (m.currentTime !== undefined) st.currentTime = m.currentTime
      if (m.type === 'Play') st.paused = false
      if (m.type === 'Pause' || m.type === 'Stop' || m.type === 'Ended') st.paused = true
      ;(h[m.type] || []).slice().forEach(function (f) { f(m.detail || {}) })
    }]
    var ctx = {
      play: function () { send('play') }, pause: function () { send('pause') }, stop: function () { send('stop') },
      seek: function (t) { send('seek', t) }, destroy: function () { send('destroy'); delete subs[id] }
    }
    AUDIO_EV.forEach(function (n) {
      ctx['on' + n] = function (f) { (h[n] = h[n] || []).push(f) }
      ctx['off' + n] = function (f) { h[n] = f ? (h[n] || []).filter(function (x) { return x !== f }) : [] }
    })
    Object.keys(st).forEach(function (k) {
      Object.defineProperty(ctx, k, { enumerable: true, get: function () { return st[k] }, set: function (v) { st[k] = v; send('set', { k: k, v: v }) } })
    })
    return ctx
  })
  put('setInnerAudioOption', function (o) { o && o.success && o.success({ errMsg: 'setInnerAudioOption:ok' }) })

  /* 4. 隐私授权。规则照官方：没声明 → errno 112；没同意 → 先走 onNeedPrivacyAuthorization，没人接就当官方弹窗。 */
  var priv = { need: null, waiting: [] }
  var ask = function (api) {
    return host('labPrivacy', { op: 'state', api: api }).then(function (s) {
      if (!s.declared) return Promise.reject({ errMsg: api + ':fail api scope is not declared in the privacy agreement', errno: 112 })
      if (s.agreed) return
      return new Promise(function (ok, no) {
        var done = function (r) {
          if (r && r.event === 'exposureAuthorization') return
          var yes = r && r.event === 'agree'
          host('labPrivacy', { op: 'answer', yes: !!yes, buttonId: r && r.buttonId }).then(function () { yes ? ok() : no({ errMsg: api + ':fail privacy permission is not authorized', errno: 104 }) })
        }
        if (priv.need) priv.need(done, { referrer: api })
        else host('labPrivacy', { op: 'official' }).then(function (r) { done({ event: r.yes ? 'agree' : 'disagree' }) })
      })
    })
  }
  put('onNeedPrivacyAuthorization', function (f) { priv.need = f })
  put('requirePrivacyAuthorize', function (o) { o = o || {}; ask('requirePrivacyAuthorize').then(function () { var r = { errMsg: 'requirePrivacyAuthorize:ok' }; o.success && o.success(r); o.complete && o.complete(r) }, function (e) { o.fail && o.fail(e); o.complete && o.complete(e) }) })
  put('getPrivacySetting', function (o) { o = o || {}; host('labPrivacy', { op: 'state', api: 'getPrivacySetting' }).then(function (s) { var r = { needAuthorization: !s.agreed, privacyContractName: '《活字报小程序隐私保护指引》', errMsg: 'getPrivacySetting:ok' }; o.success && o.success(r); o.complete && o.complete(r) }) })
  put('openPrivacyContract', function (o) { o = o || {}; host('labPrivacy', { op: 'open' }).then(function (r) { o.success && o.success(r); o.complete && o.complete(r) }) })

  /* 5. RecorderManager：全局唯一。先过隐私，再过麦克风授权，再录。 */
  var rec = null
  put('getRecorderManager', function () {
    if (rec) return rec
    var h = {}, fire = function (n, d) { (h[n] || []).slice().forEach(function (f) { f(d || {}) }) }
    subs.rec = [function (m) { fire(m.type, m.detail) }]
    rec = {
      start: function (o) { ask('startRecord').then(function () { return wx.labRecorder({ op: 'start', value: o || {} }) }).catch(function (e) { fire('Error', { errMsg: 'operateRecorder:' + String(e.errMsg || e.message).replace(/^[^:]*:/, ''), errno: e.errno }) }) },
      stop: function () { wx.labRecorder({ op: 'stop' }) }, pause: function () { wx.labRecorder({ op: 'pause' }) }, resume: function () { wx.labRecorder({ op: 'resume' }) }
    }
    ;['Start', 'Stop', 'Pause', 'Resume', 'Error', 'FrameRecorded', 'InterruptionBegin', 'InterruptionEnd'].forEach(function (n) { rec['on' + n] = function (f) { h[n] = [f] } })
    return rec
  })

  /* 6. 震动：记一笔就算 */
  ;['vibrateShort', 'vibrateLong'].forEach(function (n) { put(n, function (o) { o = o || {}; wx.labNote({ kind: n, value: o.type || '' }); o.success && o.success({ errMsg: n + ':ok' }); o.complete && o.complete({ errMsg: n + ':ok' }) }) })
})()
