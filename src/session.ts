// Buổi ôn đang dở: lưu lại để không mất khi chuyển sang app Claude rồi quay lại (iOS có thể đóng app chạy nền).
import type { Card } from './types'
import { today } from './store'

const KEY = 'tq-ontap.session'
export interface SavedReview { title: string; srs: boolean; queue: Card[]; shown: boolean; hint: boolean; done: number; again: number; input: string; attemptId: string | null }

export function saveReview(r: SavedReview) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...r, day: today() })) } catch { /* không lưu được thì thôi, tiến độ vẫn lưu riêng */ }
}
export function clearReview() {
  try { localStorage.removeItem(KEY) } catch { /* bỏ qua */ }
}
/** Chỉ mở lại buổi ôn của hôm nay; sang ngày mới thì danh sách thẻ được tính lại. */
export function loadReview(): SavedReview | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (r?.day === today() && Array.isArray(r.queue) && r.queue.length) return r
  } catch { /* bỏ qua */ }
  clearReview()
  return null
}
