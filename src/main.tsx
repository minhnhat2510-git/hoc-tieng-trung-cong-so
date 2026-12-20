import { render } from 'preact'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app.tsx'

render(<App />, document.getElementById('app')!)

// Tự cập nhật: có bản mới thì tải về và tải lại trang ngay.
// iOS ít khi tự kiểm tra bản mới với app đã thêm vào màn hình chính, nên kiểm tra mỗi khi mở lại app và mỗi 30 phút.
const update = registerSW({
  immediate: true,
  onNeedRefresh() { update(true) },
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => { if (navigator.onLine) reg.update().catch(() => {}) }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    setInterval(check, 30 * 60 * 1000)
  },
})
