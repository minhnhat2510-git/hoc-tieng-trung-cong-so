// Chỉ tải lại trang để nhận bản mới khi không làm dở việc gì (đang ở trang Hôm nay, không ôn).
let safe = false, pending = false
function go() { if (safe && pending) { pending = false; window.location.reload() } }
export function reloadWhenSafe() { pending = true; go() }
export function setSafeToReload(v: boolean) { safe = v; go() }
