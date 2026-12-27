import { createContainer } from '@dimina/fe-container-sdk'
import '@dimina/fe-container-sdk/style.css'

const mount = document.getElementById('mount')
const q = new URLSearchParams(location.search)

async function start() {
  try {
    const container = createContainer({
      mount,
      apis: window.labApis,
      resourceBaseUrl: '/',
      pageFrameUrl: '/pageFrame.html',
      appTransitions: false,
      urlSync: false,
    })
    window.labContainer = container
    const app = await container.openApp({ appId: q.get('appId'), path: q.get('path') || undefined })
    await app.whenReady()
    mount.dataset.startup = 'ready'
  } catch (e) {
    mount.dataset.error = String(e?.stack || e)
    mount.dataset.startup = 'failed'
  }
}
start()
