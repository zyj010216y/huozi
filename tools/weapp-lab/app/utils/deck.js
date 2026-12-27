// 平台无关的纯逻辑：不碰 wx，也不碰 window。
const WORDS = [
  { en: 'press', zh: '印刷' },
  { en: 'type', zh: '活字' },
  { en: 'ink', zh: '油墨' },
  { en: 'proof', zh: '校样' },
  { en: 'galley', zh: '字盘' }
]
function deal() {
  const tiles = []
  WORDS.forEach((w, i) => {
    tiles.push({ id: 'e' + i, pair: i, text: w.en, lang: 'en', state: 'idle' })
    tiles.push({ id: 'z' + i, pair: i, text: w.zh, lang: 'zh', state: 'idle' })
  })
  return tiles.sort((a, b) => (a.pair * 7 + a.id.charCodeAt(0)) % 11 - (b.pair * 7 + b.id.charCodeAt(0)) % 11)
}
function isPair(a, b) { return !!a && !!b && a.pair === b.pair && a.lang !== b.lang }
module.exports = { deal, isPair, WORDS }
