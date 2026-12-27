// 学习档案：存什么、怎么存、怎么搬家。存取用外面传进来的 kv（网页 localStorage / 小程序 storage）。
import { dayNo } from './fsrs.js';
export const VER = 1; const PFX = 'huozi:';
export const DEFAULTS = {
  accent: 'us', theme: 'auto', sound: 1, haptic: 1, motion: 1, size: 1, autoplay: 1, retention: 0.9,
  // 玩法机制：每一条都写明白、都能关
  rankLoss: 1, cooldown: 1, clock: 1, collect: 1, goalbar: 1, quota: 1, mic: 1, bedtime: 0,
};
export const newProfile = (name = '排字学徒') => ({ v: VER, id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, made: Date.now(), set: { ...DEFAULTS }, test: null, goal: null, plan: null, cards: {}, gram: {}, chunks: {}, stat: {}, talk: {}, read: {}, wire: {}, game: { rank: 1, top: 1, pts: 20, runs: 0, wins: 0, best: 0, lose: 0, last: [], cnt: {}, bosses: {}, aff: {}, wrong: {}, sufs: {}, run: null, cool: 0, exam: {} }, done: {}, paper: {}, seen: {} });
export function makeStore(kv) {
  const get = (k, d) => { try { const s = kv.get(PFX + k); return s == null ? d : JSON.parse(s); } catch { return d; } }; const set = (k, v) => kv.set(PFX + k, JSON.stringify(v));
  let list = get('profiles', null), cur = get('current', null), P = null, dirty = false, timer = null; const subs = new Set();
  const load = id => { const p = get('p:' + id, null); if (!p) return null; p.set = { ...DEFAULTS, ...p.set }; p.game = { ...newProfile().game, ...p.game }; for (const k of ['cards', 'gram', 'chunks', 'stat', 'talk', 'read', 'wire', 'done', 'paper', 'seen']) p[k] ||= {}; return p; };
  const saveNow = () => { if (timer) { clearTimeout(timer); timer = null; } if (!P || !dirty) return true; dirty = false; try { set('p:' + P.id, P); return true; } catch (e) { api.error = '存不下了，请先导出档案，再清理这台设备的空间。'; return false; } };
  const api = {
    error: '', get P() { return P; }, list: () => list || [],
    save(now) { dirty = true; if (now) saveNow(); else if (!timer) timer = setTimeout(saveNow, 400); subs.forEach(f => f()); }, flush: saveNow, on: f => (subs.add(f), () => subs.delete(f)),
    create(name) { P = newProfile(name); list = [...(list || []), { id: P.id, name: P.name }]; set('profiles', list); set('current', P.id); dirty = true; saveNow(); subs.forEach(f => f()); return P; },
    open(id) { saveNow(); const p = load(id); if (p) { P = p; set('current', id); subs.forEach(f => f()); } return p; },
    rename(name) { P.name = name; list = list.map(x => (x.id === P.id ? { ...x, name } : x)); set('profiles', list); api.save(true); },
    remove(id) { kv.del(PFX + 'p:' + id); kv.del(PFX + 'key:' + id); list = list.filter(x => x.id !== id); set('profiles', list); if (P?.id === id) { P = null; if (list[0]) api.open(list[0].id); else kv.del(PFX + 'current'); } subs.forEach(f => f()); },
    // 密钥单独存，不进档案、不进导出
    key: { get: () => get('key:' + P.id, null), set: v => (v ? set('key:' + P.id, v) : kv.del(PFX + 'key:' + P.id)) },
    exportText: () => JSON.stringify({ app: 'huozi', v: VER, at: new Date().toISOString(), p: P }),
    importText(txt) { let d; try { d = JSON.parse(txt); } catch { throw new Error('这不是一份档案文件。'); } if (d?.app !== 'huozi' || !d.p?.id) throw new Error('这不是活字报的档案。'); if (d.v > VER) throw new Error('这份档案来自更新的版本，请先更新。'); const base = newProfile(d.p.name); const p = { ...base, ...d.p, set: { ...base.set, ...d.p.set }, game: { ...base.game, ...d.p.game } }; if ((list || []).some(x => x.id === p.id)) list = list.map(x => (x.id === p.id ? { id: p.id, name: p.name } : x)); else list = [...(list || []), { id: p.id, name: p.name }]; saveNow(); P = p; set('profiles', list); set('current', p.id); dirty = true; if (!saveNow()) throw new Error(api.error); subs.forEach(f => f()); return p; },
    day: (ms = Date.now()) => dayNo(ms), stat(add, day = dayNo(Date.now())) { const s = (P.stat[day] ||= {}); for (const k in add) s[k] = (s[k] || 0) + add[k]; api.save(); return s; },
  };
  if (cur && (P = load(cur)) === null && list?.length) P = load(list[0].id); return api;
}
