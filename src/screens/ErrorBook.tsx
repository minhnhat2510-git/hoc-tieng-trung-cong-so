import { useMemo, useState } from 'preact/hooks'
import type { Card } from '../types'
import { translatable } from '../data'
import { type Attempt, allCollocs, cauMoiCards, collocCards, drillCards, exportAttempts, importReview } from '../attempts'
import { speak } from '../tts'
import { useStore } from '../store'
import { Header, shareOrDownload } from '../ui'
import { AttemptView } from './AttemptView'

type Filter = 'wrong' | 'all' | 'nofb'

export function ErrorBook({ onExit, cram }: { onExit: () => void; cram: (cards: Card[], title: string) => void }) {
  const st = useStore()
  const [filter, setFilter] = useState<Filter>('wrong')
  const [type, setType] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [allCum, setAllCum] = useState(false)
  const news = useMemo(() => cauMoiCards(st.attempts, st.cards, false), [st.attempts, st.cards])
  const cums = useMemo(() => allCollocs(st.attempts), [st.attempts])

  // Sổ lỗi chỉ tính theo nhận xét của Claude, không theo độ giống chữ với đáp án gốc
  const verdict = (a: Attempt) => a.fb?.verdict
  const wrong = st.attempts.filter((a) => a.fb && verdict(a) !== 'dung')
  const pending = st.attempts.filter((a) => a.fb?.src !== 'claude-code').length

  // Đếm lỗi theo loại (chỉ những câu đã có nhận xét)
  const types = useMemo(() => {
    const m = new Map<string, number>()
    for (const a of st.attempts) for (const e of a.fb?.errors ?? []) m.set(e.loai, (m.get(e.loai) ?? 0) + 1)
    return [...m.entries()].sort((x, y) => y[1] - x[1])
  }, [st.attempts])

  let list = [...st.attempts].reverse()
  if (filter === 'wrong') list = list.filter((a) => a.fb && verdict(a) !== 'dung')
  if (filter === 'nofb') list = list.filter((a) => !a.fb)
  if (type) list = list.filter((a) => a.fb?.errors.some((e) => e.loai === type))

  function retry() {
    // Câu sai/gần đúng (lần làm gần nhất của mỗi câu) + câu luyện lỗi
    const last = new Map<string, Attempt>()
    for (const a of st.attempts) last.set(a.sentId, a)
    const ids = new Set([...last.values()].filter((a) => a.fb && verdict(a) !== 'dung').map((a) => a.sentId))
    const cards: Card[] = [
      ...translatable.filter((t) => ids.has(t.sent.id)).map((t) => ({ id: 'sent:' + t.sent.id, kind: 'sent' as const, ...t })),
      ...[...collocCards(st.attempts), ...news].filter((c) => c.kind === 'sent' && ids.has(c.sent.id)),
      ...drillCards(st.drills).filter((c) => c.kind === 'sent' && (ids.has(c.sent.id) || !st.cards[c.id])),
    ]
    if (!cards.length) { setMsg('Chưa có câu nào cần luyện lại.'); return }
    cram(cards, 'Luyện lại câu sai')
  }

  const stamp = new Date().toISOString().slice(0, 10)
  const report = st.reports[st.reports.length - 1]

  return (
    <div class="screen">
      <Header title="Sổ lỗi" onBack={onExit} />
      <div class="pad">
        <div class="stat-row">
          <div class="stat"><b>{st.attempts.length}</b><span>câu đã làm</span></div>
          <div class="stat"><b>{wrong.length}</b><span>Claude chấm chưa đúng</span></div>
          <div class="stat"><b>{st.drills.length}</b><span>câu luyện lỗi</span></div>
        </div>

        {report && (
          <div class="report">
            <div class="muted small">Nhận xét tổng hợp gần nhất · {new Date(report.at).toLocaleDateString('vi-VN')}</div>
            <div class="report-text">{report.text}</div>
          </div>
        )}

        <button class="btn primary wide" onClick={retry}>🔁 Luyện lại câu sai và câu luyện lỗi</button>
        {news.length > 0 && <button class="btn wide" style={{ marginTop: '8px' }} onClick={() => cram([...news].reverse(), 'Luyện cụm trong câu mới')}>🌱 Luyện cụm trong câu mới ({news.length})</button>}

        {cums.length > 0 && (
          <>
            <h3>Cụm cần nhớ ({cums.length})</h3>
            <div class="cum-list">
              {(allCum ? cums : cums.slice(0, 12)).map((c) => (
                <div class="cum-item" onClick={() => speak(c.hanzi)}>
                  <span class="hz">{c.hanzi}</span> <span class="py-inline">{c.pinyin}</span>
                  <div class="small">{c.vi} <span class="muted">· {c.vi_cau}</span></div>
                </div>
              ))}
            </div>
            {cums.length > 12 && <button class="btn sm" onClick={() => setAllCum(!allCum)}>{allCum ? 'Thu gọn' : `Xem tất cả ${cums.length} cụm`}</button>}
          </>
        )}

        <h3>Gửi Claude chấm theo đợt</h3>
        <p class="muted small">Xuất {pending} câu chưa được Claude Code chấm → gửi file về máy tính (email cho chính mình hoặc lưu vào thư mục D:\TQ\Bai_lam) → bảo Claude Code "chấm bài" → mở file nhận xét nhận được bằng nút Nhập.</p>
        <div class="row-btns">
          <button class="btn" disabled={!pending} onClick={() => shareOrDownload(`bai-lam-${stamp}.json`, exportAttempts(st.attempts))}>📤 Xuất bài làm</button>
          <label class="btn file-btn">📥 Nhập nhận xét
            <input type="file" accept="application/json,.json" onChange={async (e) => {
              const el = e.target as HTMLInputElement
              const f = el.files?.[0]
              if (!f) return
              try { setMsg(importReview(await f.text())) } catch (err) { setMsg('Lỗi: ' + (err as Error).message) }
              el.value = ''
            }} />
          </label>
        </div>
        {msg && <p class="small">{msg}</p>}

        {types.length > 0 && (
          <>
            <h3>Lỗi hay gặp</h3>
            <div class="chips">
              {types.map(([t, n]) => (
                <button class={'chip' + (type === t ? ' on' : '')} onClick={() => setType(type === t ? null : t)}>{t} · {n}</button>
              ))}
            </div>
          </>
        )}

        <h3>Bài làm</h3>
        <div class="seg">
          {([['wrong', 'Cần sửa'], ['nofb', 'Chưa có nhận xét'], ['all', 'Tất cả']] as [Filter, string][]).map(([k, l]) => (
            <button class={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>{l}</button>
          ))}
        </div>
        {list.length === 0 && <p class="muted">Chưa có bài làm nào. Gõ câu trả lời ở thẻ "Dịch câu Việt → Trung" để bắt đầu.</p>}
        {list.slice(0, 100).map((a) => (
          <div class="attempt-item">
            <div class="vi-sm"><b>{a.vi}</b></div>
            <div class="muted small">{new Date(a.at).toLocaleDateString('vi-VN')} · Đáp án gốc: <span class="hz">{a.answer}</span></div>
            <AttemptView a={a} book />
          </div>
        ))}
      </div>
    </div>
  )
}
