/* 宿主页补丁：在浏览器主线程里真正播放、录音、发请求。只在本地实验室用。 */
;(() => {
  if (window !== window.top) return
  const opt = Object.assign({ privacyDeclared: true, privacyAgreed: false, officialPrivacyAnswer: true, allowHosts: null }, window.__LAB_OPTIONS__ || {})
  const lab = window.__lab = { opt, notes: [], audio: [], requests: [], privacy: { agreed: opt.privacyAgreed, log: [] } }
  let emitId, emitApp
  const emit = m => emitId && emitApp.createCallbackFunction(emitId)(m)
  const cb = (self, id, v) => id && self.createCallbackFunction(id)?.(v)
  const players = {}
  const media = {}
  const hostAllowed = url => { if (!opt.allowHosts) return true; const u = new URL(url, location.href); return opt.allowHosts.includes(u.host) }

  window.labApis = {
    onLabEvent({ success }) { emitId = success; emitApp = this },
    offLabEvent() { emitId = null },
    getUserInfo({ success, complete }) { const r = { errMsg: 'ok' }; cb(this, success, r); cb(this, complete, r) }, // 只给隐私同意按钮借道用
    openSetting({ success, complete }) { lab.notes.push({ kind: 'openSetting' }); const r = { authSetting: { 'scope.record': !!opt.micAfterSetting }, errMsg: 'openSetting:ok' }; cb(this, success, r); cb(this, complete, r) },
    labNote(p) { lab.notes.push({ kind: p.kind, value: p.value }) },
    labAudio({ id, op, value }) {
      const a = players[id] ||= Object.assign(new Audio(), { preload: 'auto' })
      if (!a.__on) {
        a.__on = true
        const E = (dom, wxn, d) => a.addEventListener(dom, () => { if (a.__dead) return; lab.audio.push([id, wxn, a.__src]); emit({ id, type: wxn, duration: Number.isFinite(a.duration) ? a.duration : 0, currentTime: a.currentTime, detail: d?.() }) })
        E('canplay', 'Canplay'); E('play', 'Play'); E('ended', 'Ended'); E('waiting', 'Waiting'); E('seeking', 'Seeking'); E('seeked', 'Seeked')
        a.addEventListener('pause', () => { if (!a.ended && !a.__stopping) { lab.audio.push([id, 'Pause', a.__src]); emit({ id, type: 'Pause', currentTime: a.currentTime }) } })
        a.addEventListener('timeupdate', () => emit({ id, type: 'TimeUpdate', duration: Number.isFinite(a.duration) ? a.duration : 0, currentTime: a.currentTime }))
        a.addEventListener('error', () => { lab.audio.push([id, 'Error', a.__src]); emit({ id, type: 'Error', detail: { errCode: 10002, errMsg: 'MediaError code ' + (a.error?.code || '?') } }) })
      }
      const go = () => a.play().catch(e => { if (e.name !== 'AbortError' && !a.error) emit({ id, type: 'Error', detail: { errCode: -1, errMsg: String(e.message) } }) })
      if (op === 'set') {
        const { k, v } = value
        if (k === 'src') { a.__src = v; a.src = media[v] || v; if (a.autoplay) go() }
        else if (k === 'volume') a.volume = v
        else if (k === 'loop') a.loop = v
        else if (k === 'autoplay') { a.autoplay = v; if (v && a.src) go() }
        else if (k === 'playbackRate') a.playbackRate = v
      } else if (op === 'play') go()
      else if (op === 'pause') a.pause()
      else if (op === 'stop') { a.__stopping = true; a.pause(); a.currentTime = 0; setTimeout(() => { a.__stopping = false }, 0); lab.audio.push([id, 'Stop', a.__src]); emit({ id, type: 'Stop', currentTime: 0 }) }
      else if (op === 'seek') a.currentTime = value
      else if (op === 'destroy') { a.__dead = true; a.pause(); delete players[id] }
    },
    labPrivacy({ op, api, yes, buttonId, success }) {
      lab.privacy.log.push([op, api ?? yes ?? ''])
      if (op === 'answer') lab.privacy.agreed = yes
      if (op === 'official') return cb(this, success, { yes: opt.officialPrivacyAnswer })
      cb(this, success, { declared: opt.privacyDeclared, agreed: lab.privacy.agreed, buttonId })
    },
    async labRecorder({ op, value }) {
      const R = lab.rec ||= {}
      const fail = m => emit({ id: 'rec', type: 'Error', detail: { errMsg: 'operateRecorder:fail ' + m } })
      if (op === 'start') {
        const bad = { 8000: [16000, 48000], 16000: [24000, 96000], 22050: [32000, 128000], 24000: [32000, 128000], 32000: [48000, 192000], 44100: [64000, 320000], 48000: [64000, 320000] }
        const sr = value.sampleRate || 8000, br = value.encodeBitRate || 48000
        if (!bad[sr] || br < bad[sr][0] || br > bad[sr][1]) return fail('encodeBitRate not match sampleRate')
        if ((value.duration || 60000) > 600000) return fail('duration out of range')
        let stream
        try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }) } catch (e) { return fail('auth deny (' + e.name + ')') }
        const mr = R.mr = new MediaRecorder(stream), chunks = []; const t0 = Date.now()
        mr.ondataavailable = e => chunks.push(e.data)
        mr.onstop = () => {
          stream.getTracks().forEach(t => t.stop()); clearTimeout(R.t)
          const blob = new Blob(chunks, { type: mr.mimeType }), path = 'http://tmp/rec_' + Date.now() + '.' + (value.format || 'aac')
          media[path] = URL.createObjectURL(blob)
          emit({ id: 'rec', type: 'Stop', detail: { tempFilePath: path, duration: Date.now() - t0, fileSize: blob.size } })
        }
        mr.start(); R.t = setTimeout(() => mr.state !== 'inactive' && mr.stop(), value.duration || 60000)
        emit({ id: 'rec', type: 'Start' })
      } else if (op === 'stop') R.mr && R.mr.state !== 'inactive' ? R.mr.stop() : fail('recorder not start')
      else if (op === 'pause') { R.mr?.pause(); emit({ id: 'rec', type: 'Pause' }) }
      else if (op === 'resume') { R.mr?.resume(); emit({ id: 'rec', type: 'Resume' }) }
    },
    async request(p) {
      const { url, method = 'GET', data, header = {}, dataType = 'json', responseType = 'text', timeout = 60000, success, fail, complete } = p
      lab.requests.push({ url, method, header: Object.keys(header) })
      const end = (id, r) => { cb(this, id, r); cb(this, complete, r) }
      if (!hostAllowed(url)) return end(fail, { errMsg: 'request:fail url not in domain list', errno: 600002 })
      try {
        const h = new Headers(header); let body
        if (method !== 'GET' && method !== 'HEAD' && data !== undefined) { body = typeof data === 'string' ? data : JSON.stringify(data); if (!h.has('content-type')) h.set('content-type', 'application/json') }
        const r = await fetch(url, { method, headers: h, body, signal: AbortSignal.timeout(timeout) })
        let out = await r.text(); if (dataType === 'json' && responseType === 'text') { try { out = JSON.parse(out) } catch {} }
        end(success, { statusCode: r.status, data: out, header: Object.fromEntries(r.headers), cookies: [], errMsg: 'request:ok' })
      } catch (e) { end(fail, { errMsg: 'request:fail ' + (e.name === 'TimeoutError' ? 'timeout' : e.message), errno: e.name === 'TimeoutError' ? 5 : 600001 }) }
    },
    async downloadFile({ url, success, fail, complete }) {
      lab.requests.push({ url, method: 'DOWNLOAD' })
      const end = (id, r) => { cb(this, id, r); cb(this, complete, r) }
      if (!hostAllowed(url)) return end(fail, { errMsg: 'downloadFile:fail url not in domain list', errno: 600002 })
      try { const r = await fetch(url), b = await r.blob(), path = 'http://tmp/dl_' + Date.now() + '_' + url.split('/').pop(); media[path] = URL.createObjectURL(b); end(success, { statusCode: r.status, tempFilePath: path, errMsg: 'downloadFile:ok' }) }
      catch (e) { end(fail, { errMsg: 'downloadFile:fail ' + e.message }) }
    }
  }
})()
