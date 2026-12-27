const { deal, isPair } = require('../../utils/deck')
const store = require('../../utils/store')
Page({
  data: { tiles: [], moves: 0, left: 5, dropped: '', from: '' },
  onLoad(q) { this.setData({ tiles: deal(), from: q.from || '' }) },
  onReady() { this.drawSpark(0) },
  onPick(e) {
    const id = e.detail.id
    const i = this.data.tiles.findIndex(t => t.id === id)
    const tile = this.data.tiles[i]
    if (!tile || tile.state !== 'idle') return
    if (this._hand == null) {
      this._hand = i
      this.setData({ [`tiles[${i}].state`]: 'picked' })
      return
    }
    const j = this._hand
    this._hand = null
    const ok = isPair(this.data.tiles[j], tile)
    const next = ok ? 'done' : 'wrong'
    const patch = { moves: this.data.moves + 1, [`tiles[${i}].state`]: next, [`tiles[${j}].state`]: next }
    if (ok) patch.left = this.data.left - 1
    this.setData(patch, () => {
      this.drawSpark(this.data.moves)
      if (!ok) setTimeout(() => this.setData({ [`tiles[${i}].state`]: 'idle', [`tiles[${j}].state`]: 'idle' }), 320)
      if (this.data.left === 0) this.win()
    })
  },
  win() {
    const p = store.get()
    store.save({ rounds: p.rounds + 1, best: p.best ? Math.min(p.best, this.data.moves) : this.data.moves })
  },
  again() { this._hand = null; this.setData({ tiles: deal(), moves: 0, left: 5 }) },
  onDrop(d) { this.setData({ dropped: Math.round(d.dx) + ',' + Math.round(d.dy) }) },
  drawSpark(n) {
    wx.createSelectorQuery().in(this).select('#spark').fields({ node: true, size: true }).exec(res => {
      if (!res[0] || !res[0].node) { this.setData({ canvasErr: 'no node' }); return }
      const { node, width, height } = res[0]
      const dpr = (wx.getWindowInfo && wx.getWindowInfo().pixelRatio) || 2
      node.width = width * dpr; node.height = height * dpr
      const c = node.getContext('2d')
      c.scale(dpr, dpr)
      c.fillStyle = '#1d1a16'
      for (let i = 0; i < 12; i++) c.fillRect(i * (width / 12) + 4, height - 6 - ((i * 7 + n * 5) % 34), width / 12 - 8, (i * 7 + n * 5) % 34 + 4)
    })
  }
})
