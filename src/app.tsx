import { useEffect, useState } from 'preact/hooks'
import type { Card } from './types'
import { Today } from './screens/Today'
import { Review } from './screens/Review'
import { LessonList, SessionView } from './screens/Lessons'
import { Practice } from './screens/Practice'
import { Settings } from './screens/Settings'
import { requestPersist } from './store'
import './app.css'

type TabKey = 'today' | 'lessons' | 'quiz' | 'settings'
type Overlay = { type: 'review'; cards: Card[]; srs: boolean; title: string } | null

export function App() {
  const [tab, setTab] = useState<TabKey>('today')
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [overlay, setOverlay] = useState<Overlay>(null)

  useEffect(() => { requestPersist() }, [])
  useEffect(() => { window.scrollTo(0, 0) }, [tab, sessionId, overlay])

  if (overlay?.type === 'review') {
    return <Review cards={overlay.cards} srs={overlay.srs} title={overlay.title} onDone={() => setOverlay(null)} />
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
