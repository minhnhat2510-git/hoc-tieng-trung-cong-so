import { useMemo } from 'preact/hooks'
import type { Card } from '../types'
import { buildToday, pickedLessons, stats, streak } from '../srs'
import { dayLog, dayTotal, setState, useStore } from '../store'
import { Header } from '../ui'
import { lessonName, lessons, sessions, sessionLabel } from '../data'

export function Today({ start, openSession, goSettings }: { start: (cards: Card[]) => void; openSession: (id: string) => void; goSettings?: () => void }) {
  const st = useStore()
  const { due, fresh, otherDue } = useMemo(() => buildToday(st), [st])
  // Hết hạn mức thẻ mới mà vẫn còn thẻ chưa học: cho học thêm
  const more = useMemo(() => (fresh.length ? [] : buildToday(st, true).fresh), [st, fresh])
  const pick = pickedLessons(st)
  const setPick = (v: number[]) => setState((x) => { x.settings.todayLessons = [...v].sort((a, b) => a - b) })
  const s = stats(st)
  const log = dayLog(st)
  const str = streak(st)
  const latest = sessions.at(-1)

  // Xen thẻ mới vào giữa thẻ ôn để đỡ mệt
  function mixed(): Card[] {
    const out: Card[] = []
    const d = [...due], f = [...fresh]
    while (d.length || f.length) {
      out.push(...d.splice(0, 4))
      if (f.length) out.push(f.shift()!)
    }
    return out
  }

  const total = due.length + fresh.length
  // Nhắc sao lưu khi đã có tiến độ mà 7 ngày chưa sao lưu
  const hasData = Object.keys(st.cards).length > 0 || st.attempts.length > 0
  const backupDays = st.settings.lastBackup ? Math.floor((Date.now() - st.settings.lastBackup) / 86400000) : null
  const needBackup = hasData && (backupDays === null || backupDays >= 7)
  return (
    <div class="screen">
      <Header title="Ôn hôm nay" />
      <div class="pad">
        <div class="today-box">
          <div class="today-nums">
            <div><b class="n-due">{due.length}</b><span>cần ôn</span></div>
            <div><b class="n-new">{fresh.length}</b><span>thẻ mới</span></div>
            <div><b>{dayTotal(log)}</b><span>đã làm hôm nay</span></div>
          </div>
          <div class="pick">
            <div class="muted small">Ôn bài nào? (chọn được nhiều bài)</div>
            <div class="chips">
              <button class={'chip' + (pick.length ? '' : ' on')} onClick={() => setPick([])}>Theo thứ tự</button>
              {lessons.map((l) => (
                <button class={'chip' + (pick.includes(l) ? ' on' : '')} onClick={() => setPick(pick.includes(l) ? pick.filter((x) => x !== l) : [...pick, l])}>{lessonName(l)}</button>
              ))}
            </div>
          </div>
          {total > 0 ? (
            <button class="btn primary wide big" onClick={() => start(mixed())}>Bắt đầu ôn ({total})</button>
          ) : (
            <div class="all-done">✅ {pick.length ? 'Đã ôn xong phần của bài đang chọn.' : 'Hôm nay ôn xong rồi.'} Muốn học thêm thì vào tab <b>Bài học</b> hoặc <b>Luyện tập</b>.</div>
          )}
          {more.length > 0 && <button class="btn wide" style={{ marginTop: '8px' }} onClick={() => start(more)}>➕ Học thêm {more.length} thẻ mới</button>}
          {otherDue.length > 0 && <button class="btn wide" style={{ marginTop: '8px' }} onClick={() => start(otherDue)}>Ôn {otherDue.length} thẻ đến hạn của bài khác</button>}
        </div>

        {needBackup && (
          <button class="backup-nag" onClick={goSettings}>
            💾 {backupDays === null ? 'Bạn chưa sao lưu tiến độ lần nào.' : `Đã ${backupDays} ngày chưa sao lưu.`} Tiến độ và Sổ lỗi chỉ nằm trên máy này — bấm để sao lưu.
          </button>
        )}

        <div class="stat-row">
          <div class="stat"><b>{str}</b><span>ngày liên tiếp 🔥</span></div>
          <div class="stat"><b>{s.learned}/{s.total}</b><span>thẻ đã học</span></div>
          <div class="stat"><b>{s.mature}</b><span>thẻ đã nhớ lâu</span></div>
        </div>
        <div class="progress"><div style={{ width: `${s.total ? (100 * s.learned) / s.total : 0}%` }} /></div>

        {latest && (
          <button class="latest" onClick={() => openSession(latest.id)}>
            <small>Buổi mới nhất</small>
            <div>{sessionLabel(latest)}</div>
            <div class="latest-title">{latest.title}</div>
            <div class="muted">{latest.topic}</div>
          </button>
        )}
      </div>
    </div>
  )
}
