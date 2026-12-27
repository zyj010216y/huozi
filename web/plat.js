// 网页这边的平台接口：存储、声音、录音、听写、跳转、文件。
const B = location.origin + location.pathname.replace(/[^/]*$/, ''); export const MEDIA = window.HZ_MEDIA || B + 'm/';
const mem = {}; const kv = { get: k => { try { return localStorage.getItem(k); } catch { return mem[k] ?? null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { if (e?.name === 'QuotaExceededError') throw e; mem[k] = v; } }, del: k => { try { localStorage.removeItem(k); } catch { delete mem[k]; } } };
const json = n => fetch(`${B}d/${n}.json`).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
/* 播放：全站只有一个播放器，新的会顶掉旧的 */
const au = new Audio(); au.preload = 'auto'; let done = null; const end = ok => { const f = done; done = null; f && f(ok); }; au.onended = () => end(true); au.onerror = () => end(false);
const src = p => (/^(blob:|https?:)/.test(p) ? p : MEDIA + p + '.mp3');
const audio = { play(p, rate = 1) { end(false); au.src = src(p); au.playbackRate = rate; return new Promise(r => { done = r; au.play().catch(e => { if (e.name !== 'AbortError') end(false); }); }); }, stop() { au.pause(); end(false); }, preload(ps) { for (const p of ps) fetch(src(p)).catch(() => {}); }, get playing() { return !!done; } };
/* 音效：短，走 WebAudio，不打断发音 */
let ac = null; const buf = {}; const ctx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
async function sfx(n) { try { const c = ctx(); if (c.state === 'suspended') c.resume(); const b = await (buf[n] ||= fetch(`${B}sfx/${n}.mp3`).then(r => r.arrayBuffer()).then(a => c.decodeAudioData(a))); const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0.5; s.buffer = b; s.connect(g); g.connect(c.destination); s.start(); } catch { /* 没声音也不耽误 */ } }
/* 录音 + 听写。iPhone 上两样不能同时开，由 useAsr 二选一 */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition; const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), inWx = /MicroMessenger/i.test(navigator.userAgent);
let R = null; const rec = {
  can: !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder), asr: !!SR, both: !!SR && !ios,
  async start({ asr = false, max = 20, noMic = false, onText, onEnd }) {
    rec.cancel(); audio.stop(); const s = { chunks: [], text: '', t: Date.now(), onEnd }; R = s; const wantMic = rec.can && !noMic && !(asr && !rec.both);
    if (wantMic) { s.st = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); if (R !== s) { s.st.getTracks().forEach(t => t.stop()); return; } s.mr = new MediaRecorder(s.st); s.mr.ondataavailable = e => e.data.size && s.chunks.push(e.data); s.mr.start(); }
    if (asr && SR) { const q = (s.sr = new SR()); q.lang = 'en-US'; q.continuous = true; q.interimResults = true; q.onresult = e => { let t = ''; for (const r of e.results) t += r[0].transcript + ' '; s.text = t.trim(); onText && onText(s.text); }; q.onerror = e => { s.asrErr = e.error; }; q.onend = () => { s.srEnd = 1; }; try { q.start(); } catch { s.asrErr = 'start'; } }
    s.t = Date.now(); s.lim = setTimeout(() => onEnd && onEnd(), max * 1000);
  },
  async stop() { const s = R; R = null; if (!s) return null; clearTimeout(s.lim); const ms = Date.now() - s.t; if (s.sr) { try { s.sr.stop(); } catch { /* 已停 */ } for (let i = 0; i < 12 && !s.srEnd; i++) await new Promise(r => setTimeout(r, 100)); } let url = null; if (s.mr && s.mr.state !== 'inactive') { await new Promise(r => { s.mr.onstop = r; s.mr.stop(); }); url = URL.createObjectURL(new Blob(s.chunks, { type: s.mr.mimeType || 'audio/mp4' })); } s.st?.getTracks().forEach(t => t.stop()); return { url, ms, text: s.text, asrErr: s.asrErr }; },
  cancel() { const s = R; R = null; if (!s) return; clearTimeout(s.lim); try { s.sr?.abort(); } catch { /* 已停 */ } try { s.mr?.state !== 'inactive' && s.mr?.stop(); } catch { /* 已停 */ } s.st?.getTracks().forEach(t => t.stop()); },
};
/* 留声：录音存进 IndexedDB */
const idb = () => new Promise((r, j) => { const q = indexedDB.open('huozi', 1); q.onupgradeneeded = () => q.result.createObjectStore('clip'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); });
const tx = (m, f) => idb().then(d => new Promise(r => { const t = d.transaction('clip', m), q = f(t.objectStore('clip')); t.oncomplete = () => { d.close(); r(q.result ?? true); }; t.onerror = t.onabort = () => { d.close(); r(null); }; })).catch(() => null);
const clip = { put: (k, url) => fetch(url).then(r => r.blob()).then(b => b.arrayBuffer().then(a => tx('readwrite', s => s.put({ a, t: b.type }, k)))).catch(() => null), get: k => tx('readonly', s => s.get(k)).then(v => (v && v.a ? URL.createObjectURL(new Blob([v.a], { type: v.t })) : null)), del: k => tx('readwrite', s => s.delete(k)) };
const synth = window.speechSynthesis; const speak = synth && (t => { synth.cancel(); if (!t) return; const u = new SpeechSynthesisUtterance(t); u.lang = 'en-US'; const v = synth.getVoices().filter(x => /^en[-_]/.test(x.lang)); u.voice = v.find(x => /Samantha|Ava|Google US|Aria|Jenny/.test(x.name)) || v.find(x => /en[-_]US/.test(x.lang)) || v[0] || null; u.rate = 0.96; synth.speak(u); });
const plat = {
  kind: 'web', kv, json, audio, sfx, rec, clip, speak, ios, buzz: n => { try { navigator.vibrate?.(n === 'bad' ? [18, 40, 18] : 8); } catch { /* 没有震动 */ } }, pic: s => `${MEDIA}pic/${s}.webp`,
  go: p => { location.hash = '#/' + p; }, replace: p => { history.replaceState(history.state, '', '#/' + p); dispatchEvent(new HashChangeEvent('hashchange')); }, back: () => { if (history.state?.n > 0) history.back(); else { location.hash = '#/'; } }, path: () => decodeURI(location.hash.replace(/^#\/?/, '')),
  /** 有的内置浏览器不给新的剪贴板接口，退回老办法 */
  copy: t => (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => true, () => { const e = document.createElement('textarea'); e.value = t; e.setAttribute('readonly', ''); e.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.append(e); e.select(); e.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* 不让复制 */ } e.remove(); return ok; }),
  /** 在哪儿开的：wx 微信里；ios 苹果手机的浏览器，还没放到主屏幕。这两处的档案都带不走，得先说清楚 */
  gate: () => (inWx ? 'wx' : ios && !plat.standalone() ? 'ios' : ''),
  saveFile(name, text, type = 'application/json') { if (inWx) return Promise.resolve(false); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return Promise.resolve(true); },
  pickFile: () => new Promise(r => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.style.display = 'none'; const end = v => { i.remove(); r(v); }; i.onchange = () => (i.files[0] ? i.files[0].text().then(end, () => end(null)) : end(null)); i.oncancel = () => end(null); document.body.append(i); i.click(); }),
  dark: () => matchMedia('(prefers-color-scheme: dark)').matches, onDark: f => matchMedia('(prefers-color-scheme: dark)').addEventListener('change', f), still: () => matchMedia('(prefers-reduced-motion: reduce)').matches, width: () => Math.min(innerWidth, 430),
  width2: () => innerWidth, height: () => innerHeight, theme: dark => { document.documentElement.style.background = dark ? '#17181A' : '#EBE1CA'; document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#17181A' : '#EBE1CA'); }, top: () => scrollTo(0, 0), reveal: (box, id) => { const e = box?.querySelector('#' + id); if (!e) return; const a = e.offsetTop - box.offsetTop, z = a + e.offsetHeight; if (a < box.scrollTop) box.scrollTop = a; else if (z > box.scrollTop + box.clientHeight) box.scrollTop = z - box.clientHeight; },
  async get(url, headers, ms = 15000) { try { const r = await fetch(url, { headers, signal: AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined }); return { status: r.status, json: await r.json().catch(() => null) }; } catch { return { status: 0, json: null }; } },
  async post(url, headers, body, ms = 45000) { const c = new AbortController(); const t = setTimeout(() => c.abort(), ms); try { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: c.signal }); let j = null; try { j = await r.json(); } catch { /* 不是 JSON */ } return { status: r.status, json: j }; } catch { return { status: 0, json: null }; } finally { clearTimeout(t); } },
  standalone: () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true, persist: () => navigator.storage?.persist?.().catch(() => false),
};
export default plat;
