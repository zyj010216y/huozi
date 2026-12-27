// AI 陪聊：任何兼容 OpenAI 格式的模型都行。这里只管拼提示词和读回信，网络请求由平台去发。
/* model 是 2026 年 12 月各家文档里写的名字，过期了界面会去问这家现在有哪些。x 是让它别先想半天，陪聊要快；noWeb 是这家不许网页直连 */
export const MODELS = [
  { id: 'deepseek', n: 'DeepSeek', url: 'https://api.deepseek.com/chat/completions', model: 'deepseek-flash', x: { thinking: { type: 'disabled' } } },
  { id: 'qwen', n: '通义千问', url: 'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions', model: 'qwen3.8-flash', x: { enable_thinking: false } },
  { id: 'kimi', n: 'Kimi', url: 'https://api.moonshot.cn/v1/chat/completions', model: 'kimi-k3', x: { reasoning_effort: 'low' } },
  { id: 'glm', n: '智谱', url: 'https://open.bigmodel.cn/api/paas/v4/chat/completions', model: 'glm-4.7-flash', x: { thinking: { type: 'disabled' } }, noWeb: 1 },
  { id: 'silicon', n: '硅基流动', url: 'https://api.siliconflow.cn/v1/chat/completions', model: 'deepseek-ai/DeepSeek-V4-Flash', x: { enable_thinking: false } },
  { id: 'openai', n: 'OpenAI', url: 'https://api.openai.com/v1/chat/completions', model: 'gpt-6-luna', x: { reasoning_effort: 'none' } },
  { id: 'custom', n: '自己填', url: '', model: '' },
];
/** 发一次。多带的那项它不认，就去掉再发一次。k：{ id, url, model, key } */
export async function chat(post, k, messages) {
  const m = MODELS.find(v => v.id === k.id), url = k.url || m?.url, model = k.model || m?.model, h = { authorization: 'Bearer ' + k.key }; let r = await post(url, h, body(model, messages, m?.x));
  if ((r.status === 400 || r.status === 422) && m?.x) { const s = await post(url, h, body(model, messages)); if (s.status === 200) r = s; } return r;
}
export const listUrl = url => String(url || '').replace(/\/chat\/completions\/?$/, '/models');
/** 模型清单里挑出能聊天的 */
export const names = j => [...new Set((Array.isArray(j?.data) ? j.data : []).map(x => String(x?.id || '')).filter(id => id && !/embed|rerank|tts|asr|whisper|audio|speech|voice|image|video|ocr|moderation|realtime|transcri|translat|dall|sora|flux|stable|wan\d|kolors|bge/i.test(id)))].sort().slice(0, 60);
const LV = ['A1: very short, very common words, present tense mostly', 'A2: short simple sentences, common words', 'B1: natural everyday English, avoid rare words', 'B2: natural English at normal difficulty', 'C1: fully natural, idiomatic English'];
export function system({ role, goal, band, words }) {
  return `You are a role-play partner helping a Chinese speaker practise spoken English.
Your role: ${role}
The learner's goal in this scene: ${goal}
Learner level: ${LV[band] || LV[2]}.
Rules:
- Stay in character. Reply in 1-3 short spoken sentences and end with something the learner must answer.
- If natural, create chances for the learner to use these words: ${words.join(', ') || '(none)'}.
- Do not lecture. If the learner is stuck or writes Chinese, help with one simpler question.
- After each learner message, note at most 2 real mistakes (grammar, word form, wrong word). Ignore missing punctuation, capital letters and small style choices. If it is fine, use an empty list.
Return ONLY a JSON object: {"reply": "...", "zh": "Chinese translation of reply", "fix": [{"you": "what they said", "better": "corrected", "why": "一句中文解释"}], "done": true if the learner has reached the goal, else false}`;
}
export const wrapUp = `The practice is over. Look at everything the learner said. Return ONLY a JSON object: {"good": ["一句中文：哪里说得好", ...max 2], "fix": [{"you":"...","better":"...","why":"一句中文"} ...max 5, most useful first], "next": ["an English sentence worth memorising from this talk", ...max 3], "zh": ["those sentences in Chinese"]}`;
export const body = (model, messages, x) => ({ model, messages, stream: false, ...x });
/** 模型有时会多说话或包上代码块，尽量把 JSON 抠出来；抠不出来就把整段当回话 */
export function parse(txt) { const s = String(txt || '').replace(/^```(?:json)?|```$/gm, '').trim(); const a = s.indexOf('{'), b = s.lastIndexOf('}'); if (a >= 0 && b > a) { try { const o = JSON.parse(s.slice(a, b + 1)); if (o && typeof o === 'object') return { ...o, fix: Array.isArray(o.fix) ? o.fix.filter(f => f && f.better) : [] }; } catch { /* 当普通回话 */ } } return { reply: s, zh: '', fix: [], done: false }; }
export function explain(status) { return status === 401 || status === 403 ? '密钥不对，或者没有权限。' : status === 402 ? '账户余额不足。' : status === 404 ? '地址或模型名不对。' : status === 429 ? '请求太快，或额度用完了，等一会儿再试。' : status >= 500 ? '模型那边出错了，稍后再试。' : status ? `模型没有正常回答（${status}）。` : '连不上。可能是网络，也可能是这家不允许网页直接访问。'; }
