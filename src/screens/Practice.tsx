import { useEffect, useMemo, useState } from 'preact/hooks'
import type { Card, Dialogue } from '../types'
import { lessonName, lessons, sessions, sessionLabel, translatable } from '../data'
import { type ClozeItem, type OrderItem, clozeItems, inScope, orderItems } from '../exercises'
import { useStore } from '../store'
import { roleOf, slotFor, speak } from '../tts'
import { Header, Hl, Md, Py, TableView, shuffle } from '../ui'
import { Quiz } from './Quiz'
import { ErrorBook } from './ErrorBook'

type Mode = 'quiz' | 'cloze' | 'order' | 'trans' | 'errors' | 'dialog' | 'notes'
const MODES: [Mode, string, string, string][] = [
  ['quiz', '🎯', 'Trắc nghiệm từ vựng', 'Chọn nghĩa, chữ Hán, pinyin, điền từ vào cụm'],
  ['cloze', '✏️', 'Điền từ vào câu', 'Chọn từ đúng cho chỗ trống trong câu mẫu'],
  ['order', '🧩', 'Sắp xếp câu', 'Xếp các mảnh thành câu đúng'],
  ['trans', '🗣️', 'Dịch câu Việt → Trung', 'Gõ hoặc nói câu, rồi so với đáp án'],
  ['errors', '📒', 'Sổ lỗi', 'Câu dịch sai, nhận xét của Claude, luyện lỗi hay gặp'],
  ['dialog', '🎭', 'Bài khóa theo vai', 'Bạn đóng một vai, máy đọc vai còn lại'],
  ['notes', '📌', 'Điểm cô nhấn mạnh', 'Đọc lại các lưu ý của tất cả các bài'],
]

export function Practice({ cram }: { cram: (cards: Card[], title: string) => void }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const back = () => setMode(null)
  if (mode === 'quiz') return <Quiz onExit={back} />
  if (mode === 'cloze') return <Cloze onExit={back} />
  if (mode === 'order') return <Order onExit={back} />
  if (mode === 'trans') return <TransSetup onExit={back} cram={cram} />
  if (mode === 'errors') return <ErrorBook onExit={back} cram={cram} />
  if (mode === 'dialog') return <DialogPick onExit={back} />
  if (mode === 'notes') return <AllNotes onExit={back} />
  return (
    <div class="screen">
      <Header title="Luyện tập" />
      <div class="pad">
        {MODES.map(([k, icon, title, desc]) => (
          <button class="mode-row" onClick={() => setMode(k)}>
            <span class="mode-icon">{icon}</span>
            <span><b>{title}</b><span class="muted small">{desc}</span></span>
            <span class="chev">›</span>
          </button>
        ))}
      </div>
    </div>
  )
}

export function ScopeSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <label>Phạm vi
      <select value={value} onChange={(e) => onChange((e.target as HTMLSelectElement).value)}>
        <option value="all">Tất cả các bài</option>
        {lessons.map((l) => (
          <>
            <option value={'L' + l}>{lessonName(l)} (cả bài)</option>
            {sessions.filter((s) => s.lesson === l).map((s) => <option value={s.id}>   {sessionLabel(s)}</option>)}
          </>
        ))}
      </select>
    </label>
  )
}

function Setup({ title, onExit, count, children, onStart, len, setLen }: {
  title: string; onExit: () => void; count: number; children?: preact.ComponentChildren; onStart: () => void; len: number; setLen: (n: number) => void
}) {
  return (
    <div class="screen">
      <Header title={title} onBack={onExit} />
      <div class="pad form">
        {children}
        <label>Số câu
          <select value={len} onChange={(e) => setLen(Number((e.target as HTMLSelectElement).value))}>
            {[10, 20, 30].map((x) => <option value={x}>{x}</option>)}
          </select>
        </label>
        <p class="muted small">Có {count} câu trong phạm vi này.</p>
        <button class="btn primary wide big" disabled={count < 1} onClick={onStart}>Bắt đầu</button>
      </div>
    </div>
  )
}

function Result({ title, total, wrong, onAgain, onExit }: { title: string; total: number; wrong: { hanzi: string; pinyin: string; vi: string }[]; onAgain: () => void; onExit: () => void }) {
  const score = total - wrong.length
  return (
    <div class="screen">
      <Header title={title} onBack={onExit} />
      <div class="pad">
        <div class="done-box">
          <div class="big-emoji">{score === total ? '🏆' : score >= total * 0.7 ? '👍' : '💪'}</div>
          <h2>{score}/{total} câu đúng</h2>
        </div>
        {wrong.length > 0 && <h3>Câu sai, xem lại</h3>}
        {wrong.map((x) => (
          <div class="sent">
            <div class="sent-hz" onClick={() => speak(x.hanzi)}>{x.hanzi}</div>
            <div class="py-inline">{x.pinyin}</div>
            {x.vi && <div class="vi-sm">{x.vi}</div>}
          </div>
        ))}
        <div class="row-btns">
          <button class="btn primary" onClick={onAgain}>Làm lượt mới</button>
          <button class="btn" onClick={onExit}>Xong</button>
        </div>
      </div>
    </div>
  )
}

/* ---------------- Điền từ ---------------- */
function Cloze({ onExit }: { onExit: () => void }) {
  const [scope, setScope] = useState('all')
  const [len, setLen] = useState(10)
  const [items, setItems] = useState<ClozeItem[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [wrong, setWrong] = useState<ClozeItem[]>([])
  const all = useMemo(() => clozeItems(scope), [scope])
  const start = () => { setItems(shuffle(clozeItems(scope)).slice(0, len)); setIdx(0); setPicked(null); setWrong([]) }

  if (!items) return <Setup title="Điền từ vào câu" onExit={onExit} count={all.length} onStart={start} len={len} setLen={setLen}><ScopeSelect value={scope} onChange={setScope} /></Setup>
  if (idx >= items.length) return <Result title="Kết quả điền từ" total={items.length} wrong={wrong.map((w) => w.sent)} onAgain={start} onExit={() => setItems(null)} />

  const it = items[idx]
  const parts = it.sent.hanzi.split(it.word.hanzi)
  const choose = (o: string) => { if (picked) return; setPicked(o); if (o !== it.word.hanzi) setWrong((w) => [...w, it]); speak(it.sent.hanzi) }
  return (
    <div class="screen">
      <Header title={`Câu ${idx + 1}/${items.length}`} onBack={() => setItems(null)} />
      <div class="pad">
        <div class="progress"><div style={{ width: `${(100 * idx) / items.length}%` }} /></div>
        <div class="q-kind">Chọn từ điền vào chỗ trống</div>
        <div class="cloze-sent">
          {parts.map((p, i) => (<>{p}{i < parts.length - 1 && <span class={'blank' + (picked ? (picked === it.word.hanzi ? ' ok' : ' bad') : '')}>{picked ? it.word.hanzi : '＿＿'}</span>}</>))}
        </div>
        {it.sent.vi && <div class="vi-sm center">{it.sent.vi}</div>}
        {picked && <div class="py-inline center">{it.sent.pinyin}</div>}
        <div class="options grid2">
          {it.options.map((o) => {
            const cls = picked ? (o === it.word.hanzi ? ' right' : o === picked ? ' wrong' : ' dim') : ''
            return <button class={'opt hz' + cls} onClick={() => choose(o)}>{o}</button>
          })}
        </div>
        {picked && (
          <div class="q-feedback">
            <div><b class="hz">{it.word.hanzi}</b> <span class="py-inline">{it.word.pinyin}</span> · {it.word.vi}</div>
            <button class="btn primary wide" onClick={() => { setIdx(idx + 1); setPicked(null) }}>{idx + 1 < items.length ? 'Câu tiếp →' : 'Xem kết quả'}</button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------------- Sắp xếp câu ---------------- */
function Order({ onExit }: { onExit: () => void }) {
  const [scope, setScope] = useState('all')
  const [len, setLen] = useState(10)
  const [items, setItems] = useState<OrderItem[] | null>(null)
  const [idx, setIdx] = useState(0)
  const [bank, setBank] = useState<{ t: string; k: number }[]>([])
  const [placed, setPlaced] = useState<{ t: string; k: number }[]>([])
  const [checked, setChecked] = useState<null | boolean>(null)
  const [wrong, setWrong] = useState<OrderItem[]>([])
  const all = useMemo(() => orderItems(scope), [scope])

  const load = (list: OrderItem[], i: number) => {
    const tiles = list[i]?.tiles ?? []
    let sh = shuffle(tiles.map((t, k) => ({ t, k })))
    if (tiles.length > 1 && sh.every((x, k) => x.k === k)) sh = [...sh.slice(1), sh[0]]
    setBank(sh); setPlaced([]); setChecked(null)
  }
  const start = () => { const list = shuffle(orderItems(scope)).slice(0, len); setItems(list); setIdx(0); setWrong([]); load(list, 0) }

  if (!items) return <Setup title="Sắp xếp câu" onExit={onExit} count={all.length} onStart={start} len={len} setLen={setLen}><ScopeSelect value={scope} onChange={setScope} /></Setup>
  if (idx >= items.length) return <Result title="Kết quả sắp xếp" total={items.length} wrong={wrong.map((w) => w.sent)} onAgain={start} onExit={() => setItems(null)} />

  const it = items[idx]
  const check = () => {
    const ok = placed.map((p) => p.t).join('') === it.tiles.join('')
    setChecked(ok)
    if (!ok) setWrong((w) => [...w, it])
    speak(it.sent.hanzi)
  }
  const next = () => { const i = idx + 1; setIdx(i); if (i < items.length) load(items, i) }

  return (
    <div class="screen">
      <Header title={`Câu ${idx + 1}/${items.length}`} onBack={() => setItems(null)} />
      <div class="pad">
        <div class="progress"><div style={{ width: `${(100 * idx) / items.length}%` }} /></div>
        <div class="q-kind">Xếp các mảnh thành câu</div>
        {it.sent.vi ? <div class="vi center order-vi">{it.sent.vi}</div> : <details class="center order-vi"><summary>Câu này chưa có bản dịch · xem pinyin gợi ý</summary><span class="py-inline">{it.sent.pinyin}</span></details>}
        <div class={'order-line' + (checked === null ? '' : checked ? ' ok' : ' bad')}>
          {placed.length === 0 && <span class="muted small">Chạm vào các mảnh bên dưới theo thứ tự</span>}
          {placed.map((p) => (
            <button class="tile placed" disabled={checked !== null} onClick={() => { setPlaced(placed.filter((x) => x !== p)); setBank([...bank, p]) }}>{p.t}</button>
          ))}
        </div>
        <div class="tile-bank">
          {bank.map((b) => (
            <button class="tile" onClick={() => { setBank(bank.filter((x) => x !== b)); setPlaced([...placed, b]) }}>{b.t}</button>
          ))}
        </div>
        {checked === null ? (
          <div class="row-btns">
            <button class="btn" onClick={() => load(items, idx)}>Làm lại</button>
            <button class="btn primary" disabled={bank.length > 0} onClick={check}>Kiểm tra</button>
          </div>
        ) : (
          <div class="q-feedback">
            <div class={checked ? 'ok-text' : 'bad-text'}>{checked ? '✓ Chính xác!' : '✗ Chưa đúng. Câu đúng:'}</div>
            <div class="sent-hz center" onClick={() => speak(it.sent.hanzi)}><Hl text={it.sent.hanzi} hl={it.sent.hl} /></div>
            <div class="py-inline center">{it.sent.pinyin}</div>
            {!checked && <div class="muted small">Nếu thứ tự của bạn cũng đúng ngữ pháp, cứ bấm tiếp. App chỉ so với câu gốc.</div>}
            <button class="btn primary wide" onClick={next}>{idx + 1 < items.length ? 'Câu tiếp →' : 'Xem kết quả'}</button>
          </div>
        )}
      </div>
    </div>
  )
}

/* ---------------- Dịch câu ---------------- */
function TransSetup({ onExit, cram }: { onExit: () => void; cram: (cards: Card[], title: string) => void }) {
  const [scope, setScope] = useState('all')
  const [len, setLen] = useState(10)
  const st = useStore()
  const list = translatable.filter((t) => inScope(scope, t.lesson, t.session))
  return (
    <Setup title="Dịch câu Việt → Trung" onExit={onExit} count={list.length} len={len} setLen={setLen}
      onStart={() => cram(shuffle(list).slice(0, len).map((t) => ({ id: 'sent:' + t.sent.id, kind: 'sent', ...t })), 'Dịch câu')}>
      <ScopeSelect value={scope} onChange={setScope} />
      <p class="muted small">Đây là chế độ luyện tự do. {st.settings.sentCards ? `Thẻ dịch câu cũng có trong "Ôn hôm nay" (${st.settings.sentPerDay} câu mới/ngày, mở khi đã học nửa số từ của bài).` : 'Thẻ dịch câu trong "Ôn hôm nay" đang tắt (xem Cài đặt).'}</p>
    </Setup>
  )
}

/* ---------------- Bài khóa theo vai ---------------- */

function DialogPick({ onExit }: { onExit: () => void }) {
  const [pick, setPick] = useState<{ d: Dialogue; label: string } | null>(null)
  if (pick) return <RolePlay d={pick.d} label={pick.label} onExit={() => setPick(null)} />
  return (
    <div class="screen">
      <Header title="Bài khóa theo vai" onBack={onExit} />
      <div class="pad">
        {sessions.filter((s) => s.dialogues.length).map((s) => (
          <section>
            <h3>{sessionLabel(s)}</h3>
            {s.dialogues.map((d) => (
              <button class="sess-row" onClick={() => setPick({ d, label: sessionLabel(s) })}>
                <div><b>{d.title}</b><div class="sess-topic">{d.lines.length} câu · vai: {[...new Set(d.lines.map((l) => l.who).filter(Boolean))].map((w) => w.split(' · ').pop()).filter((v, i, a) => a.indexOf(v) === i).join(', ')}</div></div>
                <span class="chev">›</span>
              </button>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}

function RolePlay({ d, label, onExit }: { d: Dialogue; label: string; onExit: () => void }) {
  const roles = [...new Set(d.lines.map((l) => roleOf(l.who)).filter(Boolean))]
  const nameOf = (r: string) => d.lines.find((l) => roleOf(l.who) === r)?.who ?? r
  const [role, setRole] = useState<string | null>(null)
  const [step, setStep] = useState(0)
  const [revealed, setRevealed] = useState<Record<number, 'py' | 'full'>>({})
  const [autoPlay, setAutoPlay] = useState(true)
  useEffect(() => { document.querySelector('.roleplay .bubble:last-child')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, [step, revealed])

  if (!role) {
    return (
      <div class="screen">
        <Header title="Chọn vai" onBack={onExit} />
        <div class="pad">
          <p class="muted small">{label} · {d.title}</p>
          <p>Bạn đóng vai nào? Câu của bạn sẽ bị ẩn, bạn tự nói rồi xem đáp án. Máy đọc câu của vai còn lại.</p>
          {roles.map((r) => <button class="btn wide big role-btn" onClick={() => { setRole(r); setStep(0); setRevealed({}); go(0, r) }}>{nameOf(r)}</button>)}
          <label class="check form"><input type="checkbox" checked={autoPlay} onChange={(e) => setAutoPlay((e.target as HTMLInputElement).checked)} /> Tự đọc câu của vai kia</label>
        </div>
      </div>
    )
  }

  function go(i: number, r = role!) {
    setStep(i)
    const l = d.lines[i]
    if (l && autoPlay && roleOf(l.who) !== r) speak(l.hanzi, false, slotFor(d.lines, l.who))
  }

  const visible = d.lines.slice(0, step + 1)
  const cur = d.lines[step]
  const mine = cur && roleOf(cur.who) === role
  const curRevealed = revealed[step] === 'full'
  const finished = step >= d.lines.length - 1 && (!mine || curRevealed)

  return (
    <div class="screen">
      <Header title={nameOf(role)} onBack={() => setRole(null)} right={<span class="count">{step + 1}/{d.lines.length}</span>} />
      <div class="pad roleplay">
        {visible.map((l, i) => {
          const isMine = roleOf(l.who) === role
          const rv = revealed[i]
          const hidden = isMine && rv !== 'full'
          return (
            <div class={'bubble' + (isMine ? ' me' : '') + (l.who ? '' : ' narr')}>
              {l.who && <div class="who">{l.who}{isMine && ' (bạn)'}</div>}
              {hidden ? (
                <>
                  {l.vi && <div class="vi-sm">💬 {l.vi}</div>}
                  <div class="hidden-line">{rv === 'py' ? <span class="py-inline">{l.pinyin}</span> : '● ● ● ● ●'}</div>
                </>
              ) : (
                <>
                  <div class="sent-hz" onClick={() => speak(l.hanzi, false, slotFor(d.lines, l.who))}><Hl text={l.hanzi} hl={l.hl} /></div>
                  <Py text={l.pinyin} />
                  {l.vi && !isMine && <details class="vi-sm"><summary>nghĩa</summary>{l.vi}</details>}
                </>
              )}
            </div>
          )
        })}
      </div>
      <div class="answer-bar above-tabs">
        {mine && !curRevealed ? (
          <>
            {revealed[step] !== 'py' && <button class="btn" onClick={() => setRevealed({ ...revealed, [step]: 'py' })}>Gợi ý pinyin</button>}
            <button class="btn primary" style={{ flex: 1 }} onClick={() => { setRevealed({ ...revealed, [step]: 'full' }); speak(cur.hanzi, false, slotFor(d.lines, cur.who)) }}>Hiện câu của tôi</button>
          </>
        ) : finished ? (
          <>
            <button class="btn" onClick={() => setRole(null)}>Đổi vai</button>
            <button class="btn primary" style={{ flex: 1 }} onClick={onExit}>Xong</button>
          </>
        ) : (
          <>
            {!mine && <button class="btn" onClick={() => speak(cur.hanzi, false, slotFor(d.lines, cur.who))}>🔊</button>}
            <button class="btn primary" style={{ flex: 1 }} onClick={() => go(step + 1)}>Tiếp →</button>
          </>
        )}
      </div>
    </div>
  )
}

/* ---------------- Điểm cô nhấn mạnh ---------------- */
function AllNotes({ onExit }: { onExit: () => void }) {
  const [scope, setScope] = useState('all')
  const [q, setQ] = useState('')
  const list = sessions.filter((s) => inScope(scope, s.lesson, s.id))
  const match = (t: string) => !q || t.toLowerCase().includes(q.toLowerCase())
  return (
    <div class="screen">
      <Header title="Điểm cô nhấn mạnh" onBack={onExit} />
      <div class="pad form">
        <ScopeSelect value={scope} onChange={setScope} />
        <input class="search" type="search" placeholder="Tìm (vd: 收到, CC, 把)…" value={q} onInput={(e) => setQ((e.target as HTMLInputElement).value)} />
        {list.map((s) => {
          const notes = s.notes.filter((n) => typeof n === 'string' ? match(n) : match(JSON.stringify(n.table)))
          const comps = s.comparisons.filter((c) => match(c.title + JSON.stringify(c.rows)))
          if (!notes.length && !comps.length) return null
          return (
            <section>
              <h3>{sessionLabel(s)}</h3>
              <ol class="notes">
                {notes.map((n) => (typeof n === 'string'
                  ? <li>{n.split('\n').map((p) => <p><Md text={p} /></p>)}</li>
                  : <li class="no-num"><TableView t={n.table} /></li>))}
              </ol>
              {comps.map((c) => <div><b class="small">{c.title}</b><TableView t={c} /></div>)}
            </section>
          )
        })}
      </div>
    </div>
  )
}

