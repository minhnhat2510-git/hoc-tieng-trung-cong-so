import type { Card } from './types'
import { cauMoiCards, collocCards, drillCards } from './attempts'
import { cardsFor, lessons, sentenceCards, words } from './data'
import { type CardState, type State, dayLog, dayTotal, today } from './store'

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

function allCards(st: State): Card[] {
  // Câu luyện lỗi, câu mới, cụm cần nhớ xen kẽ nhau (chỉ tính thẻ chưa học) để không loại nào chiếm hết hạn mức
  const kinds = [drillCards(st.drills), cauMoiCards(st.attempts, st.cards), collocCards(st.attempts)]
  const mix = kinds.flatMap((k) => k.filter((c) => st.cards[c.id]))
  const wait = kinds.map((k) => k.filter((c) => !st.cards[c.id]))
  for (let i = 0; i < Math.max(...wait.map((k) => k.length)); i++) for (const k of wait) if (k[i]) mix.push(k[i])
  return [...cardsFor(st.settings.includeExtra), ...mix, ...(st.settings.sentCards ? sentenceCards() : [])]
}

/** Thẻ sinh ra từ nhận xét của Claude: cụm cần nhớ (c-), câu mới luyện cụm (n-) và câu luyện lỗi (d-). Có hạn mức riêng mỗi ngày. */
export function fromFeedback(c: Card) { return c.kind === 'sent' && /^[cdn]-/.test(c.sent.id) }

/** Bài đã học ít nhất một nửa số từ chính thì mở thẻ dịch câu của bài đó. */
function unlockedLessons(st: State): Set<number> {
  const tot: Record<number, number> = {}, done: Record<number, number> = {}
  for (const w of words) if (w.core) {
    tot[w.lesson] = (tot[w.lesson] ?? 0) + 1
    if (st.cards['rec:' + w.key]) done[w.lesson] = (done[w.lesson] ?? 0) + 1
  }
  const open = new Set(Object.keys(tot).map(Number).filter((l) => (done[l] ?? 0) >= tot[l] / 2))
  // Buổi không có từ mới (Dự án ôn tập) mở cùng lúc với bài đứng trước nó
  lessons.forEach((l, i) => { if (!tot[l] && i > 0 && open.has(lessons[i - 1])) open.add(l) })
  return open
}

/** Thẻ đến hạn và thẻ mới cho hôm nay. */
export function buildToday(st: State): { due: Card[]; fresh: Card[] } {
  const day = today()
  const log = dayLog(st, day)
  const all = allCards(st)
  const due = all
    .filter((c) => st.cards[c.id] && st.cards[c.id].due <= day)
    .sort((a, b) => st.cards[a.id].due - st.cards[b.id].due)
    .slice(0, Math.max(0, st.settings.revPerDay - log.rev))
  let newLeft = Math.max(0, st.settings.newPerDay - log.new)
  let sentLeft = Math.max(0, st.settings.sentPerDay - (log.newSent ?? 0))
  let cumLeft = Math.max(0, st.settings.cumPerDay - (log.newCum ?? 0))
  const open = unlockedLessons(st)
  const fresh: Card[] = []
  for (const c of all) {
    if (st.cards[c.id]) continue
    if (fromFeedback(c)) {
      // Không cần chờ mở khóa theo bài
      if (cumLeft <= 0) continue
      cumLeft--
    } else if (c.kind === 'sent') {
      if (sentLeft <= 0 || !open.has(c.lesson)) continue
      sentLeft--
    } else {
      if (newLeft <= 0) continue
      if (c.kind === 'prod') {
        // Thẻ Việt → Hán chỉ mở khi thẻ nhận diện đã học từ hôm trước
        const r = st.cards['rec:' + c.word.key]
        if (!r || r.reps < 1 || r.last >= day) continue
      }
      newLeft--
    }
    fresh.push(c)
  }
  // Ưu tiên thẻ Việt → Hán đã mở (từ đã quen) trước thẻ từ mới hoàn toàn, thẻ câu để cuối
  const rank = (c: Card) => (c.kind === 'prod' ? 0 : c.kind === 'rec' ? 1 : 2)
  fresh.sort((a, b) => rank(a) - rank(b))
  return { due, fresh }
}

export function stats(st: State) {
  const all = allCards(st)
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
  while (st.log[d] && dayTotal(st.log[d]) > 0) { n++; d-- }
  return n
}
