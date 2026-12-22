// Chuyển các bản tóm tắt buổi học (md_nguon/Tom_tat_*.md) thành JSON cho app.
// Cách dùng:  node scripts/md2json.mjs [thư_mục_md] [--force | --only b2-2]
// Mặc định không ghi đè file JSON đã có (vì có thể đã sửa tay). Dùng --force để tạo lại.
import fs from 'node:fs'
import path from 'node:path'
import { applyVi } from './apply-vi.mjs'

const args = process.argv.slice(2)
const force = args.includes('--force')
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null
const srcDir = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--only') ?? path.resolve('..', 'md_nguon')
const outDir = path.resolve('src', 'data', 'sessions')
fs.mkdirSync(outDir, { recursive: true })

const CJK = /[\u3400-\u9fff]/
const hasCJK = (s) => CJK.test(s)

function clean(s) {
  return s
    .replace(/\\\*/g, '')
    .replace(/\s*\((?:phút\s*)?\d{1,3}:\d{2}(?:\s*[–-]\s*\d{1,3}:\d{2})?\)/g, '')
    .replace(/\s*\(cô (?:viết|chốt|nói)[^)]*phút[^)]*\)/gi, '')
    .replace(/Ms\.\s*Mỹ Thanh|[Cc]ô Mỹ Thanh/g, 'cô')
    .replace(/\s+/g, ' ')
    .trim()
}
// Bỏ "\_" của Markdown. Không gộp vào clean(): mã thẻ ôn băm từ chữ Hán, đổi chữ là mất tiến độ ôn
const unesc = (s) => s.replace(/\\_/g, '_')
const stripBold = (s) => s.replace(/\*\*/g, '')
const boldSegs = (s) => [...s.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => m[1])
const stripItalic = (s) => s.replace(/^\*(.*)\*$/, '$1').trim()

function hash(s) {
  let h = 5381
  for (const c of s) h = ((h * 33) ^ c.codePointAt(0)) >>> 0
  return h.toString(36)
}

// Tách "汉字 pīnyīn" → {hanzi, pinyin}: chữ Hán tới khoảng trắng đầu tiên sau ký tự CJK cuối cùng.
function splitHanziPinyin(raw) {
  const s = clean(raw)
  const star = /\\\*|\*$/.test(raw)
  const t = stripBold(s).replace(/\*$/, '').trim()
  for (let sp = t.indexOf(' '); sp >= 0; sp = t.indexOf(' ', sp + 1)) {
    const before = t.slice(0, sp), after = t.slice(sp + 1)
    if (hasCJK(before) && !hasCJK(after)) return { hanzi: before.trim(), pinyin: after.trim(), star }
  }
  return { hanzi: t, pinyin: '', star }
}

function parseTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split(/(?<!\\)\|/)
    .map((c) => c.trim())
}

// Chuẩn hoá vài kiểu viết khác (bản Dự án): pinyin cách một dòng trống, "*pinyin* → nghĩa" cùng dòng,
// "- 汉字 / *pinyin* → nghĩa" một dòng, và hội thoại đánh số "1. **B (前台):** …".
function normalize(src) {
  const out = []
  let sec = 0
  for (let k = 0; k < src.length; k++) {
    let l = src[k]
    const h2 = l.match(/^##\s+(\d+)\./)
    if (h2) sec = Number(h2[1])
    // Dòng trống giữa câu và dòng pinyin thụt vào → bỏ
    if (!l.trim() && /^\s{2,}\*[^*]/.test(src[k + 1] ?? '') && out.length && /^(\s*)(\d+\.|-)\s/.test(out.findLast((x) => x.trim()) ?? '')) continue
    // Hội thoại đánh số trong mục 7
    if (sec === 7) l = l.replace(/^\d+\.\s+\*\*([^*]+?)\s*[:：]\s*\*\*\s*/, '- **$1**：')
    // "*pinyin* → nghĩa" cùng dòng
    let m = l.match(/^(\s+)\*([^*]+)\*\s*→\s*(.+)$/)
    if (m) { out.push(`${m[1]}*${m[2]}*`, `${m[1]}→ ${m[3]}`); continue }
    // "- 汉字 / *pinyin* (→ nghĩa)"
    m = l.match(/^(\s*)(-|\d+\.)\s+(.*[\u3400-\u9fff].*?)\s+\/\s+\*([^*]+)\*\s*(?:→\s*(.+))?$/)
    if (m) {
      out.push(`${m[1]}${m[2]} ${m[3]}`, `${m[1]}   *${m[4]}*`)
      if (m[5]) out.push(`${m[1]}   → ${m[5]}`)
      continue
    }
    out.push(l)
  }
  return out
}

function parseFile(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r/g, '')
  const lines = normalize(text.split('\n'))
  const base = path.basename(file, '.md')
  const m = base.match(/(?:Bai|DuAn)(\d+)_(\d{2})-(\d{2})-(\d{4})/)
  const project = /DuAn/.test(base) ? Number(m[1]) : 0
  // Dự án N đứng sau bài 3N (Dự án 2 sau Bài 6) → lesson 3N + 0.5
  const lesson = project ? project * 3 + 0.5 : Number(m[1])
  const date = `${m[4]}-${m[3]}-${m[2]}`

  // ---- Đầu file
  let title = '', titlePinyin = '', titleVi = '', topic = '', explicitSession = 0
  for (let i = 0; i < 15; i++) {
    const l = lines[i] ?? ''
    const t = l.match(/^\*\*(?:Bài|Dự án)\s*\d+[:：]\s*(.+?)\*\*/)
    if (t) title = t[1].trim()
    const bn = l.match(/^\*\*Bài\s*\d+.*\*\*\s*\(buổi\s*(\d+)\)/)
    if (bn) explicitSession = Number(bn[1])
    const p = l.match(/^\*([^*]+)\*\s*[–-]\s*(.+)$/)
    if (p && !titlePinyin) { titlePinyin = p[1].trim(); titleVi = p[2].trim() }
    const c = l.match(/^Chủ đề:\s*(.+)$/)
    if (c) topic = clean(stripBold(c[1]))
  }

  const session = {
    id: '', lesson, ...(project ? { project } : {}), session: 0, date, title, titlePinyin, titleVi, topic,
    vocab: [], extra: [], sentences: [], structures: [], patterns: [], notes: [], comparisons: [], dialogues: [],
  }

  let sec = 0, h3 = '', wordHead = null
  let curStruct = null, curDialog = null, dialogStop = false

  const addSentence = (o) => {
    if (!o.hanzi) return
    const hanzi = clean(stripBold(o.hanzi.replace(/^\*\([^)]*\)\*\s*/, '')))
    if (session.sentences.some((s) => s.hanzi === hanzi)) return
    session.sentences.push({
      id: 's-' + hash(hanzi),
      hanzi,
      pinyin: o.pinyin ? clean(stripBold(o.pinyin)) : '',
      vi: o.vi ? unesc(clean(stripBold(o.vi))) : '',
      hl: boldSegs(o.hanzi).map(clean),
      word: o.word ?? null,
      group: o.group,
    })
    return session.sentences.at(-1)
  }

  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    const h2 = line.match(/^##\s+(\d+)\.\s*(.*)$/)
    if (h2) {
      sec = Number(h2[1]); h3 = ''; wordHead = null; curStruct = null; curDialog = null; dialogStop = false
      if (sec === 7) { curDialog = { title: 'Bài khóa', lines: [] }; session.dialogues.push(curDialog) }
      i++; continue
    }
    const h3m = line.match(/^###\s+(.*)$/)
    if (h3m) {
      h3 = clean(h3m[1]); wordHead = null; dialogStop = false
      if (sec === 4) {
        if (/Mẫu phụ/i.test(h3) || /小结/.test(h3)) curStruct = null
        else {
          const raw = h3m[1]
          const pattern = clean(stripBold(raw.replace(/^\(\d+\)\s*/, '').split(/\s\*|\s\(?"/)[0]))
          const pinyin = (raw.match(/\*([^*]+)\*/) ?? [])[1] ?? ''
          const meaning = (raw.match(/\("([^"]+)"\)/) ?? [])[1] ?? ''
          const after = raw.split(/\)\s*[–-]\s*/).slice(1).join(' ')
          curStruct = { id: 'g-' + hash(pattern), pattern, pinyin: clean(pinyin), meaning: clean(meaning || after), notes: [], examples: [], tables: [] }
          if (!curStruct.pinyin) {
            const sp = splitHanziPinyin(raw.replace(/^\(\d+\)\s*/, '').split(/\s\("/)[0])
            curStruct.pattern = sp.hanzi; curStruct.pinyin = sp.pinyin
          }
          session.structures.push(curStruct)
        }
      }
      if (sec === 7) {
        if (curDialog && !curDialog.lines.length) session.dialogues.pop()
        curDialog = { title: h3.replace(/^课文（([一二三])）\s*(?:\(k[eè]w[eé]n[^)]*\))?\s*[:：]?\s*/i, (_, n) => `Bài khóa (${n}): `), lines: [] }
        session.dialogues.push(curDialog)
      }
      i++; continue
    }

    // Bảng
    if (/^\s*\|/.test(line)) {
      const rows = []
      while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(parseTableRow(lines[i])); i++ }
      const head = rows[0].map((c) => clean(stripBold(c)))
      const body = rows.slice(2)
      handleTable(head, body)
      continue
    }

    // Tiêu đề từ trong mục 3: **发送 fāsòng**
    const wh = line.match(/^\*\*([\u3400-\u9fff]+)\s+[^*]+\*\*\s*$/)
    if (wh && sec === 3) { wordHead = wh[1]; i++; continue }

    if (sec === 7 && curDialog && !dialogStop) {
      if (/^(Ghi chú|\*\*Câu hỏi)/.test(line)) { dialogStop = true; i++; continue }
      const li = line.match(/^-\s+(.*)$/)
      if (li) {
        let body = li[1], who = ''
        let mm
        if ((mm = body.match(/^\*\*([^*]+?)\*\*\s*(?:\(([^)]*)\))?\s*[：:]\s*(.*)$/))) { who = mm[1]; body = mm[3] }
        else if ((mm = body.match(/^([A-Z](?:(?:（|\()[^）)]*(?:）|\)))?)\s*[：:]\s*(.*)$/))) { who = mm[1]; body = mm[2] }
        else if ((mm = body.match(/^\(([^)]+)\)\s*(.*)$/))) { who = mm[1]; body = mm[2] }
        who = clean(who.replace(/^([A-Z])\s*[（(]\s*([^）)]*)[）)]$/, '$1 · $2'))
        let pinyin = '', vi = ''
        const inl = body.match(/^(.*?)\s+\*([^*]+)\*\s*(?:→\s*(.+))?$/)
        if (inl && hasCJK(inl[1])) { body = inl[1]; pinyin = inl[2]; vi = clean(stripBold(inl[3] ?? '')) }
        i++
        while (i < lines.length && /^\s{2,}\S/.test(lines[i])) {
          const t = lines[i].trim()
          if (/^\*[^*].*\*$/.test(t)) pinyin = stripItalic(t)
          else if (t.startsWith('→')) vi = clean(stripBold(t.slice(1)))
          i++
        }
        if (hasCJK(body)) curDialog.lines.push({ who, hanzi: unesc(clean(stripBold(body))), pinyin: unesc(clean(pinyin)), ...(vi ? { vi: unesc(vi) } : {}), hl: boldSegs(body).map(clean) })
        continue
      }
      if (hasCJK(line) && !/^\*/.test(line) && !line.startsWith('-') && line.trim()) {
        const nar = line.match(/^(.*?)\s*\(\*([^*]+)\*[:：]?\s*(.*)\)\s*$/)
        if (nar) curDialog.lines.push({ who: '', hanzi: clean(nar[1]), pinyin: clean(nar[2]), vi: clean(nar[3]), hl: [] })
      }
      i++; continue
    }

    // Mục liệt kê
    const it = line.match(/^(\s*)(\d+\.|-)\s+(.*)$/)
    if (it && (sec === 3 || sec === 4 || sec === 5 || sec === 6)) {
      const indent = it[1].length
      const block = [it[3]]
      i++
      while (i < lines.length && lines[i].trim() && /^\s+\S/.test(lines[i]) && !(lines[i].match(/^(\s*)(\d+\.|-)\s/) && lines[i].match(/^(\s*)/)[1].length <= indent)) {
        block.push(lines[i].trim()); i++
      }
      handleItem(it[2], block)
      continue
    }
    i++
  }

  function handleItem(marker, block) {
    if (sec === 5) {
      session.notes.push(clean(block.join('\n').replace(/\n/g, ' ⏎ ')).replace(/ ⏎ /g, '\n'))
      return
    }
    // Câu đối thoại viết gọn một dòng: "B：chữ Hán *pinyin* → nghĩa"
    const one = block.length === 1 && block[0].match(/^([A-Z][：:][^*→]*[\u3400-\u9fff][^*→]*?)\s+(\*[^*]+\*)\s*(→\s*[^→]+)$/)
    if (one) block = [`${one[1]} ${one[2]}`, one[3]]
    const first = block[0]
    const italicIdx = block.findIndex((b, k) => k > 0 && /^\*[^*].*\*$/.test(b))
    const viLine = block.find((b) => b.startsWith('→'))
    // Dạng dịch: dòng 1 tiếng Việt, dòng 2 chữ Hán
    if (!hasCJK(first) && block[1] && hasCJK(block[1])) {
      const s = addSentence({ hanzi: block[1], pinyin: italicIdx > 0 ? stripItalic(block[italicIdx]) : '', vi: first, group: h3 || 'Câu dịch' })
      if (s && curStruct) curStruct.examples.push(s.id)
      return
    }
    if (hasCJK(first) && (italicIdx > 0 || /\s\*[^*]+\*\s*$/.test(first))) {
      let hanzi = first, pinyin = italicIdx > 0 ? stripItalic(block[italicIdx]) : ''
      const inl = first.match(/^(.*?)\s+\*([^*]+)\*\s*$/)
      if (!pinyin && inl) { hanzi = inl[1]; pinyin = inl[2] }
      hanzi = hanzi.replace(/^[A-Z][：:]\s*/, '')
      // Bỏ nhãn tiếng Việt đứng trước câu, vd "Giá: 相比……"
      const lab = hanzi.match(/^([^\u3400-\u9fff]+?)[：:]\s*(?=\S)/)
      if (lab && !hasCJK(lab[1]) && lab[1].length < 40) hanzi = hanzi.slice(lab[0].length)
      let vi = viLine ? viLine.replace(/^→\s*/, '') : ''
      if (pinyin.includes('→')) { vi = vi || ''; pinyin = pinyin.split('→')[0].trim().replace(/\*$/, '') }
      const s = addSentence({ hanzi, pinyin, vi, word: sec === 3 ? wordHead : null, group: sec === 3 ? 'Câu ví dụ' : sec === 4 ? (curStruct ? 'Cấu trúc' : h3 || 'Mẫu câu') : h3 || 'Luyện nói' })
      if (s && curStruct) curStruct.examples.push(s.id)
      return
    }
    // Ghi chú trong cấu trúc
    if (sec === 4 && curStruct) curStruct.notes.push(clean(block.join(' ')))
  }

  function handleTable(head, body) {
    const h0 = head[0]
    if (sec === 3 && /^Từ$/.test(h0) && head.length >= 4 && /Pinyin/i.test(head[1])) {
      const isExtra = head.length >= 5 || /mở rộng|bổ sung|gặp lại|đã học/i.test(h3)
      for (const r of body) {
        const hanzi = clean(stripBold(r[0]))
        if (!hanzi) continue
        const colloc = (r[3] ?? '').split(/\s·\s/).map((p) => p.trim()).filter(Boolean).map(splitHanziPinyin).filter((c) => c.hanzi)
        const entry = { hanzi, pinyin: clean(r[1]), vi: clean(stripBold(r[2])), colloc }
        if (isExtra) {
          const ex = r[4]
          if (ex) {
            const em = ex.match(/^(.*?)\s*\*([^*]+)\*\s*$/)
            if (em) { const s = addSentence({ hanzi: em[1], pinyin: em[2], word: hanzi, group: 'Từ mở rộng' }); if (s) entry.ex = s.id }
          }
          session.extra.push(entry)
        } else session.vocab.push(entry)
      }
      return
    }
    if ((sec === 3 || sec === 6) && /Tiếng Trung|^Từ$/.test(h0) && /Pinyin/i.test(head[1] ?? '')) {
      for (const r of body) {
        const hanzi = clean(stripBold(r[0]))
        if (!hanzi || !hasCJK(hanzi)) continue
        session.extra.push({ hanzi, pinyin: clean(stripBold(r[1])), vi: clean(stripBold(r[2] ?? '')), colloc: [] })
      }
      return
    }
    if (sec === 4 && /^Mẫu$/.test(h0)) {
      for (const r of body) session.patterns.push({ pattern: clean(stripBold(r[0])), pinyin: clean(stripBold(r[1])), vi: clean(stripBold(r[2] ?? '')) })
      return
    }
    const tbl = { head, rows: body.map((r) => r.map((c) => clean(stripBold(c)))) }
    if (sec === 4 && curStruct) curStruct.tables.push(tbl)
    else if (sec === 5) session.notes.push({ table: tbl })
    else if (sec === 8 && /So sánh/i.test(h3)) session.comparisons.push({ title: h3, ...tbl })
  }

  session.dialogues = session.dialogues.filter((d) => d.lines.length)
  session.explicitSession = explicitSession
  return session
}

const files = fs.readdirSync(srcDir).filter((f) => /^Tom_tat_(Bai|DuAn)\d+_.*\.md$/.test(f))
const parsed = files.map((f) => parseFile(path.join(srcDir, f)))
// Đánh số buổi theo ngày trong từng bài
const byLesson = {}
for (const s of parsed) (byLesson[s.lesson] ??= []).push(s)
for (const list of Object.values(byLesson)) {
  const withTitle = list.find((s) => s.title)
  for (const s of list) if (!s.title && withTitle) { s.title = withTitle.title; s.titlePinyin = s.titlePinyin || withTitle.titlePinyin }
  list.sort((a, b) => a.date.localeCompare(b.date))
  // Ưu tiên số buổi ghi ở đầu file "(buổi N)", còn lại đánh số theo ngày
  const used = new Set(list.map((s) => s.explicitSession).filter(Boolean))
  let n = 1
  for (const s of list) {
    if (s.explicitSession) s.session = s.explicitSession
    else { while (used.has(n)) n++; s.session = n; used.add(n) }
    s.id = s.project ? `da${s.project}-${s.session}` : `b${s.lesson}-${s.session}`
  }
  for (const s of list) delete s.explicitSession
}
for (const s of parsed) {
  const out = path.join(outDir, `${s.id}.json`)
  if (only && s.id !== only) continue
  if (fs.existsSync(out) && !force && !only) { console.log('bỏ qua (đã có):', s.id); continue }
  fs.writeFileSync(out, JSON.stringify(s, null, 2) + '\n')
  console.log(`${s.id} ${s.date}  từ:${s.vocab.length} mở rộng:${s.extra.length} câu:${s.sentences.length} cấu trúc:${s.structures.length} mẫu:${s.patterns.length} ghi chú:${s.notes.length} so sánh:${s.comparisons.length} hội thoại:${s.dialogues.map((d) => d.lines.length).join('/')}`)
}
applyVi() // bổ sung nghĩa cho câu mà bản tóm tắt không ghi nghĩa
