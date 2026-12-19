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

export function speak(text: string, slow = false, slot: VoiceSlot = 1) {
  if (!ttsSupported) return
  speechSynthesis.cancel()
  speechSynthesis.speak(utter(text, slow, slot))
}

/** Đọc lần lượt nhiều câu, mỗi câu một giọng. */
export function speakSeq(items: { text: string; slot: VoiceSlot }[]) {
  if (!ttsSupported) return
  speechSynthesis.cancel()
  for (const it of items) speechSynthesis.speak(utter(it.text, false, it.slot))
}

/** Vai trong hội thoại: vai xuất hiện thứ 2, 4… dùng giọng 2. Lời dẫn dùng giọng 1. */
export const roleOf = (who: string) => who.split(' · ')[0].trim()
export function slotFor(lines: { who: string }[], who: string): VoiceSlot {
  if (!who) return 1
  const roles = [...new Set(lines.map((l) => roleOf(l.who)).filter(Boolean))]
  return roles.indexOf(roleOf(who)) % 2 === 1 ? 2 : 1
}
