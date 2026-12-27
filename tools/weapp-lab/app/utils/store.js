// 进度存取：异步接口 + 内存镜像。正式项目也照这个写法，别用 *Sync。
const KEY = 'progress.v1'
let mem = { best: 0, rounds: 0 }
function boot() {
  return new Promise(resolve => {
    wx.getStorage({
      key: KEY,
      success: r => { mem = Object.assign(mem, r.data); resolve(mem) },
      fail: () => resolve(mem)
    })
  })
}
function get() { return mem }
function save(patch) {
  mem = Object.assign({}, mem, patch)
  return new Promise((resolve, reject) => wx.setStorage({ key: KEY, data: mem, success: () => resolve(mem), fail: reject }))
}
module.exports = { boot, get, save }
