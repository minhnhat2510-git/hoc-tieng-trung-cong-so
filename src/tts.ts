import { getState } from './store'

let voices: SpeechSynthesisVoice[] = []
function refresh() {
  voices = speechSynthesis.getVoices().filter((v) => /^zh[-_](CN|Hans)/i.test(v.lang) || v.lang === 'zh')
}
if ('speechSynthesis' in window) {
  refresh()
  speechSynthesis.addEventListener?.('voiceschanged', refresh)
}

export function zhVoices() {
  refresh()
  return voices
}

export type VoiceSlot = 1 | 2

function findVoice(uri: string) {
  return uri ? voices.find((x) => x.voiceURI === uri) : undefined
}

function pickVoice(slot: VoiceSlot = 1): SpeechSynthesisVoice | undefined {
  const st = getState().settings
  if (slot === 2) { const v2 = findVoice(st.voiceURI2); if (v2) return v2 }
  const v = findVoice(st.voiceURI)
  if (v) return v
  // Không chọn giọng cụ thể: chỉ đặt lang = zh-CN để hệ điều hành dùng giọng mặc định của máy.
  // Trên iPhone đó là giọng có dấu ✓ trong Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Trung,
  // kể cả giọng Nâng cao mà iOS không đưa vào danh sách cho web.
  return voices.find((v) => /enhanced|premium|高品质/i.test(v.name))
}

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

function utter(text: string, slow: boolean, slot: VoiceSlot) {
  const st = getState().settings
  const u = new SpeechSynthesisUtterance(text.replace(/[…]+/g, '，'))
  u.lang = 'zh-CN'
  const v = pickVoice(slot)
  if (v) u.voice = v
  // Chưa chọn giọng 2 (hoặc giọng 2 trùng giọng 1): đổi cao độ để vẫn phân biệt được hai vai
  if (slot === 2 && (!findVoice(st.voiceURI2) || st.voiceURI2 === st.voiceURI)) u.pitch = 0.8
  u.rate = slow ? Math.max(0.4, st.rate * 0.6) : st.rate
  return u
}

// ---- File âm thanh tạo sẵn (scripts/make_audio.py) ----
import audioIndex from './data/audio-index.json'
const audioSet = new Set<string>(audioIndex as string[])
const audioBase = import.meta.env.BASE_URL + 'audio/'

/** Phải khớp với norm() và fnv() trong scripts/make_audio.py */
const norm = (t: string) => t.replace(/[…]+/g, '，').replace(/\s+/g, ' ').trim()
function fnv(s: string) {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0 }
  return h.toString(16).padStart(8, '0')
}
function audioUrl(text: string, slot: VoiceSlot): string | null {
  if (!getState().settings.useAudio) return null
  const t = norm(text)
  for (const sl of slot === 2 ? [2, 1] : [1, 2]) {
    const k = fnv(`${sl}|${t}`)
    if (audioSet.has(k)) return audioBase + k + '.mp3'
  }
  return null
}
export const hasAudio = (text: string, slot: VoiceSlot = 1) => audioUrl(text, slot) !== null

// Dùng chung một thẻ <audio>: iOS cho phát tiếp không cần chạm sau khi đã phát một lần bằng thao tác của người dùng
let player: HTMLAudioElement | null = null
let seqId = 0
function getPlayer() {
  if (!player) { player = new Audio(); player.preload = 'auto' }
  return player
}
function stopAll() {
  seqId++
  if (player) { player.onended = null; player.onerror = null; player.pause() }
  if (ttsSupported) speechSynthesis.cancel()
}

function playOne(text: string, slow: boolean, slot: VoiceSlot, done?: () => void) {
  const url = audioUrl(text, slot)
  const rate = getState().settings.rate
  if (url) {
    const p = getPlayer()
    p.onended = () => done?.()
    p.onerror = () => { if (ttsSupported) { const u = utter(text, slow, slot); u.onend = () => done?.(); speechSynthesis.speak(u) } else done?.() }
    p.src = url
    // Tốc độ 0.85 trong Cài đặt = tốc độ gốc của file
    const r = Math.min(2, Math.max(0.5, rate / 0.85))
    p.playbackRate = slow ? Math.max(0.5, r * 0.65) : r
    ;(p as any).preservesPitch = true
    p.play().catch(() => p.onerror?.(new Event('error')))
    return
  }
  if (!ttsSupported) { done?.(); return }
  const u = utter(text, slow, slot)
  u.onend = () => done?.()
  speechSynthesis.speak(u)
}

export function speak(text: string, slow = false, slot: VoiceSlot = 1) {
  stopAll()
  playOne(text, slow, slot)
}

/** Đọc lần lượt nhiều câu, mỗi câu một giọng. */
export function speakSeq(items: { text: string; slot: VoiceSlot }[]) {
  stopAll()
  const id = seqId
  const next = (i: number) => {
    if (id !== seqId || i >= items.length) return
    playOne(items[i].text, false, items[i].slot, () => setTimeout(() => next(i + 1), 250))
  }
  next(0)
}

/** Vai trong hội thoại: vai xuất hiện thứ 2, 4… dùng giọng 2. Lời dẫn dùng giọng 1. */
export const roleOf = (who: string) => who.split(' · ')[0].trim()
export function slotFor(lines: { who: string }[], who: string): VoiceSlot {
  if (!who) return 1
  const roles = [...new Set(lines.map((l) => roleOf(l.who)).filter(Boolean))]
  return roles.indexOf(roleOf(who)) % 2 === 1 ? 2 : 1
}
