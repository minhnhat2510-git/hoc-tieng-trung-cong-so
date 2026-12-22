import { useEffect, useState } from 'preact/hooks'
import { introSent } from '../attempts'
import { exportJSON, importJSON, mergeJSON, setState, useStore } from '../store'
import { speak, ttsSupported, zhVoices } from '../tts'
import { Header, shareOrDownload } from '../ui'

export function Settings() {
  const st = useStore()
  const s = st.settings
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([])
  const reloadVoices = () => setVoices([...zhVoices()])
  useEffect(() => {
    reloadVoices()
    // iOS nạp danh sách giọng chậm và có thể đổi sau khi tải giọng mới
    const ts = [300, 1000, 2500].map((ms) => setTimeout(reloadVoices, ms))
    speechSynthesis.addEventListener?.('voiceschanged', reloadVoices)
    const onVis = () => { if (document.visibilityState === 'visible') reloadVoices() }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      ts.forEach(clearTimeout)
      speechSynthesis.removeEventListener?.('voiceschanged', reloadVoices)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [])
  const set = <K extends keyof typeof s>(k: K, v: (typeof s)[K]) => setState((x) => { x.settings[k] = v })
  const flags = Object.entries(st.flags)
  const stamp = new Date().toISOString().slice(0, 10)

  return (
    <div class="screen">
      <Header title="Cài đặt" />
      <div class="pad form">
        <h3>Nhịp học</h3>
        <label>Từ mới mỗi ngày
          <input type="number" min={0} max={100} value={s.newPerDay} onChange={(e) => set('newPerDay', Math.max(0, Number((e.target as HTMLInputElement).value) || 0))} />
        </label>
        <label>Thẻ ôn tối đa mỗi ngày
          <input type="number" min={10} max={999} value={s.revPerDay} onChange={(e) => set('revPerDay', Math.max(10, Number((e.target as HTMLInputElement).value) || 100))} />
        </label>
        <label class="check"><input type="checkbox" checked={s.sentCards} onChange={(e) => set('sentCards', (e.target as HTMLInputElement).checked)} /> Thêm thẻ dịch câu Việt → Trung vào "Ôn hôm nay"</label>
        {s.sentCards && (
          <label>Câu mới mỗi ngày
            <input type="number" min={0} max={50} value={s.sentPerDay} onChange={(e) => set('sentPerDay', Math.max(0, Number((e.target as HTMLInputElement).value) || 0))} />
          </label>
        )}
        <label>Cụm, câu mới luyện cụm và câu luyện lỗi mỗi ngày (từ nhận xét của Claude)
          <input type="number" min={0} max={50} value={s.cumPerDay} onChange={(e) => set('cumPerDay', Math.max(0, Number((e.target as HTMLInputElement).value) || 0))} />
        </label>
        <label class="check"><input type="checkbox" checked={s.includeExtra} onChange={(e) => set('includeExtra', (e.target as HTMLInputElement).checked)} /> Học cả từ mở rộng (sau từ chính của mỗi bài)</label>

        <h3>Hiển thị và âm thanh</h3>
        <label class="check"><input type="checkbox" checked={s.showPinyin} onChange={(e) => set('showPinyin', (e.target as HTMLInputElement).checked)} /> Hiện pinyin dưới câu (chạm vào pinyin để ẩn/hiện từng câu)</label>
        <label class="check"><input type="checkbox" checked={s.useAudio} onChange={(e) => set('useAudio', (e.target as HTMLInputElement).checked)} /> Dùng giọng thu sẵn: Xiaoxiao (nữ) và Yunxi (nam, vai thứ hai trong bài khóa)</label>
        <label class="check"><input type="checkbox" checked={s.autoSpeak} onChange={(e) => set('autoSpeak', (e.target as HTMLInputElement).checked)} /> Tự đọc từ khi lật thẻ mới</label>
        {ttsSupported ? (
          <>
            <label>Tốc độ đọc: {s.rate.toFixed(2)}
              <input type="range" min={0.5} max={1.2} step={0.05} value={s.rate} onInput={(e) => set('rate', Number((e.target as HTMLInputElement).value))} />
            </label>
            <label>Giọng máy (dùng khi tắt giọng thu sẵn hoặc câu chưa có file)
              <select value={s.voiceURI} onChange={(e) => set('voiceURI', (e.target as HTMLSelectElement).value)}>
                <option value="">Mặc định của máy</option>
                {voices.map((v) => <option value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </select>
            </label>
            <label>Giọng thứ 2 (vai còn lại trong bài khóa)
              <select value={s.voiceURI2} onChange={(e) => set('voiceURI2', (e.target as HTMLSelectElement).value)}>
                <option value="">Như giọng chính, đọc trầm hơn</option>
                {voices.map((v) => <option value={v.voiceURI}>{v.name} ({v.lang})</option>)}
              </select>
            </label>
            <div class="row-btns">
              <button class="btn" onClick={() => speak('您好，我是阿明。请查收报价单。')}>🔊 Giọng chính</button>
              <button class="btn" onClick={() => speak('好的，谢谢！收到了。', false, 2)}>🔊 Giọng 2</button>
            </div>
            <p class="muted small">Trong bài khóa và hội thoại theo vai, vai thứ nhất đọc bằng giọng chính, vai thứ hai bằng giọng 2. Từ vựng và câu ví dụ luôn dùng giọng chính.</p>
            <p class="muted small">Trên iPhone, "Mặc định của máy" dùng giọng có dấu ✓ trong Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Trung. iOS không đưa giọng Nâng cao vào danh sách dưới đây, nhưng vẫn đọc bằng giọng đó.</p>
            <p class="muted small">Đang thấy {voices.length} giọng tiếng Trung: {voices.map((v) => v.name).join(', ') || '—'}. <button class="linkish" onClick={reloadVoices}>Làm mới</button></p>
            {voices.length === 0 && <p class="warn small">Không thấy giọng tiếng Trung. Trên iPhone: Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Trung, tải một giọng (nên chọn bản Nâng cao).</p>}
            <p class="muted small">Mẹo: giọng "Nâng cao/Enhanced" nghe tự nhiên hơn nhiều.</p>
          </>
        ) : <p class="warn small">Trình duyệt này không hỗ trợ đọc.</p>}

        <h3>Hỏi Claude</h3>
        <label class="check"><input type="checkbox" checked={s.autoCopy} onChange={(e) => set('autoCopy', (e.target as HTMLInputElement).checked)} /> Bấm Kiểm tra thì tự chép luôn yêu cầu gửi Claude</label>
        <label>Tên chat chấm bài (để mọi câu chấm trong cùng một chat)
          <input type="text" placeholder="vd: Chấm câu dịch tiếng Trung" value={s.claudeChat}
            onChange={(e) => set('claudeChat', (e.target as HTMLInputElement).value.trim())} />
        </label>
        <p class="muted small">Ghi tên chat bạn dùng để chấm bài (không cần link, đừng dùng nút Chia sẻ). App chép kèm hướng dẫn chấm cho đến khi bạn dán về nhận xét đúng mẫu; sau đó chỉ chép câu cần chấm để dán vào đúng chat đó. Đổi tên ở đây khi bạn chuyển sang chat khác.</p>
        {s.claudeChat && (
          <div class="row-btns">
            <button class="btn sm" disabled={!introSent(s)} onClick={() => set('claudeIntroFor', '')}>Gửi lại hướng dẫn chấm ở lần hỏi sau</button>
          </div>
        )}

        <h3>Sao lưu tiến độ</h3>
        <p class="muted small">Tiến độ chỉ lưu trên máy này. Xóa app khỏi màn hình chính là mất. Nên sao lưu mỗi tuần (lưu vào Tệp hoặc gửi cho chính mình).</p>
        <div class="row-btns">
          <button class="btn primary" onClick={() => { set('lastBackup', Date.now()); shareOrDownload(`tq-ontap-${stamp}.json`, exportJSON()) }}>⬆️ Sao lưu</button>
          <label class="btn file-btn">🔀 Gộp tiến độ
            <input type="file" accept="application/json,.json" onChange={async (e) => {
              const el = e.target as HTMLInputElement
              const f = el.files?.[0]
              if (!f) return
              try { alert(mergeJSON(await f.text())) } catch (err) { alert('Lỗi: ' + (err as Error).message) }
              el.value = ''
            }} />
          </label>
        </div>
        <p class="muted small">Học trên nhiều máy (iPhone, máy tính): sao lưu ở máy vừa học, gửi file sang máy kia rồi bấm <b>Gộp tiến độ</b>. Gộp không xóa gì: mỗi thẻ giữ lần ôn gần nhất, bài làm và Sổ lỗi của hai máy được hợp lại.</p>
        <details class="small">
          <summary class="muted">Khôi phục (thay toàn bộ)</summary>
          <p class="muted small">Chỉ dùng khi máy này trống hoặc muốn bỏ hết dữ liệu hiện có.</p>
          <label class="btn file-btn">⬇️ Khôi phục
            <input type="file" accept="application/json,.json" onChange={async (e) => {
              const f = (e.target as HTMLInputElement).files?.[0]
              if (!f) return
              try {
                const text = await f.text()
                if (confirm('Khôi phục sẽ thay toàn bộ tiến độ hiện tại bằng file này. Tiếp tục?')) { importJSON(text); alert('Đã khôi phục.') }
              } catch (err) { alert('Lỗi: ' + (err as Error).message) }
              (e.target as HTMLInputElement).value = ''
            }} />
          </label>
        </details>
        {s.lastBackup > 0 && <p class="muted small">Sao lưu lần cuối: {new Date(s.lastBackup).toLocaleDateString('vi-VN')}</p>}

        <h3>Mục đã báo sai ({flags.length})</h3>
        {flags.length === 0 ? <p class="muted small">Chưa có. Bấm "⚐ Báo sai" trên thẻ hoặc câu để đánh dấu.</p> : (
          <>
            <ul class="flag-list">
              {flags.sort((a, b) => b[1].at - a[1].at).map(([id, f]) => (
                <li>
                  <div>{f.label}</div>
                  {f.note && <div class="muted small">↳ {f.note}</div>}
                  <button class="link" onClick={() => setState((x) => { delete x.flags[id] })}>Bỏ</button>
                </li>
              ))}
            </ul>
            <p class="muted small">Gửi file sao lưu cho Claude khi "cập nhật app" để sửa các mục này.</p>
          </>
        )}

        <h3>Khác</h3>
        <button class="btn danger" onClick={() => { if (confirm('Xóa toàn bộ tiến độ học? (Không xóa cài đặt.) Nên sao lưu trước.')) setState((x) => { x.cards = {}; x.log = {} }) }}>Xóa tiến độ</button>
        <p class="muted small center">中文 Công sở · dữ liệu Bài 1–6 · bản {__BUILD__}</p>
      </div>
    </div>
  )
}
