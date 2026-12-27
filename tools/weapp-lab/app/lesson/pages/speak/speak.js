// 录音三道关：后台隐私指引声明 → 用户同意隐私 → 麦克风授权。每一道失败都要有话说。
const REC = { duration: 15000, sampleRate: 16000, numberOfChannels: 1, encodeBitRate: 48000, format: 'mp3' }
Page({
  data: { recording: false, playing: false, file: '', say: '', log: '', askPrivacy: false },
  onLoad(q) {
    this.src = q.src ? decodeURIComponent(q.src) : '' // 微信不会替你解码 query
    this.rm = wx.getRecorderManager()
    this.rm.onStart(() => { this.setData({ recording: true }); this.log('开始录') })
    this.rm.onStop(r => { this.setData({ recording: false, file: r.tempFilePath }); this.log('录完 ' + (r.fileSize > 0 ? '有声' : '空')) })
    this.rm.onError(e => { this.setData({ recording: false }); this.log('录音失败：' + this.explain(e)) })
    if (wx.onNeedPrivacyAuthorization) wx.onNeedPrivacyAuthorization(resolve => { this._resolve = resolve; this.setData({ askPrivacy: true }) })
  },
  onUnload() { this.audio && this.audio.destroy(); this.rm && this.data.recording && this.rm.stop() },
  explain(e) {
    if (e.errno === 112) return '后台没声明麦克风'
    if (e.errno === 103 || e.errno === 104) return '你没同意隐私说明'
    if (/auth deny|authorize/.test(e.errMsg)) return '麦克风没授权'
    return e.errMsg
  },
  log(s) { this.setData({ log: this.data.log + s + '\n' }) },
  sound(src) {
    if (this.audio) this.audio.destroy()
    const a = this.audio = wx.createInnerAudioContext()
    a.onPlay(() => this.setData({ playing: true }))
    a.onEnded(() => { this.setData({ playing: false }); this.log('播完') })
    a.onError(e => { this.setData({ playing: false }); this.log('放不出来 ' + e.errCode) })
    a.src = src
    a.play()
  },
  play() { this.sound(this.src) },
  playback() { this.sound(this.data.file) },
  toggle() { this.data.recording ? this.rm.stop() : this.rm.start(REC) },
  agree() { this.setData({ askPrivacy: false }); this._resolve({ buttonId: 'agree-btn', event: 'agree' }) },
  refuse() { this.setData({ askPrivacy: false }); this._resolve({ event: 'disagree' }) },
  readPrivacy() { wx.openPrivacyContract({}) },
  onSay(e) { this.setData({ say: e.detail.value }) }
})
