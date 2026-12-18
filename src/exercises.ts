import type { Sentence, Word } from './types'
import { sessions, words } from './data'
import { shuffle } from './ui'

const CJK = /[\u3400-\u9fff]/
const ONLY_CJK = /^[\u3400-\u9fff，。？！、：；“”‘’（）《》·…]+$/
const VOWELS = /[aeiouüvāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]+/gi

/** Đếm số âm tiết của một từ pinyin (mỗi cụm nguyên âm = 1 âm tiết). */
function syllables(word: string): number {
  return word
    .toLowerCase()
    .split(/['’\-]/)
    .reduce((n, part) => n + (part.replace(/[^a-züāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/g, '').match(VOWELS)?.length ?? 0), 0)
}

/**
 * Tách câu chữ Hán thành từ theo cách pinyin đã chia khoảng trắng.
 * Trả về null nếu số âm tiết không khớp số chữ Hán (câu có số, chữ Latin…).
 */
export function segment(hanzi: string, pinyin: string): string[] | null {
  if (!ONLY_CJK.test(hanzi)) return null
  const pyWords = pinyin.split(/\s+/).filter(Boolean)
  const counts = pyWords.map(syllables).filter((n) => n > 0)
  const chars = [...hanzi]
  const nCJK = chars.filter((c) => CJK.test(c)).length
  if (counts.reduce((a, b) => a + b, 0) !== nCJK) return null
  const out: string[] = []
  let i = 0
  for (const n of counts) {
    let w = ''
    let got = 0
    while (i < chars.length && got < n) {
      const c = chars[i++]
      w += c
      if (CJK.test(c)) got++
    }
    // dấu câu đi liền sau gắn vào từ trước
    while (i < chars.length && !CJK.test(chars[i])) w += chars[i++]
    out.push(w)
  }
  if (i < chars.length && out.length) out[out.length - 1] += chars.slice(i).join('')
  return out
}

/** Gộp các từ thành tối đa `max` mảnh để xếp. */
export function toTiles(ws: string[], max = 7): string[] {
  const t = [...ws]
  const len = (s: string) => [...s].filter((c) => CJK.test(c)).length
  while (t.length > max) {
    let best = 0
    let bestLen = Infinity
    for (let k = 0; k < t.length - 1; k++) {
      // không gộp qua dấu phẩy/chấm
      if (/[，。？！；：]$/.test(t[k])) continue
      const l = len(t[k]) + len(t[k + 1])
      if (l < bestLen) { bestLen = l; best = k }
    }
    if (bestLen === Infinity) break
    t.splice(best, 2, t[best] + t[best + 1])
  }
  return t
}

export interface OrderItem { sent: Sentence; lesson: number; session: string; tiles: string[] }
export interface ClozeItem { sent: Sentence; lesson: number; session: string; word: Word; options: string[] }

function pool() {
  const out: { sent: Sentence; lesson: number; session: string }[] = []
  const seen = new Set<string>()
  for (const s of sessions) for (const x of s.sentences) {
    if (seen.has(x.id) || x.hanzi.includes('…')) continue
    seen.add(x.id)
    out.push({ sent: x, lesson: s.lesson, session: s.id })
  }
  return out
}
const ALL = pool()

export function inScope(scope: string, lesson: number, session: string) {
  if (scope === 'all') return true
  if (scope.startsWith('L')) return lesson === Number(scope.slice(1))
  return session === scope
}

export function orderItems(scope: string): OrderItem[] {
  const out: OrderItem[] = []
  for (const p of ALL) {
    if (!inScope(scope, p.lesson, p.session) || !p.sent.pinyin) continue
    const n = [...p.sent.hanzi].filter((c) => CJK.test(c)).length
    if (n < 6 || n > 28) continue
    const seg = segment(p.sent.hanzi, p.sent.pinyin)
    if (!seg || seg.length < 3) continue
    const tiles = toTiles(seg, n > 16 ? 8 : 6)
    if (tiles.length < 3) continue
    out.push({ ...p, tiles })
  }
  return out
}

const coreByLen = (len: number, lesson: number) =>
  words.filter((w) => w.core && [...w.hanzi].length === len && w.lesson === lesson)

export function clozeItems(scope: string): ClozeItem[] {
  const out: ClozeItem[] = []
  for (const p of ALL) {
    if (!inScope(scope, p.lesson, p.session)) continue
    const x = p.sent
    // Từ cần điền: từ gắn với câu, hoặc từ in đậm, hoặc từ chính dài nhất có trong câu
    const cands = [x.word, ...x.hl].filter(Boolean) as string[]
    let w: Word | undefined
    for (const c of cands) { const ww = words.find((y) => y.hanzi === c); if (ww && x.hanzi.includes(ww.hanzi)) { w = ww; break } }
    if (!w) w = words.filter((y) => y.core && y.hanzi.length >= 2 && x.hanzi.includes(y.hanzi)).sort((a, b) => b.hanzi.length - a.hanzi.length)[0]
    if (!w) continue
    const len = [...w.hanzi].length
    let ds = shuffle(coreByLen(len, w.lesson).filter((y) => y.hanzi !== w!.hanzi && !x.hanzi.includes(y.hanzi))).map((y) => y.hanzi)
    if (ds.length < 3) ds = [...ds, ...shuffle(words.filter((y) => y.core && [...y.hanzi].length === len && y.hanzi !== w!.hanzi && !x.hanzi.includes(y.hanzi))).map((y) => y.hanzi)]
    ds = [...new Set(ds)].slice(0, 3)
    if (ds.length < 3) continue
    out.push({ ...p, word: w, options: shuffle([w.hanzi, ...ds]) })
  }
  return out
}
