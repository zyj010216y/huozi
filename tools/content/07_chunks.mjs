// 套话本：带空的套话补成整句，读得出、说得出。写 content/data/chunks.json，并把要配的音加进 say.json
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const J = p => JSON.parse(fs.readFileSync(ROOT + '/' + p, 'utf8')); const LV = { A1: 0, A2: 1, B1: 2, B2: 3, C1: 4 };
const FULL = Object.fromEntries(`c003|I'm calling about the order we placed last week.|我打电话是想问上周下的那张订单。
c005|I just wanted to check that you got my email.|我就是想确认一下，你收到我的邮件没有。
c006|I was wondering if you could help me.|不知道你能不能帮我个忙。
c009|The reason I'm calling is the delivery date.|我打来是因为交货日期。
c011|Before we start, could I just get some water?|开始之前，我能先倒杯水吗？
c012|I'd like to start by thanking everyone for coming.|我想先谢谢大家过来。
c014|Not to change the subject, but did you see the news today?|不是要岔开话题，你今天看新闻了吗？
c021|What do you mean by "soon"?|你说的“很快”是什么意思？
c024|When you say next week, do you mean Monday?|你说下周，是指周一吗？
c025|So what you're saying is the price includes shipping.|所以你的意思是，价格含运费。
c027|Just so I understand, we pay half now and half later?|我确认下理解对不对：现在付一半，以后付一半？
c030|Correct me if I'm wrong, but I think we met last year.|我说错了你纠正我，我们去年好像见过。
c038|Off the top of my head, I'd say about two hundred.|我一下能想到的，大概两百个吧。
c047|I see what you mean, but we don't have time.|我懂你的意思，不过我们没时间了。
c051|You may be right, but I'd like to check first.|也许你是对的，不过我想先查一下。
c052|That's true, but it costs twice as much.|话是没错，不过要贵一倍。
c053|I take your point, but the customer won't like it.|你说得有道理，不过客户不会喜欢。
c054|I have a few concerns about the timeline.|关于时间安排，我有几点担心。
c055|With respect, I think we're moving too fast.|恕我直言，我觉得我们走得太快了。
c056|That may be the case, but we still need a plan.|情况可能是这样，但我们还是得有个计划。
c059|I can't help feeling that we've missed something.|我总觉得我们漏了什么。
c068|We'd be willing to lower the price, as long as you order five hundred.|只要你订五百件，我们愿意降价。
c069|In return, we'd need a longer contract.|作为交换，我们需要签长一点的合同。
c075|Provided that the sample is approved, we can go ahead.|只要样品通过，我们就可以推进。
c085|That reminds me of my first job.|这让我想起我的第一份工作。
c095|Just to confirm, we're meeting at the station.|再确认一下，我们在车站见。
c100|As far as I know, the shop is still open.|据我所知，那家店还开着。
c101|If I've understood correctly, you need it by Friday.|如果我没理解错，你周五前要。
c105|For the avoidance of doubt, the deposit is not refundable.|为免误会，押金是不退的。
c118|To sum up, we agreed on the price but not the date.|总结一下，价格定了，日期还没定。`.split('\n').map(l => { const [id, en, zh] = l.split('|'); return [id, [en, zh]]; }));
const src = J('content/drafts/chunks.json'); const FN = src.functions.map(f => f.id); const out = src.chunks.map(c => { const f = FULL[c.id]; if (c.has_slot && !f) throw new Error('没补整句 ' + c.id); return [c.id, FN.indexOf(c.function), LV[c.level], f ? f[0] : c.en, f ? f[1] : c.zh, f ? c.en : '']; });
fs.writeFileSync(ROOT + '/content/data/chunks.json', JSON.stringify({ fn: src.functions.map(f => f.zh), l: out }));
const SPEED = [0.88, 0.93, 0.98, 1.03, 1.06], V = ['af_heart', 'bm_george', 'am_michael', 'bf_emma']; const say = J('content/build/say.json').filter(x => !x[0].startsWith('chunk/')); out.forEach((c, i) => say.push([`chunk/${c[0]}`, c[3], V[i % 4], SPEED[c[2]]])); fs.writeFileSync(ROOT + '/content/build/say.json', JSON.stringify(say)); console.log('套话', out.length, '带空补句', Object.keys(FULL).length, '配音单', say.length);
