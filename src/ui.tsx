import type { ComponentChildren } from 'preact'
import { useState } from 'preact/hooks'
import { speak, ttsSupported } from './tts'
import { setState, useStore } from './store'
import type { Table } from './types'

export function Speak({ text, small }: { text: string; small?: boolean }) {
  if (!ttsSupported) return null
  return (
    <span class={'speak' + (small ? ' sm' : '')}>
      <button aria-label="Nghe" onClick={(e) => { e.stopPropagation(); speak(text) }}>🔊</button>
      {!small && <button aria-label="Nghe chậm" class="slow" onClick={(e) => { e.stopPropagation(); speak(text, true) }}>🐢</button>}
    </span>
  )
}

/** Hiển thị **đậm** trong chuỗi. */
export function Md({ text }: { text: string }) {
  const parts = text.split(/\*\*([^*]+)\*\*/g)
  return <>{parts.map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p.replace(/\*([^*]+)\*/g, '$1')))}</>
}

/** Tô đậm các đoạn hl trong câu chữ Hán. */
export function Hl({ text, hl }: { text: string; hl: string[] }) {
  if (!hl.length) return <>{text}</>
  const segs = [...new Set(hl)].filter(Boolean).sort((a, b) => b.length - a.length)
  const re = new RegExp('(' + segs.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'g')
  const parts = text.split(re)
  return <>{parts.map((p, i) => (segs.includes(p) ? <b key={i}>{p}</b> : p))}</>
}

/** Pinyin: hiện theo cài đặt, chạm để bật/tắt tạm. */
export function Py({ text }: { text: string }) {
  const st = useStore()
  const [show, setShow] = useState<boolean | null>(null)
  if (!text) return null
  const visible = show ?? st.settings.showPinyin
  return (
    <div class={'py' + (visible ? '' : ' hidden')} onClick={(e) => { e.stopPropagation(); setShow(!visible) }}>
      {visible ? text : 'pinyin · chạm để xem'}
    </div>
  )
}

export function TableView({ t }: { t: Table }) {
  return (
    <div class="tbl-wrap">
      <table>
        <thead><tr>{t.head.map((h) => <th>{h}</th>)}</tr></thead>
        <tbody>{t.rows.map((r) => <tr>{r.map((c) => <td><Md text={c} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

export function FlagButton({ id, label }: { id: string; label: string }) {
  const st = useStore()
  const flagged = !!st.flags[id]
  return (
    <button
      class={'flag' + (flagged ? ' on' : '')}
      title="Báo sai"
      onClick={(e) => {
        e.stopPropagation()
        if (flagged) {
          if (confirm('Bỏ đánh dấu sai cho mục này?')) setState((s) => { delete s.flags[id] })
          return
        }
        const note = prompt(`Báo sai: ${label}\nGhi chú chỗ sai (có thể để trống):`, '')
        if (note === null) return
        setState((s) => { s.flags[id] = { label, at: Date.now(), note } })
      }}
    >
      {flagged ? '⚑ Đã báo' : '⚐ Báo sai'}
    </button>
  )
}

export function Header({ title, onBack, right }: { title: ComponentChildren; onBack?: () => void; right?: ComponentChildren }) {
  return (
    <header class="top">
      {onBack ? <button class="back" onClick={onBack}>‹</button> : <span class="back-ph" />}
      <h1>{title}</h1>
      <span class="top-right">{right}</span>
    </header>
  )
}

export function shuffle<T>(a: T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
  return r
}

export async function shareOrDownload(name: string, text: string) {
  const file = new File([text], name, { type: 'application/json' })
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return } catch (e) { if ((e as Error).name === 'AbortError') return }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
