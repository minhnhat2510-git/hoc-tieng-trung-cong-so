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
for (const s of sessions) for (const x of s.sentences) if (!seen.has(x.id)) { seen.add(x.id); allSentences.push(x) }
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

export function sessionLabel(s: Session) {
  const [y, m, d] = s.date.split('-')
  void y
  return `Bài ${s.lesson} · buổi ${s.session} (${d}/${m})`
}
