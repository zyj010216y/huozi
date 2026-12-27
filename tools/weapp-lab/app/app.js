const store = require('./utils/store')
App({
  globalData: { launchedAt: 0 },
  onLaunch() {
    this.globalData.launchedAt = Date.now()
    store.boot()
  }
})
