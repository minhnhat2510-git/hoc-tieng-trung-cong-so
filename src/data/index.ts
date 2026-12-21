import type { Card, Sentence, Session, Word } from '../types'

const mods = import.meta.glob<Session>('./sessions/*.json', { eager: true, import: 'default' })

export const sessions: Session[] = Object.values(mods).sort((a, b) => a.lesson - b.lesson || a.session - b.session)
export const sessionById = new Map(sessions.map((s) => [s.id, s]))
export const lessons = [...new Set(sessions.map((s) => s.lesson))]

const wordMap = new Map<string, Word>()
let order = 0
for (const core of [true, false]) {
  for (const s of sessions) {
    for (const v of core ? s.vocab : s.extra) {
      const key = v.hanzi
      const w = wordMap.get(key)
      if (w) {
        if (!w.sessions.includes(s.id)) w.sessions.push(s.id)
        if (core && !w.core) w.core = true
        for (const c of v.colloc) if (!w.colloc.some((x) => x.hanzi === c.hanzi)) w.colloc.push(c)
        continue
      }
      wordMap.set(key, { key, hanzi: v.hanzi, pinyin: v.pinyin, vi: v.vi, colloc: [...v.colloc], core, sessions: [s.id], lesson: s.lesson, order: 0 })
    }
  }
}
// Thứ tự học: theo bài, trong mỗi bài từ chính trước rồi từ mở rộng
export const words: Word[] = [...wordMap.values()].sort((a, b) => a.lesson - b.lesson || Number(b.core) - Number(a.core) || 0)
for (const w of words) w.order = order++
export const wordByKey = wordMap

export const allSentences: Sentence[] = []
const seen = new Set<string>()
// Câu trùng nhau: ưu tiên bản lấy từ tóm tắt buổi học (có ngày) hơn bản soạn từ slide
const bySource = [...sessions].sort((a, b) => Number(!a.date) - Number(!b.date))
for (const s of bySource) for (const x of s.sentences) if (!seen.has(x.id)) { seen.add(x.id); allSentences.push(x) }
export const sentenceById = new Map(allSentences.map((s) => [s.id, s]))

/** Câu ví dụ chứa từ, ưu tiên câu có bản dịch và câu gắn với từ đó. */
export function examplesFor(hanzi: string, limit = 3): Sentence[] {
  return allSentences
    .filter((s) => s.hanzi.includes(hanzi))
    .sort((a, b) => Number(b.word === hanzi) - Number(a.word === hanzi) || Number(!!b.vi) - Number(!!a.vi) || a.hanzi.length - b.hanzi.length)
    .slice(0, limit)
}

export function cardsFor(includeExtra: boolean): Card[] {
  const out: Card[] = []
  for (const w of words) {
    if (!w.core && !includeExtra) continue
    out.push({ id: 'rec:' + w.key, kind: 'rec', word: w })
    if (w.core) out.push({ id: 'prod:' + w.key, kind: 'prod', word: w })
  }
  return out
}

export function sessionDate(s: Session) {
  if (!s.date) return ''
  const [, m, d] = s.date.split('-')
  return `${d}/${m}`
}
/** Tên bài: "Bài 4" hoặc "Dự án 2". */
export function lessonName(l: number) {
  const p = sessions.find((s) => s.lesson === l)?.project
  return p ? `Dự án ${p}` : `Bài ${l}`
}
export function sessionLabel(s: Session) {
  return s.date ? `${lessonName(s.lesson)} · buổi ${s.session} (${sessionDate(s)})` : `${lessonName(s.lesson)} · buổi ${s.session} (từ slide)`
}

/** Câu dùng cho thẻ dịch Việt → Trung. */
const SKIP_GROUP = /Đối chiếu|Tổng kết|Nghe & đáp|Thẻ biến số|Bài tập|Mẫu nói|thẻ thực hành/i
export const translatable: { sent: Sentence; lesson: number; session: string }[] = []
{
  const seenT = new Set<string>(), seenH = new Set<string>()
  for (const s of sessions) for (const x of s.sentences) {
    if (seenT.has(x.id) || !x.vi || !x.pinyin || x.hanzi.includes('…') || SKIP_GROUP.test(x.group)) continue
    // Câu đọc email, câu còn chỗ trống, và câu lặp lại câu đã có
    if ((x.viBy && /[@_→]|任务/.test(x.hanzi)) || seenH.has(x.hanzi)) continue
    const n = x.hanzi.replace(/[^\u3400-\u9fff]/g, '').length
    if (n < 5 || n > 36) continue
    seenT.add(x.id)
    seenH.add(x.hanzi)
    translatable.push({ sent: x, lesson: s.lesson, session: s.id })
  }
}
export function sentenceCards(): Card[] {
  return translatable.map((t) => ({ id: 'sent:' + t.sent.id, kind: 'sent' as const, ...t }))
}
