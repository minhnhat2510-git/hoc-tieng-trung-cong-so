import { render } from 'preact'
import { registerSW } from 'virtual:pwa-register'
import { App } from './app.tsx'
import { initStore } from './store'
import { reloadWhenSafe } from './update'

const root = document.getElementById('app')!
initStore().then(() => render(<App />, root), () => render(
  <div class="save-fail">⚠️ Chưa mở được dữ liệu học trên máy. Tiến độ của bạn không bị xóa. Hãy đóng hẳn app rồi mở lại.
    <button class="btn sm" onClick={() => location.reload()}>Thử lại</button>
  </div>, root))

// Tự cập nhật: có bản mới thì tải về, rồi tải lại trang khi không ôn dở (xem update.ts).
// iOS ít khi tự kiểm tra bản mới với app đã thêm vào màn hình chính, nên kiểm tra mỗi khi mở lại app và mỗi 30 phút.
registerSW({
  immediate: true,
  onNeedReload: reloadWhenSafe,
  onRegisteredSW(_url, reg) {
    if (!reg) return
    const check = () => { if (navigator.onLine) reg.update().catch(() => {}) }
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check() })
    setInterval(check, 30 * 60 * 1000)
  },
})
