import { useEffect, useLayoutEffect, useState } from 'preact/hooks'
import type { Card, Word } from '../types'
import { examplesFor, sessionById, sessionLabel, wordByKey } from '../data'
import { fromFeedback, type Grade, previewLabel, schedule } from '../srs'
import { setState, today, useStore } from '../store'
import { clearReview, type SavedReview, saveReview } from '../session'
import { speak } from '../tts'
import { FlagButton, Header, Hl, Speak } from '../ui'
import { type Attempt, askClaude, mineFor, recordAttempt, suggestGrade } from '../attempts'
import { AttemptView } from './AttemptView'

interface Props {
  cards: Card[]
  /** true: ghi vào lịch SRS. false: học tự do. */
  srs: boolean
  title: string
  /** Buổi ôn đang dở được mở lại */
  resume?: SavedReview
  onDone: () => void
}

export function Review({ cards, srs, title, resume, onDone }: Props) {
  const st = useStore()
  const [queue, setQueue] = useState<Card[]>(cards)
  const [shown, setShown] = useState(resume?.shown ?? false)
  const [hint, setHint] = useState(resume?.hint ?? false)
  const [done, setDone] = useState(resume?.done ?? 0)
  const [again, setAgain] = useState(resume?.again ?? 0)
  const [input, setInput] = useState(resume?.input ?? '')
  const [attemptId, setAttemptId] = useState<string | null>(resume?.attemptId ?? null)
  const [copyNote, setCopyNote] = useState('')
  const card = queue[0]

  useLayoutEffect(() => {
    if (queue.length) saveReview({ title, srs, queue, shown, hint, done, again, input, attemptId })
    else clearReview()
  }, [queue, shown, hint, done, again, input, attemptId])

  useEffect(() => {
    if (card && st.settings.autoSpeak && card.kind === 'rec') speak(card.word.hanzi)
  }, [card?.id])

  useEffect(() => {
    if (!card) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('textarea, input')) return
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!shown) reveal() }
      if (shown && '1234'.includes(e.key)) answer(Number(e.key) as Grade)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!card) {
    return (
      <div class="screen">
        <Header title={title} onBack={onDone} />
        <div class="done-box">
          <div class="big-emoji">🎉</div>
          <h2>Xong rồi!</h2>
          <p>Đã ôn {done} thẻ{again ? `, bấm "Quên" ${again} lần` : ''}.</p>
          <button class="btn primary" onClick={onDone}>Về trang chính</button>
        </div>
      </div>
    )
  }

  const prev = st.cards[card.id]

  const attempt: Attempt | undefined = attemptId ? st.attempts.find((x) => x.id === attemptId) : undefined
  const suggested = attempt ? suggestGrade(attempt.fb?.verdict ?? attempt.auto) : null

  function reveal() {
    setShown(true)
    if (card.kind === 'sent') {
      const mine = mineFor(st.attempts, card.sent.id)
      if (input.trim()) {
        const att = recordAttempt(card.sent, input)
        setAttemptId(att.id)
        // Chép sẵn yêu cầu gửi Claude ngay trong lúc bấm (iPhone chỉ cho chép khi người dùng bấm)
        if (st.settings.autoCopy) askClaude(att).then(setCopyNote)
      }
      speak(mine?.hanzi ?? card.sent.hanzi)
    }
  }

  function answer(g: Grade) {
    if (srs) {
      setState((s) => {
        const day = today()
        const old = s.cards[card.id]
        const log = (s.log[day] ??= { new: 0, rev: 0 })
        if (!old) { if (fromFeedback(card)) log.newCum = (log.newCum ?? 0) + 1; else if (card.kind === 'sent') log.newSent = (log.newSent ?? 0) + 1; else log.new++ }
        else if (old.last < day || old.reps > 0) log.rev++
        s.cards[card.id] = schedule(old, g, day)
      })
    }
    const rest = queue.slice(1)
    if (g === 1) {
      setAgain((n) => n + 1)
      rest.splice(Math.min(rest.length, 3), 0, card)
    } else setDone((n) => n + 1)
    setQueue(rest)
    setShown(false)
    setHint(false)
    setInput('')
    setAttemptId(null)
    setCopyNote('')
  }

  const sessId = card.kind === 'sent' ? card.session : card.word.sessions[0]
  const sess = sessionById.get(sessId)
  const tag = card.kind === 'rec' ? 'Chữ Hán → nghĩa' : card.kind === 'prod' ? 'Tiếng Việt → chữ Hán' : card.kind === 'sent' && card.sent.group === 'Cụm cần nhớ' ? 'Cụm cần nhớ · Việt → Trung' : card.kind === 'sent' && card.sent.group === 'Câu mới' ? 'Câu mới luyện cụm · Việt → Trung' : 'Dịch câu Việt → Trung'

  return (
    <div class="screen review">
      <Header title={title} onBack={onDone} right={<span class="count">{queue.length}</span>} />
      <div class="card" onClick={() => !shown && card.kind !== 'sent' && reveal()}>
        <div class="card-tag">
          {tag}
          {sess && <> · {sessionLabel(sess)}</>}
          {card.kind !== 'sent' && !card.word.core && <> · mở rộng</>}
          {card.kind === 'sent' && card.sent.group.startsWith('Luyện lỗi') && <> · {card.sent.group}</>}
          {srs && !prev && <span class="new-badge">mới</span>}
        </div>

        {card.kind === 'sent' ? (
          <SentenceCard card={card} shown={shown} hint={hint} onHint={() => setHint(true)} input={input} setInput={setInput} attempt={attempt} copyNote={copyNote} />
        ) : (
          <WordCard word={card.word} kind={card.kind} shown={shown} />
        )}

        {!shown && card.kind !== 'sent' && <div class="tap-hint">Chạm để xem đáp án</div>}
      </div>

      <div class="answer-bar">
        {!shown ? (
          <button class="btn primary wide" onClick={reveal}>{card.kind === 'sent' && input.trim() ? 'Kiểm tra' : 'Hiện đáp án'}</button>
        ) : srs ? (
          ([1, 2, 3, 4] as Grade[]).map((g) => (
            <button class={'grade g' + g + (suggested === g ? ' suggest' : '')} onClick={() => answer(g)}>
              <span>{['Quên', 'Khó', 'Được', 'Dễ'][g - 1]}</span>
              <small>{previewLabel(prev, g)}</small>
            </button>
          ))
        ) : (
          <>
            <button class="grade g1" onClick={() => answer(1)}><span>Chưa nhớ</span><small>xem lại</small></button>
            <button class="grade g3" onClick={() => answer(3)}><span>Nhớ rồi</span><small>tiếp</small></button>
          </>
        )}
      </div>
    </div>
  )
}

function WordCard({ word: w, kind, shown }: { word: Word; kind: 'rec' | 'prod'; shown: boolean }) {
  const exs = shown ? examplesFor(w.hanzi, 2) : []
  return (
    <>
      {kind === 'rec' ? (
        <div class="front">
          <div class="hz-big">{w.hanzi}</div>
          <Speak text={w.hanzi} />
        </div>
      ) : (
        <div class="front"><div class="vi-big">{w.vi}</div></div>
      )}
      {shown && (
        <div class="answer">
          <hr />
          {kind === 'prod' && (<><div class="hz-big">{w.hanzi}</div><Speak text={w.hanzi} /></>)}
          <div class="py-big">{w.pinyin}</div>
          {kind === 'rec' && <div class="vi">{w.vi}</div>}
          {w.colloc.length > 0 && (
            <ul class="colloc">
              {w.colloc.slice(0, 4).map((c) => (
                <li onClick={(e) => { e.stopPropagation(); speak(c.hanzi) }}>
                  <span class="hz">{c.hanzi}</span> <span class="py-inline">{c.pinyin}</span>
                </li>
              ))}
            </ul>
          )}
          {exs.map((x) => (
            <div class="ex" onClick={(e) => { e.stopPropagation(); speak(x.hanzi) }}>
              <div class="hz"><Hl text={x.hanzi} hl={[w.hanzi]} /></div>
              <div class="py-inline">{x.pinyin}</div>
              {x.vi && <div class="vi-sm">{x.vi}</div>}
            </div>
          ))}
          <div class="card-foot"><FlagButton id={'w:' + w.key} label={`${w.hanzi} (${w.pinyin}) – ${w.vi}`} /></div>
        </div>
      )}
    </>
  )
}

function SentenceCard({ card, shown, hint, onHint, input, setInput, attempt, copyNote }: { card: Extract<Card, { kind: 'sent' }>; shown: boolean; hint: boolean; onHint: () => void; input: string; setInput: (v: string) => void; attempt?: Attempt; copyNote?: string }) {
  const x = card.sent
  const st = useStore()
  const mine = mineFor(st.attempts, x.id)
  // Gợi ý: các từ đã học có trong câu
  const keys = [...new Set([x.word, ...x.hl].filter(Boolean) as string[])]
    .map((k) => wordByKey.get(k) ?? null)
    .filter(Boolean) as Word[]
  return (
    <>
      <div class="front">
        <div class="vi-big sent-vi">{x.vi}</div>
        {x.ctx && <div class="muted small ctx">trong câu: {x.ctx}</div>}
      </div>
      {!shown && (keys.length > 0 || !!x.cum?.length) && (
        hint
          ? <div class="hint-box">{x.cum?.map((c) => <span class="chip">{c.hanzi} <small>{c.pinyin}</small></span>)}{keys.map((w) => <span class="chip">{w.hanzi} <small>{w.pinyin}</small></span>)}</div>
          : <button class="btn sm" onClick={(e) => { e.stopPropagation(); onHint() }}>💡 {x.cum?.length ? 'Gợi ý cụm cần dùng' : 'Gợi ý từ khóa'}</button>
      )}
      {!shown && (
        <div class="type-box" onClick={(e) => e.stopPropagation()}>
          <textarea rows={2} lang="zh-CN" placeholder="Gõ câu tiếng Trung (bàn phím Bính âm)… hoặc để trống và tự nói" value={input}
            onInput={(e) => setInput((e.target as HTMLTextAreaElement).value)} />
        </div>
      )}
      {shown && (
        <div class="answer">
          <hr />
          {mine ? (
            <>
              <div class="mine-tag">Đáp án của bạn · Claude {mine.verdict === 'dung' ? 'chấm đúng' : 'sửa'} {new Date(mine.at).toLocaleDateString('vi-VN')}</div>
              <div class="sent-answer" onClick={(e) => { e.stopPropagation(); speak(mine.hanzi) }}>{mine.hanzi}</div>
              <Speak text={mine.hanzi} />
              {mine.pinyin && <div class="py-inline sent-py">{mine.pinyin}</div>}
              {mine.cum.length > 0 && (
                <div class="hint-box">{mine.cum.map((c) => <span class="chip" onClick={(e) => { e.stopPropagation(); speak(c.hanzi) }}>{c.hanzi} <small>{c.pinyin}</small></span>)}</div>
              )}
              <div class="orig">
                <div class="muted small">Đáp án gốc (giáo trình):</div>
                <div class="hz" onClick={(e) => { e.stopPropagation(); speak(x.hanzi) }}><Hl text={x.hanzi} hl={x.hl} /></div>
                <div class="py-inline small">{x.pinyin}</div>
              </div>
            </>
          ) : (
            <>
              <div class="sent-answer" onClick={(e) => { e.stopPropagation(); speak(x.hanzi) }}><Hl text={x.hanzi} hl={x.hl} /></div>
              <Speak text={x.hanzi} />
              <div class="py-inline sent-py">{x.pinyin}</div>
            </>
          )}
          {attempt && <AttemptView a={attempt} note0={copyNote} />}
          {x.cum && <div class="vi-by">Câu do Claude soạn để luyện cụm {x.cum.map((c) => c.hanzi).join(', ')}</div>}
          {x.viBy && <div class="vi-by">Câu tiếng Việt do Claude dịch bổ sung</div>}
          <div class="card-foot"><FlagButton id={x.id} label={`${x.hanzi} – ${x.vi}`} /></div>
        </div>
      )}
    </>
  )
}
