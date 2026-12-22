import type { Card } from './types'
import { cauMoiCards, collocCards, drillCards } from './attempts'
import { cardsFor, lessons, sentenceCards, sessionById, words } from './data'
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

/** Bài đang chọn ở "Ôn hôm nay" (bỏ số bài không còn tồn tại). */
export function pickedLessons(st: State): number[] { return st.settings.todayLessons.filter((l) => lessons.includes(l)) }

/** Bài được chọn mà thẻ thuộc về. Một từ có thể xuất hiện ở nhiều bài. */
function lessonIn(c: Card, pick: number[]): number | undefined {
  if (c.kind === 'sent') return pick.find((l) => l === c.lesson)
  return pick.find((l) => l === c.word.lesson) ?? pick.find((l) => c.word.sessions.some((id) => sessionById.get(id)?.lesson === l))
}

/** Xếp xen kẽ: mỗi bài được chọn góp lần lượt một thẻ. Từ của chính bài đó đứng trước từ cũ gặp lại trong bài. */
function roundRobin(cards: Card[], pick: number[]): Card[] {
  const old = (c: Card, l: number) => Number(c.kind !== 'sent' && c.word.lesson !== l)
  const by = pick.map((l) => cards.filter((c) => lessonIn(c, pick) === l).sort((a, b) => old(a, l) - old(b, l))), out: Card[] = []
  for (let i = 0; i < Math.max(0, ...by.map((b) => b.length)); i++) for (const b of by) if (b[i]) out.push(b[i])
  return out
}

/** Thẻ đến hạn và thẻ mới cho hôm nay.
 *  Có chọn bài: chỉ lấy thẻ của các bài đó (cộng thẻ từ nhận xét của Claude); thẻ đến hạn của bài khác trả về ở otherDue.
 *  extra: học thêm sau khi đã đủ hạn mức thẻ mới trong ngày. */
export function buildToday(st: State, extra = false): { due: Card[]; fresh: Card[]; otherDue: Card[] } {
  const day = today()
  const log = dayLog(st, day)
  const all = allCards(st)
  const pick = pickedLessons(st)
  const wanted = (c: Card) => !pick.length || fromFeedback(c) || lessonIn(c, pick) !== undefined
  const revLeft = Math.max(0, st.settings.revPerDay - log.rev)
  const allDue = all
    .filter((c) => st.cards[c.id] && st.cards[c.id].due <= day)
    .sort((a, b) => st.cards[a.id].due - st.cards[b.id].due)
  const due = allDue.filter(wanted).slice(0, revLeft)
  const otherDue = allDue.filter((c) => !wanted(c)).slice(0, revLeft - due.length)

  const open = unlockedLessons(st)
  const ready = all.filter((c) => {
    if (st.cards[c.id] || !wanted(c)) return false
    if (fromFeedback(c) || c.kind === 'rec') return true
    // Bài tự chọn thì mở câu dịch ngay, không cần học đủ một nửa số từ trước
    if (c.kind === 'sent') return pick.length > 0 || open.has(c.lesson)
    // Thẻ Việt → Hán chỉ mở khi thẻ nhận diện đã học từ hôm trước
    const r = st.cards['rec:' + c.word.key]
    return !!r && r.reps >= 1 && r.last < day
  })
  const order = (cards: Card[]) => (pick.length ? roundRobin(cards, pick) : cards)
  const left = (perDay: number, used = 0) => Math.max(0, extra ? perDay : perDay - used)
  const newWords = order(ready.filter((c) => c.kind !== 'sent')).slice(0, left(st.settings.newPerDay, log.new))
  const fresh = [
    // Ưu tiên thẻ Việt → Hán đã mở (từ đã quen) trước thẻ từ mới hoàn toàn, thẻ câu để cuối
    ...newWords.filter((c) => c.kind === 'prod'), ...newWords.filter((c) => c.kind === 'rec'),
    ...ready.filter(fromFeedback).slice(0, left(st.settings.cumPerDay, log.newCum)),
    ...order(ready.filter((c) => c.kind === 'sent' && !fromFeedback(c))).slice(0, left(st.settings.sentPerDay, log.newSent)),
  ]
  return { due, fresh, otherDue }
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
