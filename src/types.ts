export interface Colloc { hanzi: string; pinyin: string; star?: boolean }
export interface VocabEntry { hanzi: string; pinyin: string; vi: string; colloc: Colloc[]; ex?: string }
export interface Sentence { id: string; hanzi: string; pinyin: string; vi: string; /** 'claude': nghĩa do Claude dịch bổ sung, không có trong bản tóm tắt */ viBy?: string; hl: string[]; word: string | null; group: string; /** Câu ngữ cảnh (thẻ cụm cần nhớ) */ ctx?: string; /** Cụm cần dùng trong câu mới, chỉ hiện khi bấm gợi ý */ cum?: { hanzi: string; pinyin: string }[] }
export interface Table { head: string[]; rows: string[][] }
export interface Structure { id: string; pattern: string; pinyin: string; meaning: string; notes: string[]; examples: string[]; tables: Table[] }
export interface Pattern { pattern: string; pinyin: string; vi: string }
export interface DialogLine { who: string; hanzi: string; pinyin: string; vi?: string; /** 'claude': nghĩa do Claude dịch */ viBy?: string; hl: string[] }
export interface Dialogue { title: string; lines: DialogLine[] }
export type Note = string | { table: Table }

export interface Session {
  id: string
  lesson: number
  /** Buổi dự án tổng hợp (Dự án N), lesson = 3N + 0.5 để xếp sau Bài 3N */
  project?: number
  session: number
  date: string
  title: string
  titlePinyin: string
  titleVi: string
  topic: string
  vocab: VocabEntry[]
  extra: VocabEntry[]
  sentences: Sentence[]
  structures: Structure[]
  patterns: Pattern[]
  notes: Note[]
  comparisons: (Table & { title: string })[]
  dialogues: Dialogue[]
  source?: string
}

/** Một từ đã gộp qua các buổi (khóa = chữ Hán). */
export interface Word {
  key: string
  hanzi: string
  pinyin: string
  vi: string
  colloc: Colloc[]
  core: boolean
  sessions: string[]
  lesson: number
  order: number
}

export type CardKind = 'rec' | 'prod' | 'sent'
export type Card =
  | { id: string; kind: 'rec' | 'prod'; word: Word }
  | { id: string; kind: 'sent'; sent: Sentence; lesson: number; session: string }
