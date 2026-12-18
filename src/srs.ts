import type { Card } from './types'
import { cardsFor } from './data'
import { type CardState, type State, dayLog, today } from './store'

export type Grade = 1 | 2 | 3 | 4 // Quên / Khó / Được / Dễ

export function schedule(prev: CardState | undefined, g: Grade, day = today()): CardState {
  const s: CardState = prev ? { ...prev } : { due: day, ivl: 0, ease: 2.5, reps: 0, lapses: 0, last: day }
  if (g === 1) {
    s.ease = Math.max(1.3, s.ease - 0.2)
    if (s.reps > 0) s.lapses++
    s.ivl = 0
    s.reps = 0
    s.due = day // còn trong buổi ôn, sẽ quay lại
  } else {
    let ivl: number
    if (s.reps === 0) ivl = g === 2 ? 1 : g === 3 ? 1 : 3
    else if (s.reps === 1) ivl = g === 2 ? 2 : g === 3 ? 3 : 5
    else ivl = g === 2 ? s.ivl * 1.2 : g === 3 ? s.ivl * s.ease : s.ivl * s.ease * 1.3
    if (g === 2) s.ease = Math.max(1.3, s.ease - 0.15)
    if (g === 4) s.ease += 0.15
    s.ivl = Math.max(1, Math.round(Math.min(ivl, 3650)))
    s.reps++
    s.due = day + s.ivl
  }
  s.last = day
  return s
}

export function previewLabel(prev: CardState | undefined, g: Grade): string {
  if (g === 1) return '<1 ph'
  const d = schedule(prev, g, 0).ivl
  if (d < 30) return `${d} ng`
  if (d < 365) return `${Math.round(d / 30)} th`
  return `${(d / 365).toFixed(1)} n`
}

/** Thẻ đến hạn và thẻ mới cho hôm nay. */
export function buildToday(st: State): { due: Card[]; fresh: Card[] } {
  const day = today()
  const log = dayLog(st, day)
  const all = cardsFor(st.settings.includeExtra)
  const due = all
    .filter((c) => st.cards[c.id] && st.cards[c.id].due <= day)
    .sort((a, b) => st.cards[a.id].due - st.cards[b.id].due)
    .slice(0, Math.max(0, st.settings.revPerDay - log.rev))
  const newLeft = Math.max(0, st.settings.newPerDay - log.new)
  const fresh: Card[] = []
  for (const c of all) {
    if (fresh.length >= newLeft) break
    if (st.cards[c.id]) continue
    if (c.kind === 'prod') {
      // Thẻ Việt → Hán chỉ mở khi thẻ nhận diện đã học từ hôm trước
      const r = st.cards['rec:' + c.word.key]
      if (!r || r.reps < 1 || r.last >= day) continue
    }
    fresh.push(c)
  }
  // Ưu tiên thẻ Việt → Hán đã mở (từ đã quen) trước thẻ từ mới hoàn toàn
  fresh.sort((a, b) => Number(b.kind === 'prod') - Number(a.kind === 'prod'))
  return { due, fresh }
}

export function stats(st: State) {
  const all = cardsFor(st.settings.includeExtra)
  let learned = 0, mature = 0
  for (const c of all) {
    const s = st.cards[c.id]
    if (!s) continue
    learned++
    if (s.ivl >= 21) mature++
  }
  return { total: all.length, learned, mature }
}

export function streak(st: State): number {
  let d = today(), n = 0
  if (!st.log[d]) d--
  while (st.log[d] && st.log[d].new + st.log[d].rev > 0) { n++; d-- }
  return n
}
