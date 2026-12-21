import { useMemo } from 'preact/hooks'
import type { Card } from '../types'
import { buildToday, stats, streak } from '../srs'
import { dayLog, useStore } from '../store'
import { Header } from '../ui'
import { sessions, sessionLabel } from '../data'

export function Today({ start, openSession, goSettings }: { start: (cards: Card[]) => void; openSession: (id: string) => void; goSettings?: () => void }) {
  const st = useStore()
  const { due, fresh } = useMemo(() => buildToday(st), [st])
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
            <div><b>{log.new + log.rev + (log.newSent ?? 0)}</b><span>đã làm hôm nay</span></div>
          </div>
          {total > 0 ? (
            <button class="btn primary wide big" onClick={() => start(mixed())}>Bắt đầu ôn ({total})</button>
          ) : (
            <div class="all-done">✅ Hôm nay ôn xong rồi. Muốn học thêm thì vào tab <b>Bài học</b> hoặc <b>Luyện tập</b>.</div>
          )}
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
