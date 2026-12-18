import { useEffect, useState } from 'preact/hooks'
import type { Card } from '../types'
import { examplesFor, sessionById, sessionLabel } from '../data'
import { type Grade, previewLabel, schedule } from '../srs'
import { setState, today, useStore } from '../store'
import { speak } from '../tts'
import { FlagButton, Header, Hl, Speak } from '../ui'

interface Props {
  cards: Card[]
  /** true: ghi vào lịch SRS. false: học tự do. */
  srs: boolean
  title: string
  onDone: () => void
}

export function Review({ cards, srs, title, onDone }: Props) {
  const st = useStore()
  const [queue, setQueue] = useState<Card[]>(cards)
  const [shown, setShown] = useState(false)
  const [done, setDone] = useState(0)
  const [again, setAgain] = useState(0)
  const card = queue[0]

  useEffect(() => {
    if (card && st.settings.autoSpeak && card.kind === 'rec') speak(card.word.hanzi)
  }, [card?.id])

  useEffect(() => {
    if (!card) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!shown) setShown(true) }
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

  function answer(g: Grade) {
    if (srs) {
      setState((s) => {
        const day = today()
        const old = s.cards[card.id]
        const log = (s.log[day] ??= { new: 0, rev: 0 })
        if (!old) log.new++
        else if (old.last < day || old.reps > 0) log.rev++
        s.cards[card.id] = schedule(old, g, day)
      })
    }
    const rest = queue.slice(1)
    if (g === 1) {
      setAgain((n) => n + 1)
      const pos = Math.min(rest.length, 3)
      rest.splice(pos, 0, card)
    } else setDone((n) => n + 1)
    setQueue(rest)
    setShown(false)
  }

  const w = card.word
  const exs = examplesFor(w.hanzi, 2)
  const sess = sessionById.get(w.sessions[0])

  return (
    <div class="screen review">
      <Header title={title} onBack={onDone} right={<span class="count">{queue.length}</span>} />
      <div class="card" onClick={() => !shown && setShown(true)}>
        <div class="card-tag">
          {card.kind === 'rec' ? 'Chữ Hán → nghĩa' : 'Tiếng Việt → chữ Hán'}
          {sess && <> · {sessionLabel(sess)}</>}
          {!w.core && <> · mở rộng</>}
          {srs && !prev && <span class="new-badge">mới</span>}
        </div>

        {card.kind === 'rec' ? (
          <div class="front">
            <div class="hz-big">{w.hanzi}</div>
            <Speak text={w.hanzi} />
          </div>
        ) : (
          <div class="front">
            <div class="vi-big">{w.vi}</div>
          </div>
        )}

        {shown ? (
          <div class="answer">
            <hr />
            {card.kind === 'prod' && (
              <>
                <div class="hz-big">{w.hanzi}</div>
                <Speak text={w.hanzi} />
              </>
            )}
            <div class="py-big">{w.pinyin}</div>
            {card.kind === 'rec' && <div class="vi">{w.vi}</div>}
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
        ) : (
          <div class="tap-hint">Chạm để xem đáp án</div>
        )}
      </div>

      <div class="answer-bar">
        {!shown ? (
          <button class="btn primary wide" onClick={() => setShown(true)}>Hiện đáp án</button>
        ) : srs ? (
          ([1, 2, 3, 4] as Grade[]).map((g) => (
            <button class={'grade g' + g} onClick={() => answer(g)}>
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
