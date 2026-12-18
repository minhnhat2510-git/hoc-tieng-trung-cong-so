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

function pickVoice(): SpeechSynthesisVoice | undefined {
  const want = getState().settings.voiceURI
  if (want) { const v = voices.find((x) => x.voiceURI === want); if (v) return v }
  return voices.find((v) => /enhanced|premium|高品质/i.test(v.name)) ?? voices.find((v) => /Tingting|Ting-Ting|Lili|Yu-shu|Meijia/i.test(v.name)) ?? voices[0]
}

export const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

export function speak(text: string, slow = false) {
  if (!ttsSupported) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text.replace(/[…]+/g, '，'))
  u.lang = 'zh-CN'
  const v = pickVoice()
  if (v) u.voice = v
  const rate = getState().settings.rate
  u.rate = slow ? Math.max(0.4, rate * 0.6) : rate
  speechSynthesis.speak(u)
}
