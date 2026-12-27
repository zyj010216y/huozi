// 字体按需取：屏幕上要用到哪一片字，才装哪一片。装不上就用手机自带的宋体，不耽误用。
// MAP：字 → 第几片；分片和网页是同一套（tools/fonts.py 切的）。
export function makeFonts(files, ranges) {
  const at = new Map(); ranges.forEach((s, i) => s.split(',').forEach(r => { const [a, b] = r.slice(2).split('-').map(x => parseInt(x, 16)); for (let c = a; c <= (b || a); c++) at.set(c, i); }));
  const got = new Set(); let line = Promise.resolve(), off = !wx.loadFontFace; const one = (n, fam, w) => new Promise(r => files[n](d => wx.loadFontFace({ global: true, family: fam, source: `url("${d}")`, desc: { style: 'normal', weight: w }, scopes: ['webview'], success: () => r(true), fail: () => r(false) }), () => r(false)));
  const load = async i => { const ok = await one(`f/s${i}`, 'Huozi Song ' + i, '500'); if (!ok && i === 0) { off = true; return; } await one(`f/b${i}`, 'Huozi Song ' + i, '700'); await one(`f/f${i}`, 'Huozi Fang ' + i, '400'); };
  return s => { if (off || !s) return; for (let k = 0; k < s.length; k++) { const c = s.charCodeAt(k); if (c < 0x2000) continue; const i = at.get(c); if (i === undefined || got.has(i)) continue; got.add(i); line = line.then(() => (off ? null : load(i))).catch(() => {}); } };
}
