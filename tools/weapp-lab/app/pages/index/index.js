const store = require('../../utils/store')
const { WORDS } = require('../../utils/deck')
Page({
  data: { words: WORDS, best: 0, rounds: 0, picked: '' },
  onShow() {
    store.boot().then(p => this.setData({ best: p.best, rounds: p.rounds }))
  },
  onRow(e) { this.setData({ picked: e.currentTarget.dataset.en }) },
  goTable() { wx.navigateTo({ url: '/pages/table/table?from=home' }) }
})
