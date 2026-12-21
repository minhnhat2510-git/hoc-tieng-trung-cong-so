// Bổ sung nghĩa tiếng Việt (Claude dịch) cho câu mà bản tóm tắt không ghi nghĩa, và dọn ký tự thừa.
// Bản dịch nằm trong scripts/vi-bo-sung.json (khóa = câu tiếng Trung đã dọn).
// Cách dùng:  node scripts/apply-vi.mjs        (md2json.mjs cũng tự gọi khi chạy xong)
// Không ghi đè nghĩa đã có trong bản tóm tắt.
import fs from 'node:fs'
import path from 'node:path'

const dir = path.resolve('src', 'data', 'sessions')
const mapFile = path.resolve('scripts', 'vi-bo-sung.json')

export function cleanHanzi(s) {
  return s
    .replace(/\\_/g, '_')
    .replace(/^Câu ví dụ của từ .*?:\s*/, '')
    // Khoảng trắng quanh từ được tô đậm trên slide
    .replace(/(?<=[\u3400-\u9fff，。]) +(?=[\u3400-\u9fff])/g, '')
}

export function applyVi() {
  const map = JSON.parse(fs.readFileSync(mapFile, 'utf8'))
  let filled = 0
  const missing = []
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f)
    const before = fs.readFileSync(p, 'utf8')
    const s = JSON.parse(before)
    for (const x of s.sentences) {
      x.hanzi = cleanHanzi(x.hanzi)
      x.pinyin = x.pinyin.replace(/\\_/g, '_')
      if (x.vi) continue
      if (map[x.hanzi]) { x.vi = map[x.hanzi]; x.viBy = 'claude'; filled++ } else missing.push(`${s.id}: ${x.hanzi}`)
    }
    const after = JSON.stringify(s, null, 2) + '\n'
    if (after !== before) fs.writeFileSync(p, after)
  }
  console.log(`bổ sung nghĩa: ${filled} câu; còn thiếu: ${missing.length}`)
  for (const m of missing) console.log('  thiếu nghĩa ·', m)
}

if (process.argv[1]?.endsWith('apply-vi.mjs')) applyVi()
