import { useState } from 'preact/hooks'
import type { Card, Session, Word } from '../types'
import { examplesFor, lessonName, lessons, sentenceById, sessionById, sessionDate, sessions, sessionLabel, wordByKey } from '../data'
import { useStore } from '../store'
import { slotFor, speak, speakSeq } from '../tts'
import { FlagButton, Header, Hl, Md, Py, Speak, TableView } from '../ui'

export function LessonList({ open }: { open: (id: string) => void }) {
  const st = useStore()
  return (
    <div class="screen">
      <Header title="Bài học" />
      <div class="pad">
        {lessons.map((l) => {
          const ss = sessions.filter((s) => s.lesson === l)
          return (
            <section class="lesson">
              <h2>{lessonName(l)}: {ss[0].title}</h2>
              <div class="muted">{ss[0].titlePinyin}</div>
              {ss.map((s) => {
                const keys = [...s.vocab, ...s.extra].map((v) => v.hanzi)
                const learned = keys.filter((k) => st.cards['rec:' + k]).length
                return (
                  <button class="sess-row" onClick={() => open(s.id)}>
                    <div>
                      <b>Buổi {s.session}</b> <span class="muted">· {s.date ? sessionDate(s) : 'từ slide'}</span>
                      <div class="sess-topic">{s.topic}</div>
                    </div>
                    <span class="pill">{learned}/{keys.length}</span>
                  </button>
                )
              })}
            </section>
          )
        })}
        <p class="muted center small">Buổi ghi "từ slide" chưa có bản tóm tắt buổi học: nội dung lấy từ slide, bản dịch do Claude dịch.</p>
      </div>
    </div>
  )
}

type Tab = 'vocab' | 'sent' | 'gram' | 'text' | 'note'
const TABS: [Tab, string][] = [['vocab', 'Từ vựng'], ['sent', 'Câu'], ['gram', 'Ngữ pháp'], ['text', 'Bài khóa'], ['note', 'Ghi chú']]

export function SessionView({ id, onBack, cram }: { id: string; onBack: () => void; cram: (cards: Card[], title: string) => void }) {
  const s = sessionById.get(id)!
  const [tab, setTab] = useState<Tab>('vocab')
  const [word, setWord] = useState<Word | null>(null)

  if (word) return <WordDetail w={word} onBack={() => setWord(null)} />

  const coreWords = s.vocab.map((v) => wordByKey.get(v.hanzi)!).filter(Boolean)
  const extraWords = s.extra.map((v) => wordByKey.get(v.hanzi)!).filter(Boolean)

  return (
    <div class="screen">
      <Header title={sessionLabel(s)} onBack={onBack} />
      <div class="sess-head">
        <div class="hz-title">{s.title}</div>
        <div class="muted">{s.titlePinyin}</div>
        <div class="sess-topic">{s.topic}</div>
      </div>
      <nav class="tabs">
        {TABS.map(([k, label]) => <button class={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
      </nav>
      <div class="pad">
        {tab === 'vocab' && (
          <>
            <div class="row-btns">
              <button class="btn" onClick={() => cram(coreWords.map((w) => ({ id: 'rec:' + w.key, kind: 'rec', word: w })), 'Học tự do · từ chính')}>Thẻ từ chính ({coreWords.length})</button>
              <button class="btn" onClick={() => cram([...coreWords, ...extraWords].map((w) => ({ id: 'rec:' + w.key, kind: 'rec', word: w })), 'Học tự do · tất cả')}>Tất cả ({coreWords.length + extraWords.length})</button>
            </div>
            <p class="muted small">Học tự do không tính vào giới hạn mỗi ngày và không đổi lịch ôn.</p>
            <h3>Từ chính</h3>
            <WordList list={coreWords} onPick={setWord} />
            {extraWords.length > 0 && (<><h3>Từ mở rộng, cụm cô giải thích thêm</h3><WordList list={extraWords} onPick={setWord} /></>)}
          </>
        )}
        {tab === 'sent' && <SentenceList s={s} />}
        {tab === 'gram' && <Grammar s={s} />}
        {tab === 'text' && <Texts s={s} />}
        {tab === 'note' && <Notes s={s} />}
      </div>
    </div>
  )
}

function WordList({ list, onPick }: { list: Word[]; onPick: (w: Word) => void }) {
  return (
    <ul class="word-list">
      {list.map((w) => (
        <li onClick={() => onPick(w)}>
          <span class="hz">{w.hanzi}</span>
          <span class="wl-mid"><span class="py-inline">{w.pinyin}</span><span class="vi-sm">{w.vi}</span></span>
          <button class="icon" onClick={(e) => { e.stopPropagation(); speak(w.hanzi) }}>🔊</button>
        </li>
      ))}
    </ul>
  )
}

function WordDetail({ w, onBack }: { w: Word; onBack: () => void }) {
  const exs = examplesFor(w.hanzi, 8)
  return (
    <div class="screen">
      <Header title={w.hanzi} onBack={onBack} />
      <div class="pad">
        <div class="word-hero">
          <div class="hz-big">{w.hanzi}</div>
          <Speak text={w.hanzi} />
          <div class="py-big">{w.pinyin}</div>
          <div class="vi">{w.vi}</div>
          <div class="muted small">{w.sessions.map((id) => sessionLabel(sessionById.get(id)!)).join(' · ')}{!w.core && ' · từ mở rộng'}</div>
        </div>
        {w.colloc.length > 0 && (
          <>
            <h3>Cụm hay đi cùng</h3>
            <ul class="colloc">
              {w.colloc.map((c) => <li onClick={() => speak(c.hanzi)}><span class="hz">{c.hanzi}</span> <span class="py-inline">{c.pinyin}</span>{c.star && <span class="muted"> · cô thêm</span>}</li>)}
            </ul>
          </>
        )}
        {exs.length > 0 && <h3>Câu ví dụ</h3>}
        {exs.map((x) => <SentenceItem x={x} hl={[w.hanzi]} />)}
        <div class="center"><FlagButton id={'w:' + w.key} label={`${w.hanzi} (${w.pinyin}) – ${w.vi}`} /></div>
      </div>
    </div>
  )
}

function SentenceItem({ x, hl }: { x: { id: string; hanzi: string; pinyin: string; vi: string; viBy?: string; hl: string[] }; hl?: string[] }) {
  return (
    <div class="sent">
      <div class="sent-hz" onClick={() => speak(x.hanzi)}><Hl text={x.hanzi} hl={hl ?? x.hl} /></div>
      <Py text={x.pinyin} />
      {x.vi && <div class="vi-sm">{x.vi}{x.viBy && <span class="vi-by"> · Claude dịch</span>}</div>}
      <div class="sent-actions"><Speak text={x.hanzi} small /><FlagButton id={x.id} label={x.hanzi} /></div>
    </div>
  )
}

function SentenceList({ s }: { s: Session }) {
  const groups = new Map<string, typeof s.sentences>()
  for (const x of s.sentences) {
    const g = x.word ? `Câu ví dụ · ${x.word}` : x.group
    if (!groups.has(g)) groups.set(g, [])
    groups.get(g)!.push(x)
  }
  return (
    <>
      <p class="muted small">Chạm vào câu để nghe. Chạm vào pinyin để ẩn/hiện.</p>
      {[...groups].map(([g, list]) => (
        <section>
          <h3>{g}</h3>
          {list.map((x) => <SentenceItem x={x} />)}
        </section>
      ))}
    </>
  )
}

function Grammar({ s }: { s: Session }) {
  return (
    <>
      {s.structures.map((g) => (
        <section class="gram">
          <div class="gram-pattern" onClick={() => speak(g.pattern.replace(/[+/A-Za-z]/g, ' '))}>{g.pattern}</div>
          {g.pinyin && <div class="py-inline">{g.pinyin}</div>}
          {g.meaning && <div class="vi">{g.meaning}</div>}
          {g.notes.length > 0 && <ul class="notes">{g.notes.map((n) => <li><Md text={n} /></li>)}</ul>}
          {g.tables.map((t) => <TableView t={t} />)}
          {g.examples.map((id) => sentenceById.get(id)).filter(Boolean).map((x) => <SentenceItem x={x!} />)}
        </section>
      ))}
      {s.patterns.length > 0 && (
        <>
          <h3>Mẫu phụ</h3>
          <ul class="word-list">
            {s.patterns.map((p) => (
              <li onClick={() => speak(p.pattern)}>
                <span class="hz sm">{p.pattern}</span>
                <span class="wl-mid"><span class="py-inline">{p.pinyin}</span><span class="vi-sm">{p.vi}</span></span>
              </li>
            ))}
          </ul>
        </>
      )}
      {!s.structures.length && !s.patterns.length && <p class="muted">Buổi này không có cấu trúc mới.</p>}
    </>
  )
}

function Texts({ s }: { s: Session }) {
  if (!s.dialogues.length) return <p class="muted">Buổi này chưa học bài khóa.</p>
  return (
    <>
      {s.dialogues.map((d) => (
        <section>
          <h3>{d.title}</h3>
          <button class="btn sm" onClick={() => speakSeq(d.lines.map((l) => ({ text: l.hanzi, slot: slotFor(d.lines, l.who) })))}>🔊 Nghe cả bài</button>
          {d.lines.some((l) => l.viBy) && <span class="vi-by"> Nghĩa tiếng Việt do Claude dịch</span>}
          {d.lines.map((l) => (
            <div class={'dl' + (l.who ? '' : ' narr')}>
              {l.who && <div class="who">{l.who}</div>}
              <div class="sent-hz" onClick={() => speak(l.hanzi, false, slotFor(d.lines, l.who))}><Hl text={l.hanzi} hl={l.hl} /></div>
              <Py text={l.pinyin} />
              {l.vi && <div class="vi-sm">{l.vi}</div>}
            </div>
          ))}
        </section>
      ))}
    </>
  )
}

function Notes({ s }: { s: Session }) {
  return (
    <>
      <h3>Điểm cô nhấn mạnh</h3>
      <ol class="notes">
        {s.notes.map((n) => (typeof n === 'string' ? <li>{n.split('\n').map((p) => <p><Md text={p} /></p>)}</li> : <li class="no-num"><TableView t={n.table} /></li>))}
      </ol>
      {s.comparisons.map((c) => (
        <section>
          <h3>{c.title}</h3>
          <TableView t={c} />
        </section>
      ))}
    </>
  )
}
