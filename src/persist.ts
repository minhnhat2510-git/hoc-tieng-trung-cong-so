// Lưu dữ liệu học trên máy.
// - Bản chính: IndexedDB (sức chứa lớn, tính theo dung lượng trống của máy).
// - Bản kèm: localStorage, ghi ngay lập tức nên không mất nếu iOS đóng app đột ngột.
//   Khi dữ liệu quá lớn thì bỏ bản kèm, chỉ dùng IndexedDB.
const KEY = 'tq-ontap.v1'
const MOVED = 'tq-ontap.idb'
/** localStorage trên iPhone chứa khoảng 2,5 triệu ký tự; dừng sớm để chừa chỗ cho buổi ôn đang dở. */
const MIRROR_MAX = 2_000_000

let dbp: Promise<IDBDatabase> | null = null
function open(): Promise<IDBDatabase> {
  return (dbp ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open('tq-ontap', 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('kv') }
    r.onsuccess = () => { r.result.onclose = () => { dbp = null }; ok(r.result) }
    r.onerror = () => no(r.error)
    r.onblocked = () => no(new Error('IndexedDB bị khóa'))
  }))
}
async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((ok, no) => {
    const tx = db.transaction('kv', mode)
    const rq = f(tx.objectStore('kv'))
    tx.oncomplete = () => ok(rq.result)
    tx.onerror = tx.onabort = () => no(tx.error ?? rq.error)
  })
}
/** iOS đôi khi ngắt kết nối IndexedDB sau khi app chạy nền, hoặc treo lúc mở: có giới hạn thời gian và thử lại một lần. */
async function idb<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const once = () => {
    let t = 0
    return Promise.race([run(mode, f), new Promise<never>((_, no) => { t = window.setTimeout(() => no(new Error('IndexedDB không trả lời')), 4000) })]).finally(() => clearTimeout(t))
  }
  try { return await once() } catch { dbp = null; return once() }
}

const ls = {
  get(k: string) { try { return localStorage.getItem(k) } catch { return null } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); return true } catch { return false } },
  del(k: string) { try { localStorage.removeItem(k) } catch { /* bỏ qua */ } },
}
const parse = (raw: string | null | undefined): Record<string, unknown> | null => { try { return raw ? JSON.parse(raw) : null } catch { return null } }
const at = (x: Record<string, unknown> | null) => (typeof x?.savedAt === 'number' ? x.savedAt : 0)

/** Đọc bản mới hơn trong hai nơi. Báo lỗi (không trả về dữ liệu trống) nếu biết là có dữ liệu mà không mở được. */
export async function loadRaw(): Promise<Record<string, unknown> | null> {
  const local = parse(ls.get(KEY))
  let big: Record<string, unknown> | null = null
  try { big = parse(await idb('readonly', (s) => s.get('state') as IDBRequest<string | undefined>)) }
  catch (e) { if (!local && ls.get(MOVED)) throw e }
  const best = big && (!local || at(big) >= at(local)) ? big : local
  if (best && best === local) saveRaw(best) // chuyển tiến độ có sẵn sang bộ nhớ lớn
  return best
}

let failed = false
const subs = new Set<(f: boolean) => void>()
export function onSaveFail(f: (failed: boolean) => void) { subs.add(f); f(failed); return () => { subs.delete(f) } }
function report(v: boolean) { if (v !== failed) { failed = v; subs.forEach((f) => f(v)) } }

let next: { json: string; mirrored: boolean } | null = null
let busy = false
export function saveRaw(data: object) {
  const json = JSON.stringify({ ...data, savedAt: Date.now() })
  const mirrored = !ls.get(MOVED) && json.length <= MIRROR_MAX && ls.set(KEY, json)
  if (mirrored) report(false)
  next = { json, mirrored }
  if (!busy) flush()
}
async function flush() {
  busy = true
  while (next) {
    const job: { json: string; mirrored: boolean } = next
    next = null
    try {
      await idb('readwrite', (s) => s.put(job.json, 'state'))
      // Bản kèm không còn khớp thì bỏ đi, chỉ sau khi bản chính đã ghi xong
      if (!job.mirrored && !ls.get(MOVED)) { ls.del(KEY); ls.set(MOVED, '1') }
      report(false)
    } catch {
      if (!job.mirrored && !ls.set(KEY, job.json)) report(true)
    }
  }
  busy = false
}
