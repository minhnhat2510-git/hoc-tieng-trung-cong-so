import { useEffect, useState } from 'preact/hooks'
import type { Card } from './types'
import { Today } from './screens/Today'
import { Review } from './screens/Review'
import { LessonList, SessionView } from './screens/Lessons'
import { Practice } from './screens/Practice'
import { Settings } from './screens/Settings'
import { exportJSON, requestPersist } from './store'
import { onSaveFail } from './persist'
import { clearReview, loadReview, type SavedReview } from './session'
import { setSafeToReload } from './update'
import { shareOrDownload } from './ui'
import './app.css'

type TabKey = 'today' | 'lessons' | 'quiz' | 'settings'
type Overlay = { type: 'review'; cards: Card[]; srs: boolean; title: string; resume?: SavedReview } | null

export function App() {
  const [tab, setTab] = useState<TabKey>('today')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [overlay, setOverlay] = useState<Overlay>(() => {
    const r = loadReview()
    return r && { type: 'review', cards: r.queue, srs: r.srs, title: r.title, resume: r }
  })
  const [saveFail, setSaveFail] = useState(false)

  useEffect(() => { requestPersist() }, [])
  useEffect(() => onSaveFail(setSaveFail), [])
  useEffect(() => setSafeToReload(!overlay && tab === 'today'), [overlay, tab])
  useEffect(() => { window.scrollTo(0, 0) }, [tab, sessionId, overlay])

  const warn = saveFail && (
    <div class="save-fail">⚠️ Máy không lưu được tiến độ vừa rồi (có thể đã hết dung lượng). Đừng đóng app, hãy sao lưu ngay.
      <button class="btn sm" onClick={() => shareOrDownload(`tq-ontap-${new Date().toISOString().slice(0, 10)}.json`, exportJSON())}>⬆️ Sao lưu</button>
    </div>
  )
  if (overlay?.type === 'review') {
    return <>{warn}<Review cards={overlay.cards} srs={overlay.srs} title={overlay.title} resume={overlay.resume} onDone={() => { clearReview(); setOverlay(null) }} /></>
  }

  let body
  if (tab === 'today') body = <Today start={(cards) => setOverlay({ type: 'review', cards, srs: true, title: 'Ôn hôm nay' })} openSession={(id) => { setSessionId(id); setTab('lessons') }} goSettings={() => setTab('settings')} />
  else if (tab === 'lessons') body = sessionId
    ? <SessionView id={sessionId} onBack={() => setSessionId(null)} cram={(cards, title) => setOverlay({ type: 'review', cards, srs: false, title })} />
    : <LessonList open={setSessionId} />
  else if (tab === 'quiz') body = <Practice cram={(cards, title) => setOverlay({ type: 'review', cards, srs: false, title })} />
  else body = <Settings />

  const tabs: [TabKey, string, string][] = [['today', '📅', 'Hôm nay'], ['lessons', '📚', 'Bài học'], ['quiz', '🎯', 'Luyện tập'], ['settings', '⚙️', 'Cài đặt']]
  return (
    <div class="app">
      {warn}
      <main>{body}</main>
      <nav class="tabbar">
        {tabs.map(([k, icon, label]) => (
          <button class={tab === k ? 'on' : ''} onClick={() => { if (k === tab && k === 'lessons') setSessionId(null); setTab(k) }}>
            <span class="ti">{icon}</span><span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
