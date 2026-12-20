import { useEffect, useState } from 'preact/hooks'
import type { Attempt, Drill, Report } from './attempts'

export interface CardState { due: number; ivl: number; ease: number; reps: number; lapses: number; last: number }
export interface Settings { newPerDay: number; revPerDay: number; includeExtra: boolean; sentCards: boolean; sentPerDay: number; showPinyin: boolean; rate: number; autoSpeak: boolean; voiceURI: string; voiceURI2: string; useAudio: boolean; claudeChat: string; claudeIntroFor: string }
export interface Flag { label: string; at: number; note: string }
export interface DayLog { new: number; rev: number; newSent?: number }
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

const KEY = 'tq-ontap.v1'
export const defaultSettings: Settings = { newPerDay: 15, revPerDay: 100, includeExtra: true, sentCards: true, sentPerDay: 5, showPinyin: true, rate: 0.85, autoSpeak: false, voiceURI: '', voiceURI2: '', useAudio: true, claudeChat: '', claudeIntroFor: '' }

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const s = JSON.parse(raw) as State
      return fromObj(s)
    }
  } catch { /* bỏ qua */ }
  return fromObj({})
}

function fromObj(s: Partial<State>): State {
  return { version: 1, cards: s.cards ?? {}, log: s.log ?? {}, flags: s.flags ?? {}, settings: { ...defaultSettings, ...s.settings }, attempts: s.attempts ?? [], drills: s.drills ?? [], reports: s.reports ?? [] }
}

let state = load()
const subs = new Set<() => void>()

export function getState() { return state }
export function setState(fn: (s: State) => State | void) {
  const draft = structuredClone(state)
  state = fn(draft) ?? draft
  localStorage.setItem(KEY, JSON.stringify(state))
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
export function today(): number {
  const d = new Date(Date.now() - 4 * 3600 * 1000)
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000)
}
export function dayLog(s: State, day = today()): DayLog { return s.log[day] ?? { new: 0, rev: 0 } }

export function exportJSON(): string {
  return JSON.stringify({ app: 'tq-ontap', exportedAt: new Date().toISOString(), ...state }, null, 1)
}
export function importJSON(text: string) {
  const s = JSON.parse(text)
  if (!s || typeof s !== 'object' || !s.cards) throw new Error('File không đúng định dạng sao lưu của app.')
  setState(() => fromObj(s))
}

/** Xin trình duyệt giữ dữ liệu lâu dài (giảm rủi ro iOS tự xóa). */
export function requestPersist() {
  navigator.storage?.persist?.().catch(() => {})
}
