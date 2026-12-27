// 小程序这边的平台接口。和 web/plat.js 一一对应：存储、声音、录音、跳转、文件。
const TABS = ['', 'press', 'case', 'house']; const HOME = '/pages/index/index', SUB = '/pages/sub/sub';
const mute = () => {}; const pro = (f, o = {}) => new Promise((ok, no) => f({ ...o, success: ok, fail: no }));
export function makePlat({ MEDIA_BASE }, files, home) {
  const info = () => (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()), base = () => (wx.getAppBaseInfo ? wx.getAppBaseInfo() : wx.getSystemInfoSync());
  const kv = { get: k => { const v = wx.getStorageSync(k); return v === '' || v === undefined ? null : v; }, set: (k, v) => wx.setStorageSync(k, v), del: k => wx.removeStorageSync(k) };
  const json = n => new Promise((ok, no) => (files[n] ? files[n](ok, e => no(e || new Error('取不到 ' + n))) : no(new Error('没有 ' + n))));
  /* 发音：全程一个播放器，新的顶掉旧的 */
  const src = p => (/^(https?:|wxfile:|\/)/.test(p) || p.indexOf('://') > 0 ? p : MEDIA_BASE + p + '.mp3'); let au = null, done = null, no = 0; const end = ok => { const f = done; done = null; f && f(ok); };
  try { wx.setInnerAudioOption && wx.setInnerAudioOption({ obeyMuteSwitch: false, fail: mute }); } catch { /* 老版本没有 */ }
  const audio = {
    play(p, rate = 1) { end(false); if (au) au.destroy(); const a = (au = wx.createInnerAudioContext()), me = ++no; const fin = ok => { if (me === no) end(ok); }; a.onEnded(() => fin(true)); a.onError(() => fin(false)); a.src = src(p); if (rate !== 1) a.playbackRate = rate; return new Promise(r => { done = r; a.play(); }); },
    stop() { if (au) { au.destroy(); au = null; } no++; end(false); }, preload() {}, get playing() { return !!done; },
  };
  /* 音效又短又密，照微信的建议走 WebAudio。哪台机器放不出来，就全退回普通播放器：现开一个，放完就拆 */
  const pool = {}; let quick = true; const make = (n, o) => Object.assign(wx.createInnerAudioContext(o), { src: `/sfx/${n}.mp3`, volume: 0.5 });
  const plain = n => { const a = make(n); a.onEnded(() => a.destroy()); a.onError(() => a.destroy()); a.play(); };
  const fall = n => { if (!quick) return; quick = false; for (const k in pool) { pool[k].destroy(); delete pool[k]; } plain(n); };
  const sfx = n => { try { if (!quick) return plain(n); if (!pool[n]) { pool[n] = make(n, { useWebAudioImplement: true }); pool[n].onError(() => { try { fall(n); } catch { /* 没声音也不耽误 */ } }); } pool[n].stop(); pool[n].play(); } catch { /* 没声音也不耽误 */ } };
  /* 录音：先过隐私，再过麦克风，再录。哪一关没过都要有话说 */
  const rm = wx.getRecorderManager ? wx.getRecorderManager() : null; let R = null;
  if (rm) { rm.onStart(() => R && R.go()); rm.onStop(x => { const f = R && R.fin; f && f(x); }); rm.onError(e => { if (R && R.bad) R.bad(new Error(e.errMsg || 'recorder')); }); }
  async function allow() {
    if (wx.requirePrivacyAuthorize) { try { await pro(wx.requirePrivacyAuthorize); } catch { throw new Error('NotAllowed'); } }
    const s = await pro(wx.getSetting).catch(() => ({ authSetting: {} })), a = s.authSetting || {}; if (a['scope.record']) return;
    if (a['scope.record'] === false) { const m = await pro(wx.showModal, { title: '要用麦克风', content: '去设置里把“麦克风”打开，就能录了。', confirmText: '去打开' }); if (!m.confirm) throw new Error('NotAllowed'); const t = await pro(wx.openSetting).catch(() => ({ authSetting: {} })); if (!t.authSetting['scope.record']) throw new Error('NotAllowed'); return; }
    try { await pro(wx.authorize, { scope: 'scope.record' }); } catch { throw new Error('NotAllowed'); }
  }
  const rec = {
    can: !!rm, asr: false, both: false,
    async start({ max = 20, onEnd }) {
      rec.cancel(); audio.stop(); await allow();
      return new Promise((ok, bad) => { const s = (R = { t: Date.now() }); s.go = () => { clearTimeout(s.to); s.t = Date.now(); s.lim = setTimeout(() => onEnd && onEnd(), max * 1000); s.go = () => {}; ok(); }; s.bad = e => { clearTimeout(s.to); clearTimeout(s.lim); if (R === s) R = null; bad(e); }; s.to = setTimeout(() => s.bad(new Error('没有回音')), 2500); rm.start({ duration: (max + 5) * 1000, sampleRate: 16000, numberOfChannels: 1, encodeBitRate: 48000, format: 'mp3' }); });
    },
    stop() { const s = R; if (!s) return Promise.resolve(null); clearTimeout(s.lim); const ms = Date.now() - s.t; return new Promise(r => { const t = setTimeout(() => { if (R === s) R = null; r(null); }, 3000); s.fin = x => { clearTimeout(t); if (R === s) R = null; r({ url: x.tempFilePath, ms, text: '' }); }; rm.stop(); }); },
    cancel() { const s = R; R = null; if (!s) return; clearTimeout(s.lim); clearTimeout(s.to); try { rm.stop(); } catch { /* 已停 */ } },
  };
  /* 留声：存成本地文件 */
  const fs = wx.getFileSystemManager(), dir = wx.env.USER_DATA_PATH, at = k => `${dir}/voice-${k}.mp3`;
  const clip = { put: (k, url) => pro(o => fs.copyFile(o), { srcPath: url, destPath: at(k) }).then(() => true, () => null), get: k => pro(o => fs.access(o), { path: at(k) }).then(() => at(k), () => null), del: k => pro(o => fs.unlink(o), { filePath: at(k) }).catch(() => null) };
  const stack = () => getCurrentPages(), top = () => stack()[stack().length - 1], isHome = p => !!p && p.route === HOME.slice(1);
  const toHome = p => { home.path = p; const s = stack(); if (isHome(s[0])) { s[0].show(p); if (s.length > 1) wx.navigateBack({ delta: s.length - 1, fail: mute }); else wx.pageScrollTo({ scrollTop: 0, duration: 0, fail: mute }); } else wx.reLaunch({ url: HOME, fail: mute }); };
  /** 子页换子页：同一套模板，原地重画，不真跳 */ const here = p => { top().show(p); wx.pageScrollTo({ scrollTop: 0, duration: 0, fail: mute }); };
  const url = p => `${SUB}?p=${encodeURIComponent(p)}`; let night = null;
  return {
    kind: 'weapp', kv, json, audio, sfx, rec, clip, speak: null, ios: false, buzz: n => { try { wx.vibrateShort({ type: n === 'bad' ? 'medium' : 'light', fail: mute }); } catch { /* 没有震动 */ } }, pic: s => `${MEDIA_BASE}pic/${s}.webp`,
    go: p => (TABS.includes(p) ? toHome(p) : stack().length >= 9 ? here(p) : wx.navigateTo({ url: url(p), fail: mute })), replace: p => (TABS.includes(p) ? toHome(p) : isHome(top()) ? wx.navigateTo({ url: url(p), fail: mute }) : here(p)), back: () => (stack().length > 1 ? wx.navigateBack({ fail: mute }) : toHome('')), path: () => '',
    copy: t => pro(wx.setClipboardData, { data: t }).then(() => true, () => false),
    /** 转发文件得趁着那一下点击，所以写文件用同步的。成了 true，自己取消 null，发不出去 false */
    async saveFile(name, text) { const f = `${dir}/huozi.json`; try { fs.writeFileSync(f, text, 'utf8'); await pro(wx.shareFileMessage, { filePath: f, fileName: name }); return true; } catch (e) { return /cancel/.test((e && e.errMsg) || '') ? null : false; } },
    async pickFile() { try { const r = await pro(wx.chooseMessageFile, { count: 1, type: 'file', extension: ['json'] }); return (await pro(o => fs.readFile(o), { filePath: r.tempFiles[0].path, encoding: 'utf8' })).data; } catch { return null; } },
    dark: () => base().theme === 'dark', onDark: f => { if (!wx.onThemeChange) return undefined; const g = r => f({ matches: r.theme === 'dark' }); wx.onThemeChange(g); return () => wx.offThemeChange && wx.offThemeChange(g); }, still: () => false, width: () => Math.min(info().windowWidth, 430), width2: () => info().windowWidth, height: () => info().windowHeight,
    theme: d => { night = d; try { const c = d ? '#17181A' : '#EBE1CA'; wx.setNavigationBarColor({ frontColor: d ? '#ffffff' : '#000000', backgroundColor: c, fail: mute }); wx.setBackgroundColor({ backgroundColor: c, backgroundColorTop: c, backgroundColorBottom: c, fail: mute }); } catch { /* 页面还没好 */ } }, retheme() { if (night !== null) this.theme(night); }, top: () => wx.pageScrollTo({ scrollTop: 0, duration: 0, fail: mute }), reveal: null,
    get: (u, headers, ms = 15000) => new Promise(r => wx.request({ url: u, header: headers, timeout: ms, success: x => r({ status: x.statusCode, json: typeof x.data === 'object' ? x.data : null }), fail: () => r({ status: 0, json: null }) })),
    post: (u, headers, body, ms = 45000) => new Promise(r => wx.request({ url: u, method: 'POST', header: { 'content-type': 'application/json', ...headers }, data: body, timeout: ms, success: x => r({ status: x.statusCode, json: typeof x.data === 'object' ? x.data : null }), fail: () => r({ status: 0, json: null }) })),
    standalone: () => true, persist: () => {},
  };
}
