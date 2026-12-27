// 离线：壳、词库、常用字体先存好；词条分包、录音、配图用到才存。每次发布换一个版本号，旧壳换掉，录音留着。
const V = 'hz-%VER%', M = 'hz-media-1', LIST = "%LIST%", KEEP = 3000;
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(LIST.map(u => new Request(u, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('hz-') && k !== V && k !== M).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
const root = new URL('./', self.location).href; let n = 0;
async function trim(c) { if (++n % 40) return; const ks = await c.keys(); if (ks.length > KEEP) await Promise.all(ks.slice(0, ks.length - KEEP + 200).map(k => c.delete(k))); }
/** 录音。苹果手机要的是分段回应，所以从整份里切给它 */
async function media(q) {
  const c = await caches.open(M), url = q.url.split('?')[0]; let r = await c.match(url);
  if (!r) { try { r = await fetch(url); } catch { return new Response('', { status: 504 }); } if (r.status !== 200) return r; c.put(url, r.clone()).then(() => trim(c)).catch(() => {}); }
  const g = /bytes=(\d+)-(\d*)/.exec(q.headers.get('range') || ''); if (!g) return r;
  const b = await r.arrayBuffer(), a = +g[1], z = Math.min(g[2] ? +g[2] : b.byteLength - 1, b.byteLength - 1); if (a >= b.byteLength) return new Response('', { status: 416, headers: { 'content-range': `bytes */${b.byteLength}` } });
  return new Response(b.slice(a, z + 1), { status: 206, headers: { 'content-type': r.headers.get('content-type') || 'audio/mpeg', 'content-range': `bytes ${a}-${z}/${b.byteLength}`, 'content-length': String(z - a + 1), 'accept-ranges': 'bytes' } });
}
async function shell(q) { const c = await caches.open(V); const hit = await c.match(q.mode === 'navigate' ? root : q.url.split('?')[0]); if (hit) return hit; const r = await fetch(q); if (r.status === 200) c.put(q.url.split('?')[0], r.clone()).catch(() => {}); return r; }
self.addEventListener('fetch', e => { const q = e.request; if (q.method !== 'GET' || !q.url.startsWith(root)) return; e.respondWith(q.url.startsWith(root + 'm/') ? media(q) : shell(q)); });
