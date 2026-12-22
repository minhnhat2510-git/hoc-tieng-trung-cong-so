// Bài làm dịch câu: lưu câu người học gõ, so sánh với đáp án, nhận xét từ Claude và câu luyện lỗi.
import type { Card } from './types'
import { type CardState, dayOf, getState, setState, today } from './store'

export type Verdict = 'dung' | 'gan' | 'sai'
export interface ErrItem { loai: string; sai: string; sua: string; vi_sao: string }
/** Cụm từ hay đi cùng nhau (collocation) cần nhớ */
export interface Colloc { hanzi: string; pinyin: string; vi: string }
/** Câu mới Claude soạn: tình huống khác, dùng lại cụm vừa học */
export interface CauMoi { vi: string; hanzi: string; pinyin: string; cum: string[] }
export interface Feedback {
  verdict: Verdict
  errors: ErrItem[]
  sua_theo_ban?: string
  pinyin?: string
  ghi_chu?: string
  cum?: Colloc[]
  cau_moi?: CauMoi
  at: number
  /** claude-app: dán từ ứng dụng Claude; claude-code: nhập từ file nhận xét */
  src: 'claude-app' | 'claude-code'
}
export interface Attempt {
  id: string
  sentId: string
  vi: string
  answer: string
  answerPy: string
  input: string
  /** Đáp án của bạn (từ nhận xét lần trước) dùng để so sánh lần này, nếu có */
  mine?: string
  at: number
  auto: Verdict
  score: number
  fb?: Feedback
}
export interface Drill { id: string; hanzi: string; pinyin: string; vi: string; focus: string; lesson: number; at: number }
export interface Report { at: number; text: string }

export const VERDICT_LABEL: Record<Verdict, string> = { dung: 'Đúng', gan: 'Gần đúng', sai: 'Sai' }

// ---------- So sánh chữ Hán ----------
const keep = (s: string) => [...s].filter((c) => /[\u3400-\u9fff0-9A-Za-z]/.test(c))

export type DiffOp = { t: 'eq' | 'miss' | 'extra'; s: string }

/** So sánh từng chữ (LCS). miss = có trong đáp án mà bạn thiếu, extra = bạn viết thêm/sai. */
export function diffChars(input: string, answer: string): { ops: DiffOp[]; score: number } {
  const a = keep(input), b = keep(answer)
  const n = a.length, m = b.length
  const L = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1])
  const ops: DiffOp[] = []
  const push = (t: DiffOp['t'], s: string) => {
    const last = ops[ops.length - 1]
    if (last && last.t === t) last.s += s; else ops.push({ t, s })
  }
  let i = 0, j = 0
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { push('eq', a[i]); i++; j++ }
    else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { push('extra', a[i]); i++ }
    else { push('miss', b[j]); j++ }
  }
  const score = Math.max(n, m) ? L[0][0] / Math.max(n, m) : 0
  return { ops, score }
}

export function autoVerdict(score: number): Verdict {
  return score >= 0.999 ? 'dung' : score >= 0.7 ? 'gan' : 'sai'
}

/** Mức chấm gợi ý: 1 Quên, 2 Khó, 3 Được */
export function suggestGrade(v: Verdict): 1 | 2 | 3 { return v === 'dung' ? 3 : v === 'gan' ? 2 : 1 }

// ---------- Đáp án của bạn ----------
export interface Mine { hanzi: string; pinyin: string; at: number; verdict: Verdict; cum: Colloc[] }

/** Lần nhận xét gần nhất của Claude cho câu này: chấm đúng thì câu bạn viết là đáp án, ngược lại là câu Claude sửa theo cách nói của bạn. */
export function mineFor(attempts: Attempt[], sentId: string): Mine | null {
  for (let i = attempts.length - 1; i >= 0; i--) {
    const a = attempts[i]
    if (a.sentId !== sentId || !a.fb) continue
    const hanzi = a.fb.sua_theo_ban || (a.fb.verdict === 'dung' ? a.input : '')
    if (!hanzi) continue
    return { hanzi, pinyin: a.fb.pinyin ?? '', at: a.fb.at, verdict: a.fb.verdict, cum: a.fb.cum ?? [] }
  }
  return null
}

/** Mọi cụm cần nhớ từ các nhận xét, mới nhất trước, không trùng. */
export function allCollocs(attempts: Attempt[]): (Colloc & { vi_cau: string })[] {
  const seen = new Set<string>(), out: (Colloc & { vi_cau: string })[] = []
  for (let i = attempts.length - 1; i >= 0; i--) for (const c of attempts[i].fb?.cum ?? []) {
    if (seen.has(c.hanzi)) continue
    seen.add(c.hanzi); out.push({ ...c, vi_cau: attempts[i].vi })
  }
  return out
}

export function recordAttempt(sent: { id: string; vi: string; hanzi: string; pinyin: string }, input: string): Attempt {
  const mine = mineFor(getState().attempts, sent.id)
  const { score } = diffChars(input, mine?.hanzi ?? sent.hanzi)
  const at: Attempt = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    sentId: sent.id, vi: sent.vi, answer: sent.hanzi, answerPy: sent.pinyin, mine: mine?.hanzi,
    input: input.trim(), at: Date.now(), auto: autoVerdict(score), score: Math.round(score * 100) / 100,
  }
  setState((s) => {
    s.attempts.push(at)
    if (s.attempts.length > 3000) s.attempts.splice(0, s.attempts.length - 3000)
  })
  return at
}

// ---------- Hỏi Claude (dùng một chat cố định trong ứng dụng Claude) ----------
const INTRO = `(Nếu trong chat này đã có hướng dẫn chấm cũ thì dùng bản này thay thế.)

Mình đang học tiếng Trung công sở (trình độ sơ–trung cấp). Mục tiêu chính: biết dùng từ đúng như người Trung Quốc thật sự nói trong công việc — tính ứng dụng, và các cụm từ hay đi cùng nhau (collocation, kiểu như khi học tiếng Anh). Trong chat này mình sẽ gửi lần lượt từng câu dịch Việt → Trung để bạn chấm. Mỗi câu gồm: id, câu tiếng Việt, đáp án tham khảo (từ giáo trình), có thể có câu đã được sửa lần trước, và câu mình viết.

Với mỗi câu:
1. Câu của mình đúng, gần đúng hay sai? Đáp án chỉ để tham khảo: câu khác đáp án nhưng đúng và tự nhiên thì là đúng, đừng sửa cho giống đáp án. Câu đúng ngữ pháp nhưng người Trung không nói vậy (dịch từng chữ, kết hợp từ gượng, sai văn phong công sở) thì là gần đúng.
2. Liệt kê từng lỗi: chỗ sai, nên sửa thành gì, và vì sao. Chú trọng cách dùng từ thực tế: động từ nào đi với danh từ nào, từ nào hợp văn phong công sở, người bản xứ hay nói thế nào. Mọi chữ Hán đều kèm pinyin.
3. Viết lại câu của mình cho đúng và tự nhiên, giữ tối đa cách dùng từ và cấu trúc của mình (sửa ít nhất có thể).
4. Nêu 2–4 cụm từ hay đi cùng nhau đáng nhớ trong câu này (ví dụ 负责业务, 建立信誉, 提高知名度), mỗi cụm có pinyin và nghĩa.
5. Nếu có, nêu 1 mẹo ngắn để lần sau không sai. Nếu có câu đã sửa lần trước, cho biết lần này mình đã sửa được lỗi cũ chưa. Nếu mình lặp lại lỗi đã mắc ở câu trước trong chat này thì nhắc mình.
6. Soạn 1 câu tiếng Việt mới để vài ngày sau mình tự dịch, nhằm luyện lại cụm ở mục 4 trong tình huống khác: chọn 1 cụm (nhiều nhất 2), ưu tiên cụm mình vừa dùng sai; tình huống công sở khác hẳn câu đang chấm, là câu người Trung thật sự hay nói; từ vựng còn lại ở trình độ sơ–trung cấp, câu tiếng Trung khoảng 8–25 chữ; câu tiếng Việt phải tự nhiên. Chỉ ghi câu này trong khối JSON ("cau_moi"), đừng nhắc tới ở phần trả lời để mình khỏi biết trước đáp án. Nếu câu cần chấm có ghi "không cần soạn câu mới" thì để "cau_moi": null.

Trả lời bằng tiếng Việt, ngắn gọn. Cuối mỗi câu trả lời thêm một khối mã JSON đúng mẫu dưới đây, "tq" là id của câu, để mình dán vào app:
\`\`\`json
{"tq":"<id>","verdict":"dung|gan|sai","errors":[{"loai":"ngữ pháp|dùng từ|kết hợp từ|trật tự từ|thiếu từ|thừa từ|văn phong|chữ viết","sai":"…","sua":"…","vi_sao":"…"}],"sua_theo_ban":"câu đã sửa theo cách nói của mình","pinyin":"pinyin của câu đã sửa","cum":[{"hanzi":"…","pinyin":"…","vi":"…"}],"ghi_chu":"mẹo ngắn","cau_moi":{"vi":"câu tiếng Việt mới","hanzi":"câu tiếng Trung","pinyin":"…","cum":["cụm được luyện, viết đúng như trong câu"]}}
\`\`\``

function itemText(a: Attempt) {
  return `Câu cần chấm (id: ${a.id})
Câu tiếng Việt: ${a.vi}
Đáp án tham khảo: ${a.answer} (${a.answerPy})${a.mine ? `\nCâu đã được sửa lần trước: ${a.mine}` : ''}
Câu mình viết: ${a.input}${a.sentId.startsWith('n-') ? '\n(Đây là câu mới bạn đã soạn để luyện cụm: xem mình dùng cụm đã đúng chưa, không cần soạn câu mới.)' : ''}`
}

/** Đổi khi sửa INTRO để chat đang dùng nhận lại hướng dẫn mới. */
const INTRO_VER = '#2'
export function introSent(s: { claudeChat: string; claudeIntroFor: string }) { return !!s.claudeChat && s.claudeIntroFor === s.claudeChat + INTRO_VER }

/** Kèm hướng dẫn chấm cho đến khi nhận về nhận xét đúng mẫu mới (xem savePasted), sau đó chỉ gửi câu cần chấm. */
export function claudePrompt(a: Attempt): { text: string; withIntro: boolean } {
  const withIntro = !introSent(getState().settings)
  return { text: withIntro ? INTRO + '\n\n' + itemText(a) : itemText(a), withIntro }
}

/** Chép yêu cầu vào bộ nhớ tạm. Không mở link: trên iPhone, link mở từ app trên màn hình chính để lại một trang trắng. */
export async function askClaude(a: Attempt): Promise<string> {
  const { text, withIntro } = claudePrompt(a)
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    return 'Không chép được vào bộ nhớ tạm. Hãy thử lại.'
  }
  const st = getState().settings
  const where = st.claudeChat ? 'chat chấm bài' : 'một chat mới'
  return withIntro
    ? `Đã chép yêu cầu (kèm hướng dẫn chấm). Mở ứng dụng Claude → ${where} → dán và gửi.`
    : 'Đã chép câu cần chấm. Mở ứng dụng Claude → chat chấm bài → dán và gửi.'
}

/** Tìm khối JSON có "tq" trong đoạn văn bản dán vào. */
export function parsePasted(text: string): (Partial<Feedback> & { tq?: string }) | null {
  const start = text.search(/\{\s*"tq"/)
  if (start < 0) return null
  for (let end = text.indexOf('}', start); end >= 0; end = text.indexOf('}', end + 1)) {
    try { return JSON.parse(text.slice(start, end + 1)) } catch { /* thử dấu } tiếp theo */ }
  }
  return null
}

function cleanCauMoi(x: any): CauMoi | undefined {
  if (!x?.vi || !/[\u3400-\u9fff]/.test(String(x.hanzi ?? ''))) return undefined
  const cum = (Array.isArray(x.cum) ? x.cum : [x.cum]).map((c: any) => String(c?.hanzi ?? c ?? '').trim()).filter(Boolean)
  return { vi: String(x.vi).trim(), hanzi: String(x.hanzi).trim(), pinyin: String(x.pinyin ?? ''), cum }
}

function cleanFb(o: any, src: Feedback['src']): Feedback {
  const v: Verdict = ['dung', 'gan', 'sai'].includes(o?.verdict) ? o.verdict : 'sai'
  return {
    verdict: v,
    errors: Array.isArray(o?.errors) ? o.errors.map((e: any) => ({ loai: String(e.loai ?? 'khác'), sai: String(e.sai ?? ''), sua: String(e.sua ?? ''), vi_sao: String(e.vi_sao ?? '') })) : [],
    sua_theo_ban: o?.sua_theo_ban ? String(o.sua_theo_ban) : undefined,
    pinyin: o?.pinyin ? String(o.pinyin) : undefined,
    ghi_chu: o?.ghi_chu ? String(o.ghi_chu) : undefined,
    cum: Array.isArray(o?.cum) ? o.cum.filter((c: any) => c?.hanzi).map((c: any) => ({ hanzi: String(c.hanzi), pinyin: String(c.pinyin ?? ''), vi: String(c.vi ?? '') })) : undefined,
    cau_moi: cleanCauMoi(o?.cau_moi),
    at: Date.now(), src,
  }
}

/** Lưu nhận xét; câu bị chấm sai thì đưa thẻ về hạn hôm nay. */
function applyFb(s: import('./store').State, id: string, fb: Feedback) {
  const a = s.attempts.find((x) => x.id === id)
  if (!a) return false
  // Câu mới đã đưa vào lịch ôn thì giữ nguyên, kể cả khi dán nhận xét lần nữa
  if (a.fb?.cau_moi && s.cards['sent:n-' + id]) fb.cau_moi = a.fb.cau_moi
  a.fb = fb
  if (fb.verdict === 'sai') { const c = s.cards['sent:' + a.sentId]; if (c) { c.due = Math.min(c.due, today()); c.ivl = 0; c.reps = 0 } }
  return true
}

export function savePasted(id: string, text: string): string | null {
  const o = parsePasted(text)
  if (!o) return 'Không thấy khối JSON có "tq" trong đoạn đã dán.'
  if (o.tq && o.tq !== id) return 'Khối JSON này thuộc câu khác.'
  setState((s) => {
    applyFb(s, id, cleanFb(o, 'claude-app'))
    // Nhận xét có mục "cau_moi" nghĩa là chat đã theo hướng dẫn mới; thiếu thì lần sau gửi lại hướng dẫn
    const isNew = s.attempts.find((x) => x.id === id)?.sentId.startsWith('n-')
    if ('cau_moi' in o) s.settings.claudeIntroFor = s.settings.claudeChat && s.settings.claudeChat + INTRO_VER
    else if (!isNew) s.settings.claudeIntroFor = ''
  })
  return null
}

// ---------- Xuất bài làm / nhập nhận xét (Claude Code) ----------
export function exportAttempts(attempts: Attempt[]): string {
  const pending = attempts.filter((a) => a.fb?.src !== 'claude-code')
  return JSON.stringify({
    app: 'tq-ontap', kind: 'bai-lam', exportedAt: new Date().toISOString(),
    attempts: pending.map(({ id, sentId, vi, answer, answerPy, input, mine, at, auto, score, fb }) =>
      ({ id, sentId, vi, answer, answerPy, mine, input, at: new Date(at).toISOString(), auto, score, fb })),
  }, null, 1)
}

export function importReview(text: string): string {
  const o = JSON.parse(text)
  if (o?.kind !== 'nhan-xet') throw new Error('File không phải file nhận xét (kind: "nhan-xet").')
  let n = 0, d = 0
  setState((s) => {
    for (const it of o.items ?? []) if (it?.id && applyFb(s, it.id, cleanFb(it, 'claude-code'))) n++
    const have = new Set(s.drills.map((x) => x.hanzi))
    for (const x of o.drills ?? []) {
      if (!x?.hanzi || !x?.vi || have.has(x.hanzi)) continue
      have.add(x.hanzi)
      s.drills.push({ id: 'd-' + Date.now().toString(36) + d, hanzi: String(x.hanzi), pinyin: String(x.pinyin ?? ''), vi: String(x.vi), focus: String(x.focus ?? ''), lesson: Number(x.lesson) || 0, at: Date.now() })
      d++
    }
    if (o.tong_ket) s.reports.push({ at: Date.now(), text: String(o.tong_ket) })
  })
  return `Đã nhập nhận xét cho ${n} câu và ${d} câu luyện lỗi mới.`
}

/** Thẻ ôn cho cụm cần nhớ: mặt trước là nghĩa tiếng Việt (kèm câu gốc), đáp án là cụm tiếng Trung. */
export function collocCards(attempts: Attempt[]): Card[] {
  return allCollocs(attempts).filter((c) => c.vi).map((c) => ({
    id: 'sent:c-' + c.hanzi, kind: 'sent' as const, lesson: 0, session: '',
    sent: { id: 'c-' + c.hanzi, hanzi: c.hanzi, pinyin: c.pinyin, vi: c.vi, hl: [], word: null, group: 'Cụm cần nhớ', ctx: c.vi_cau },
  }))
}

/** Số ngày chờ trước khi câu mới vào "Ôn hôm nay", để không làm theo trí nhớ ngắn hạn. */
export const CAU_MOI_WAIT = 3
/** Ngày (số thứ tự như today()) câu mới bắt đầu vào lịch ôn. */
export function cauMoiDay(fb: Feedback) { return dayOf(fb.at) + CAU_MOI_WAIT }

/** Thẻ câu mới luyện cụm. Mỗi câu gốc chỉ giữ câu mới gần nhất chưa học (để không dồn ứ) cùng các câu đã học.
 *  Câu chấm từ chính thẻ câu mới thì không sinh thêm. ready: chỉ lấy câu đã qua thời gian chờ. */
export function cauMoiCards(attempts: Attempt[], cards: Record<string, CardState>, ready = true): Card[] {
  const day = today(), waiting = new Map<string, Card>(), out: Card[] = []
  for (const a of attempts) {
    const x = a.fb?.cau_moi
    if (!x || a.sentId.startsWith('n-')) continue
    const id = 'n-' + a.id
    const py = new Map((a.fb!.cum ?? []).map((c) => [c.hanzi, c.pinyin]))
    const card: Card = {
      id: 'sent:' + id, kind: 'sent', lesson: 0, session: '',
      sent: { id, hanzi: x.hanzi, pinyin: x.pinyin, vi: x.vi, hl: x.cum, word: null, group: 'Câu mới', cum: x.cum.map((h) => ({ hanzi: h, pinyin: py.get(h) ?? '' })) },
    }
    if (cards[card.id]) out.push(card)
    else if (!ready || cauMoiDay(a.fb!) <= day) { waiting.delete(a.sentId); waiting.set(a.sentId, card) }
  }
  return [...out, ...waiting.values()]
}

export function drillCards(drills: Drill[]): Card[] {
  return drills.map((x) => ({
    id: 'sent:' + x.id, kind: 'sent' as const, lesson: x.lesson, session: '',
    sent: { id: x.id, hanzi: x.hanzi, pinyin: x.pinyin, vi: x.vi, hl: [], word: null, group: 'Luyện lỗi' + (x.focus ? ': ' + x.focus : '') },
  }))
}
