// 计划：按水平、目的、每天几分钟，排出每天做什么；并如实估算三个月能到哪。
import { review, recall, dayNo } from './fsrs.js';
import { dueList, newsLeft } from './queue.js';
import { rng } from './rng.js';
export const MINS = [10, 20, 40, 60];
export const GOALS = { speak: '开口谈得下来', read: '看懂不查词', listen: '听懂真人说话' };
export const SCENES = { daily: '日常生活', work: '职场', trade: '外贸生意', travel: '出行', social: '社交', study: '读书考试', media: '看剧看新闻', tech: '技术' };
/** 七种活。n 名字，m 分钟，d 白话说明 */
export const JOB = {
  run: { n: '排字', m: 9, d: '拼词出报' }, rub: { n: '擦字', m: 4, d: '快忘的词过一遍' }, new: { n: '领字', m: 3, d: '认几个新词' }, gram: { n: '版式', m: 6, d: '一课语法' },
  wire: { n: '收电', m: 6, d: '练听力' }, talk: { n: '采访', m: 8, d: '开口说' }, read: { n: '读报', m: 6, d: '一篇英文' },
};
/** 照时间排的每天新词数：10/20/40/60 分钟档。想多背，可以在计划里自己往上调 */
export const newsPerDay = (mins, band) => { const k = MINS.indexOf(mins); return (band < 2 ? [2, 4, 8, 12] : [2, 3, 6, 9])[k < 0 ? 1 : k]; };
/** 用真的记忆算法推演 90 天。假设：新词 45 秒，想对 8 秒，想错 23 秒 */
const seen = {};
export function outlook(news, days = 90, r = 0.9, seed = 3) {
  const key = [news, days, r, seed].join(); if (seen[key]) return seen[key];
  const R = rng(seed), C = []; let sec = 0, late = 0; for (let d = 0; d < days; d++) { let s = 0; for (let i = 0; i < C.length; i++) { const c = C[i]; if (c.due > d) continue; const ok = R() < recall(d - c.t, c.s); s += ok ? 8 : 23; C[i] = review(c, ok ? (R() < 0.12 ? 2 : 3) : 1, d, r); } for (let k = 0; k < news; k++) { const x = R(); C.push(review(null, x < 0.3 ? 1 : x < 0.45 ? 2 : x < 0.95 ? 3 : 4, d, r)); s += 45; } sec += s; if (d >= days - 30) late += s; }
  return (seen[key] = { met: C.length, keep: Math.round(C.reduce((n, c) => n + recall(days - c.t, c.s), 0)), solid: C.filter(c => c.s >= 14).length, min: +(sec / days / 60).toFixed(1), late: +(late / 30 / 60).toFixed(1) });
}
/** 90 天后办得成的事，按起点和时间说实话 */
const DO = {
  speak: [['自我介绍、点餐、问路，一来一回 3 到 5 句', '熟话题能聊 3 到 5 分钟', '熟话题能聊 5 到 8 分钟', '熟话题能聊 8 到 12 分钟'], ['熟话题能聊 5 分钟左右', '熟话题能聊约 10 分钟', '熟话题能聊 15 分钟', '能聊 15 分钟，还能换两三个话题'], ['熟话题 10 分钟', '能聊 15 分钟，说法更地道', '能谈条件、能委婉反对', '开会能插得上话']],
  read: [['招牌、菜单、短消息', '分级短文', '两三千词级的文章', '简单邮件；新闻还要查词'], ['日常邮件', '日常邮件和通知', '本行邮件和说明类网页', '多数网页；新闻仍有生词'], ['本行邮件不查词', '多数网页不查词', '一般新闻基本不查词', '评论文章抓得住论点']],
  listen: [['放慢一点的短句', '原速短句', '原速短对话，熟悉的口音', '一个人讲熟话题；快聊跟不上'], ['一个人讲熟话题', '一个人讲熟话题，两三种口音', '两三种口音的单人讲话', '双人对话；抢话仍吃力'], ['双人对话的大意', '双人对话的细节', '多数口音的正常对话', '会议里抓得住要点']],
};
export const promise = (goal, band, mins) => DO[goal][band < 2 ? 0 : band < 3 ? 1 : 2][Math.max(0, MINS.indexOf(mins))];
/** 每天新词能调到的档 */
export const NEWS = [1, 2, 3, 4, 6, 8, 10, 12, 15, 20, 25, 30, 40];
/** 全部活加起来每天大约几分钟：时间那一档，再加上多背的词要的工夫 */
export const perDay = (mins, band, news) => mins + Math.max(0, Math.round(outlook(news).late - outlook(newsPerDay(mins, band)).late));
/** news 不给就照时间排 */
export function makePlan({ band, goals, scenes, mins, day, news }) { const n = news || newsPerDay(mins, band); return { mins, start: day, news: n, band, goals, scenes, look: outlook(n) }; }
/** 第 n 天排哪几样：牌局固定，其余按目的的轻重轮着来，谁欠得多先排谁 */
export function shape(plan, n) {
  const k = MINS.indexOf(plan.mins), slots = [1, 2, 4, 6][k], runs = [n % 2 === 0 ? 1 : 0, 1, 1, 2][k]; const w = { gram: 1, wire: 0.9, talk: 0.9, read: 0.7 }; if (plan.goals.includes('speak')) w.talk += 0.7; if (plan.goals.includes('listen')) w.wire += 0.7; if (plan.goals.includes('read')) w.read += 0.7;
  const c = { gram: 0.5, wire: 0.3, talk: 0.2, read: 0 }; let out = []; for (let d = 0; d <= n; d++) { out = []; const got = {}; const m = k === 0 && d % 2 === 0 ? 0 : slots; for (const x in w) c[x] += (w[x] * m) / Object.values(w).reduce((a, b) => a + b); for (let i = 0; i < m; i++) { const cap = slots > 4 ? 2 : 1; const x = Object.keys(w).filter(x => (got[x] || 0) < cap).sort((a, b) => c[b] - c[a])[0]; c[x] -= 1; got[x] = (got[x] || 0) + 1; out.push(x); } } const order = ['gram', 'wire', 'talk', 'read']; out.sort((a, b) => order.indexOf(a) - order.indexOf(b)); return [...Array(runs).fill('run'), ...out];
}
/** 今天的活。返回 [{k, n, m, d, done}]，已做完的打勾。到期太多加擦字；牌局没给够的新词，领字补上 */
export function today(P, day) {
  if (!P.plan) return []; const { mins, news, start } = P.plan, D = P.done[day] || {}; const list = shape(P.plan, Math.max(0, day - start)); const runs = list.filter(k => k === 'run').length, todo = Math.max(0, runs - (D.run || 0)); const more = [];
  const due = dueList(P, day).length, rub = D.rub || 0, cap = Math.max(1, Math.ceil(mins / 20) - 1, Math.ceil((news * 6 - runs * 20) / 20)); const rest = Math.max(0, Math.min(cap - rub, due > 14 ? Math.ceil((due - 14) / 20) : 0)); if (rest || rub) more.push({ k: 'rub', i: 1, n: JOB.rub.n, m: JOB.rub.m * Math.max(1, rest), d: JOB.rub.d, done: !rest });
  const left = newsLeft(P, day); if (left || D.nw) more.push({ k: 'new', i: 1, n: JOB.new.n, m: Math.max(1, Math.round(Math.max(0, left - todo * 3) * 0.75)), d: JOB.new.d, done: !left || !!D.none });
  const seen = {}; const out = list.map(k => { const i = (seen[k] = (seen[k] || 0) + 1); return { k, i, n: JOB[k].n, m: JOB[k].m, d: JOB[k].d, done: (D[k] || 0) >= i }; }); out.splice(runs, 0, ...more); return out;
}
export const allDone = (P, day) => { const t = today(P, day); return t.length > 0 && t.every(x => x.done); };
export { dayNo };
