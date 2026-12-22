import { useState } from 'preact/hooks'
import { today } from '../store'
import { speak } from '../tts'
import { type Attempt, VERDICT_LABEL, askClaude, cauMoiDay, diffChars, savePasted } from '../attempts'

/** Câu người học viết, tô màu chỗ sai/thiếu so với đáp án. */
export function DiffLine({ a }: { a: Attempt }) {
  const { ops } = diffChars(a.input, a.mine ?? a.answer)
  return (
    <div class="diff">
      {ops.map((o) => <span class={'d-' + o.t}>{o.s}</span>)}
    </div>
  )
}

function fix(a: Attempt) {
  if (!a.fb?.sua_theo_ban) return null
  return (
    <div class="fb-fix">
      <div class="muted small">Sửa theo cách nói của bạn:</div>
      <div class="hz">{a.fb.sua_theo_ban}</div>
      {a.fb.pinyin && <div class="py-inline">{a.fb.pinyin}</div>}
    </div>
  )
}

/** Kết quả một lần làm: so sánh tự động, nhận xét (nếu có), Hỏi Claude, dán nhận xét.
 *  book: dùng trong Sổ lỗi — bỏ so sánh tự động với đáp án gốc, lấy câu sửa theo cách nói của người học làm trọng tâm. */
export function AttemptView({ a, compact, book, note0 }: { a: Attempt; compact?: boolean; book?: boolean; note0?: string }) {
  const [paste, setPaste] = useState(false)
  const [text, setText] = useState('')
  const [err, setErr] = useState('')
  const [note, setNote] = useState('')
  const shownNote = note || note0 || ''
  const v = a.fb?.verdict ?? a.auto
  const stop = (e: Event) => e.stopPropagation()
  return (
    <div class="attempt" onClick={stop}>
      {book ? (
        <>
          <div class="attempt-head">
            {a.fb ? <><span class={'verdict v-' + a.fb.verdict}>{VERDICT_LABEL[a.fb.verdict]}</span><span class="muted small">Claude chấm</span></>
              : <span class="muted small">Chưa có nhận xét của Claude</span>}
          </div>
          <div class="muted small">Câu của bạn:</div>
          <div class="diff">{a.input}</div>
        </>
      ) : (
        <>
          <div class="attempt-head">
            <span class={'verdict v-' + v}>{VERDICT_LABEL[v]}</span>
            <span class="muted small">{a.fb ? (a.fb.src === 'claude-code' ? 'Claude chấm' : 'Claude (app) chấm') : `so sánh tự động · giống ${a.mine ? 'đáp án của bạn' : 'đáp án'} ${Math.round(a.score * 100)}%`}</span>
          </div>
          <div class="muted small">Câu của bạn:</div>
          <DiffLine a={a} />
          {!a.fb && <div class="muted small legend"><span class="d-extra">đỏ</span> = chữ khác đáp án · <span class="d-miss">xanh</span> = chữ đáp án có mà bạn thiếu. Câu khác đáp án vẫn có thể đúng, hỏi Claude để chắc chắn.</div>}
        </>
      )}

      {a.fb && (
        <div class="fb">
          {book && fix(a)}
          {a.fb.errors.map((e) => (
            <div class="fb-err">
              <span class="chip">{e.loai}</span>
              <div><s>{e.sai}</s> → <b>{e.sua}</b></div>
              <div class="small">{e.vi_sao}</div>
            </div>
          ))}
          {!book && fix(a)}
          {a.fb.cum && a.fb.cum.length > 0 && (
            <div class="cum">
              <div class="muted small">Cụm cần nhớ:</div>
              {a.fb.cum.map((c) => <div class="cum-item" onClick={() => speak(c.hanzi)}><span class="hz">{c.hanzi}</span> <span class="py-inline">{c.pinyin}</span> <span class="small">{c.vi}</span></div>)}
            </div>
          )}
          {a.fb.cau_moi && !a.sentId.startsWith('n-') && <div class="small">🌱 Đã có câu mới để luyện cụm{cauMoiDay(a.fb) > today() ? `, vào "Ôn hôm nay" sau ${cauMoiDay(a.fb) - today()} ngày nữa` : ''}.</div>}
          {a.fb.ghi_chu && <div class="small">💡 {a.fb.ghi_chu}</div>}
        </div>
      )}

      {!compact && (
        <div class="row-btns">
          <button class="btn sm" onClick={async () => setNote(await askClaude(a))}>🤖 Hỏi Claude</button>
          <button class="btn sm" onClick={async () => {
            // Thử đọc thẳng bộ nhớ tạm (iPhone hỏi "Dán"); không được thì mở ô dán tay
            try {
              const t = await navigator.clipboard.readText()
              if (t && !savePasted(a.id, t)) { setPaste(false); setNote('Đã lưu nhận xét vào Sổ lỗi.'); return }
            } catch { /* bỏ qua */ }
            setPaste(!paste)
          }}>📋 Dán nhận xét</button>
        </div>
      )}
      {!compact && shownNote && <div class="small ok-note">{shownNote}</div>}
      {!compact && paste && (
        <div class="paste-box">
          <p class="muted small">Chép toàn bộ câu trả lời của Claude (hoặc chỉ khối JSON cuối) rồi dán vào đây.</p>
          <textarea rows={4} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
          {err && <div class="warn small">{err}</div>}
          <button class="btn sm primary" onClick={() => { const r = savePasted(a.id, text); if (r) setErr(r); else { setPaste(false); setText(''); setErr('') } }}>Lưu vào Sổ lỗi</button>
        </div>
      )}
    </div>
  )
}
