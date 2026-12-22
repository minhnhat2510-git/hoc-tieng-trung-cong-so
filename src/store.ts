import { useEffect, useState } from 'preact/hooks'
import type { Attempt, Drill, Report } from './attempts'
import { loadRaw, saveRaw } from './persist'

export interface CardState { due: number; ivl: number; ease: number; reps: number; lapses: number; last: number }
export interface Settings { newPerDay: number; revPerDay: number; includeExtra: boolean; sentCards: boolean; sentPerDay: number; cumPerDay: number; /** Bài chọn ở "Ôn hôm nay"; rỗng = lần lượt từ Bài 1 */ todayLessons: number[]; showPinyin: boolean; rate: number; autoSpeak: boolean; voiceURI: string; voiceURI2: string; useAudio: boolean; claudeChat: string; claudeIntroFor: string; lastBackup: number; autoCopy: boolean }
export interface Flag { label: string; at: number; note: string }
export interface DayLog { new: number; rev: number; newSent?: number; /** cụm cần nhớ và câu luyện lỗi */ newCum?: number }
export interface State {
  version: 1
  cards: Record<string, CardState>
  log: Record<string, DayLog>
  flags: Record<string, Flag>
  settings: Settings
  attempts: Attempt[]
  drills: Drill[]
  reports: Report[]
}

export const defaultSettings: Settings = { newPerDay: 15, revPerDay: 100, includeExtra: true, sentCards: true, sentPerDay: 5, cumPerDay: 5, todayLessons: [], showPinyin: true, rate: 0.85, autoSpeak: false, voiceURI: '', voiceURI2: '', useAudio: true, claudeChat: '', claudeIntroFor: '', lastBackup: 0, autoCopy: true }

function fromObj(s: Partial<State>): State {
  return { version: 1, cards: s.cards ?? {}, log: s.log ?? {}, flags: s.flags ?? {}, settings: { ...defaultSettings, ...s.settings }, attempts: s.attempts ?? [], drills: s.drills ?? [], reports: s.reports ?? [] }
}

let state = fromObj({})
/** Đọc dữ liệu đã lưu, gọi một lần trước khi vẽ giao diện. */
export async function initStore() { state = fromObj((await loadRaw()) ?? {}) }
const subs = new Set<() => void>()

export function getState() { return state }
export function setState(fn: (s: State) => State | void) {
  const draft = structuredClone(state)
  state = fn(draft) ?? draft
  saveRaw(state)
  subs.forEach((f) => f())
}
export function useStore(): State {
  const [, force] = useState(0)
  useEffect(() => {
    const f = () => force((n) => n + 1)
    subs.add(f)
    return () => { subs.delete(f) }
  }, [])
  return state
}

/** Số ngày (theo giờ máy) kể từ 1970, ngày mới bắt đầu lúc 4 giờ sáng. */
export function today(): number { return dayOf(Date.now()) }
export function dayOf(ts: number): number {
  const d = new Date(ts - 4 * 3600 * 1000)
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000)
}
/** Số thẻ đã làm trong ngày. */
export function dayTotal(l: DayLog) { return l.new + l.rev + (l.newSent ?? 0) + (l.newCum ?? 0) }
export function dayLog(s: State, day = today()): DayLog { return s.log[day] ?? { new: 0, rev: 0 } }

export function exportJSON(): string {
  return JSON.stringify({ app: 'tq-ontap', exportedAt: new Date().toISOString(), ...state }, null, 1)
}
export function importJSON(text: string) {
  const s = JSON.parse(text)
  if (!s || typeof s !== 'object' || !s.cards) throw new Error('File không đúng định dạng sao lưu của app.')
  setState(() => fromObj(s))
}

/** Gộp file sao lưu (từ máy khác) vào dữ liệu đang có, không xóa gì.
 *  Thẻ: giữ bản ôn gần hơn. Nhật ký ngày: lấy số lớn hơn. Bài làm, câu luyện, báo sai: hợp lại. Cài đặt: giữ của máy này. */
export function mergeJSON(text: string): string {
  const o = JSON.parse(text)
  if (!o || typeof o !== 'object' || !o.cards) throw new Error('File không đúng định dạng sao lưu của app.')
  const inc = fromObj(o)
  let nCards = 0, nAtt = 0
  setState((s) => {
    for (const [id, c] of Object.entries(inc.cards)) {
      const mine = s.cards[id]
      if (!mine || c.last > mine.last || (c.last === mine.last && c.reps > mine.reps)) { s.cards[id] = c; nCards++ }
    }
    for (const [d, l] of Object.entries(inc.log)) {
      const m = (s.log[d as unknown as number] ??= { new: 0, rev: 0 })
      m.new = Math.max(m.new, l.new); m.rev = Math.max(m.rev, l.rev)
      if (l.newSent || m.newSent) m.newSent = Math.max(m.newSent ?? 0, l.newSent ?? 0)
      if (l.newCum || m.newCum) m.newCum = Math.max(m.newCum ?? 0, l.newCum ?? 0)
    }
    for (const [k, f] of Object.entries(inc.flags)) if (!s.flags[k]) s.flags[k] = f
    const byId = new Map(s.attempts.map((a) => [a.id, a]))
    for (const a of inc.attempts) {
      const m = byId.get(a.id)
      if (!m) { s.attempts.push(a); nAtt++ }
      else if (a.fb && (!m.fb || a.fb.at > m.fb.at)) m.fb = a.fb
    }
    s.attempts.sort((x, y) => x.at - y.at)
    const dh = new Set(s.drills.map((x) => x.hanzi))
    for (const d of inc.drills) if (!dh.has(d.hanzi)) { s.drills.push(d); dh.add(d.hanzi) }
    const rk = new Set(s.reports.map((r) => r.at + r.text))
    for (const r of inc.reports) if (!rk.has(r.at + r.text)) s.reports.push(r)
    s.reports.sort((x, y) => x.at - y.at)
  })
  return `Đã gộp: ${nCards} thẻ được cập nhật, ${nAtt} bài làm mới.`
}

/** Xin trình duyệt giữ dữ liệu lâu dài (giảm rủi ro iOS tự xóa). */
export function requestPersist() {
  navigator.storage?.persist?.().catch(() => {})
}
