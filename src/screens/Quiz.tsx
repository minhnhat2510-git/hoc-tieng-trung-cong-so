import { useState } from 'preact/hooks'
import type { Word } from '../types'
import { lessons, sessions, words } from '../data'
import { useStore } from '../store'
import { speak } from '../tts'
import { Header, shuffle } from '../ui'

type QKind = 'vi' | 'hz' | 'py' | 'colloc'
interface Q { kind: QKind; word: Word; prompt: string; sub?: string; options: string[]; answer: string }

const KIND_LABEL: Record<QKind, string> = { vi: 'Chọn nghĩa đúng', hz: 'Chọn chữ Hán đúng', py: 'Chọn pinyin đúng', colloc: 'Điền từ vào cụm' }

function pickDistractors(w: Word, pool: Word[], field: (x: Word) => string, n = 3): string[] {
  const right = field(w)
  const near = shuffle(pool.filter((x) => x.lesson === w.lesson && field(x) !== right))
  const far = shuffle(pool.filter((x) => x.lesson !== w.lesson && field(x) !== right))
  const out: string[] = []
  for (const x of [...near, ...far]) {
    const v = field(x)
    if (!out.includes(v) && v) out.push(v)
    if (out.length >= n) break
  }
  return out
}

function makeQuestion(w: Word, pool: Word[], kinds: QKind[]): Q | null {
  const ks = shuffle(kinds)
  for (const kind of ks) {
    if (kind === 'vi') return { kind, word: w, prompt: w.hanzi, sub: w.pinyin, answer: w.vi, options: shuffle([w.vi, ...pickDistractors(w, pool, (x) => x.vi)]) }
    if (kind === 'hz') return { kind, word: w, prompt: w.vi, answer: w.hanzi, options: shuffle([w.hanzi, ...pickDistractors(w, pool, (x) => x.hanzi)]) }
    if (kind === 'py') {
      const ds = pickDistractors(w, pool.filter((x) => x.hanzi.length === w.hanzi.length), (x) => x.pinyin)
      if (ds.length < 3) continue
      return { kind, word: w, prompt: w.hanzi, answer: w.pinyin, options: shuffle([w.pinyin, ...ds]) }
    }
    if (kind === 'colloc') {
      const cs = w.colloc.filter((c) => c.hanzi.includes(w.hanzi) && c.hanzi !== w.hanzi)
      if (!cs.length) continue
      const c = shuffle(cs)[0]
      const coreSame = pool.filter((x) => x.core && x.hanzi.length === w.hanzi.length)
      return { kind, word: w, prompt: c.hanzi.replace(w.hanzi, '＿＿'), sub: c.pinyin, answer: w.hanzi, options: shuffle([w.hanzi, ...pickDistractors(w, coreSame.length >= 4 ? coreSame : pool, (x) => x.hanzi)]) }
    }
  }
  return null
}

export function Quiz() {
  const st = useStore()
  const [scope, setScope] = useState<string>('all')
  const [onlyLearned, setOnlyLearned] = useState(false)
  const [coreOnly, setCoreOnly] = useState(true)
  const [len, setLen] = useState(10)
  const [qs, setQs] = useState<Q[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [wrong, setWrong] = useState<Q[]>([])

  const poolFor = () => words.filter((w) => {
    if (coreOnly && !w.core) return false
    if (scope !== 'all') {
      if (scope.startsWith('L')) { if (w.lesson !== Number(scope.slice(1))) return false }
      else if (!w.sessions.includes(scope)) return false
    }
    if (onlyLearned && !st.cards['rec:' + w.key]) return false
    return true
  })

  function start() {
    const pool = poolFor()
    const distractPool = words
    const kinds: QKind[] = ['vi', 'hz', 'py', 'colloc']
    const picks = shuffle(pool).slice(0, len)
    const list = picks.map((w) => makeQuestion(w, distractPool, w.core ? kinds : ['vi', 'hz', 'py'])).filter(Boolean) as Q[]
    setQs(list); setIdx(0); setPicked(null); setWrong([])
  }

  if (!qs) {
    const n = poolFor().length
    return (
      <div class="screen">
        <Header title="Luyện tập trắc nghiệm" />
        <div class="pad form">
          <label>Phạm vi
            <select value={scope} onChange={(e) => setScope((e.target as HTMLSelectElement).value)}>
              <option value="all">Tất cả các bài</option>
              {lessons.map((l) => (
                <>
                  <option value={'L' + l}>Bài {l} (cả bài)</option>
                  {sessions.filter((s) => s.lesson === l).map((s) => <option value={s.id}>   Bài {l} · buổi {s.session}</option>)}
                </>
              ))}
            </select>
          </label>
          <label class="check"><input type="checkbox" checked={coreOnly} onChange={(e) => setCoreOnly((e.target as HTMLInputElement).checked)} /> Chỉ từ chính (bỏ từ mở rộng)</label>
          <label class="check"><input type="checkbox" checked={onlyLearned} onChange={(e) => setOnlyLearned((e.target as HTMLInputElement).checked)} /> Chỉ từ đã học trong "Ôn hôm nay"</label>
          <label>Số câu
            <select value={len} onChange={(e) => setLen(Number((e.target as HTMLSelectElement).value))}>
              {[10, 20, 30].map((x) => <option value={x}>{x}</option>)}
            </select>
          </label>
          <p class="muted small">Có {n} từ trong phạm vi này. Kiểu câu hỏi trộn ngẫu nhiên: chọn nghĩa, chọn chữ Hán, chọn pinyin, điền từ vào cụm.</p>
          <button class="btn primary wide big" disabled={n < 1} onClick={start}>Bắt đầu</button>
        </div>
      </div>
    )
  }

  if (idx >= qs.length) {
    const score = qs.length - wrong.length
    return (
      <div class="screen">
        <Header title="Kết quả" onBack={() => setQs(null)} />
        <div class="pad">
          <div class="done-box">
            <div class="big-emoji">{score === qs.length ? '🏆' : score >= qs.length * 0.7 ? '👍' : '💪'}</div>
            <h2>{score}/{qs.length} câu đúng</h2>
          </div>
          {wrong.length > 0 && <h3>Câu sai, xem lại</h3>}
          <ul class="word-list">
            {wrong.map((q) => (
              <li onClick={() => speak(q.word.hanzi)}>
                <span class="hz">{q.word.hanzi}</span>
                <span class="wl-mid"><span class="py-inline">{q.word.pinyin}</span><span class="vi-sm">{q.word.vi}</span></span>
                <button class="icon">🔊</button>
              </li>
            ))}
          </ul>
          <div class="row-btns">
            <button class="btn primary" onClick={start}>Làm lượt mới</button>
            <button class="btn" onClick={() => setQs(null)}>Đổi phạm vi</button>
          </div>
        </div>
      </div>
    )
  }

  const q = qs[idx]
  const isHzOption = q.kind === 'hz' || q.kind === 'colloc'
  function choose(o: string) {
    if (picked) return
    setPicked(o)
    if (o !== q.answer) setWrong((w) => [...w, q])
    speak(q.word.hanzi)
  }
  return (
    <div class="screen">
      <Header title={`Câu ${idx + 1}/${qs.length}`} onBack={() => setQs(null)} right={<span class="count ok">{idx - wrong.length + (picked && picked !== q.answer ? 1 : 0)}✓</span>} />
      <div class="pad">
        <div class="progress"><div style={{ width: `${(100 * idx) / qs.length}%` }} /></div>
        <div class="q-kind">{KIND_LABEL[q.kind]}</div>
        <div class={'q-prompt' + (q.kind === 'hz' ? ' vi-big' : ' hz-big')}>{q.prompt}</div>
        {q.sub && (q.kind === 'colloc' || picked) && <div class="py-inline center">{q.sub}</div>}
        <div class="options">
          {q.options.map((o) => {
            const cls = picked ? (o === q.answer ? ' right' : o === picked ? ' wrong' : ' dim') : ''
            return <button class={'opt' + (isHzOption ? ' hz' : '') + cls} onClick={() => choose(o)}>{o}</button>
          })}
        </div>
        {picked && (
          <div class="q-feedback">
            <div><b class="hz">{q.word.hanzi}</b> <span class="py-inline">{q.word.pinyin}</span> · {q.word.vi}</div>
            <button class="btn primary wide" onClick={() => { setIdx(idx + 1); setPicked(null) }}>{idx + 1 < qs.length ? 'Câu tiếp →' : 'Xem kết quả'}</button>
          </div>
        )}
      </div>
    </div>
  )
}
