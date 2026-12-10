import type { Entry, Section } from './types.ts'

const COMMIT_RE = /^commit [0-9a-f]{7,40}\b/
const HEADER_RE = /^(Author|Date|Merge|Commit|AuthorDate|CommitDate):/
const TRAILER_RE = /^(Co-authored-by|Signed-off-by):/i
const MERGE_RE = /^Merge (pull request|branch|remote-tracking branch|tag)\b/i
const BREAKING_RE = /^BREAKING[ -]CHANGE:/
const HASH_RE = /^(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b\s*/
// Max 5 digits so 6-digit hex colours (#123456) are not read as refs.
const REF_SRC = '(?<![^\\s(])#\\d{1,5}\\b'
const CONVENTIONAL_RE = /^([A-Za-z][\w-]*)(?:\(([^)]*)\))?(!)?:\s*(.*)$/
const BOT_RE = /dependabot|renovate/i
const BOT_PREFIX_RE = /^(chore|build)\(deps(-dev)?\)/i

const TYPE_SECTION: Record<string, Section> = {
  feat: 'features',
  fix: 'fixes',
  revert: 'fixes',
  perf: 'perf',
  refactor: 'perf',
  chore: 'chores',
  docs: 'chores',
  test: 'chores',
  ci: 'chores',
  build: 'chores',
  style: 'chores',
}

function uniqueRefs(text: string): string[] {
  return [...new Set(text.match(new RegExp(REF_SRC, 'g')) ?? [])]
}

function stripMarkers(line: string): string {
  let s = line.trim()
  s = s.replace(/^[-*]\s+/, '')
  const noHash = s.replace(HASH_RE, '')
  s = noHash === s ? s : noHash.replace(/^\([^)]*\)\s*/, '')
  s = s.replace(/^[-*]\s+/, '')
  return s.trim()
}

function parseLine(line: string): Entry | null {
  const raw = line.trim()
  const text = stripMarkers(line)
  if (!text || /^[-*]$/.test(text) || TRAILER_RE.test(text) || MERGE_RE.test(text)) return null

  const refs = uniqueRefs(text)
  let body = text
    .replace(new RegExp('\\s*\\(\\s*' + REF_SRC + '(?:\\s*,\\s*' + REF_SRC + ')*\\s*\\)', 'g'), '')
    .replace(new RegExp('\\s*' + REF_SRC, 'g'), '')
    .trim()

  let type: string | undefined
  let scope: string | undefined
  let breaking = /BREAKING[ -]CHANGE:/.test(body)
  let section: Section
  const m = CONVENTIONAL_RE.exec(body)
  if (m) {
    type = m[1].toLowerCase()
    scope = m[2] || undefined
    if (m[3]) breaking = true
    body = m[4].trim()
    section = TYPE_SECTION[type] ?? 'improvements'
  } else if (/^(add|support|introduce|implement)\b/i.test(body)) {
    section = 'features'
  } else if (/^(fix|resolve|patch|prevent)\b/i.test(body)) {
    section = 'fixes'
  } else {
    section = 'improvements'
  }
  if (!body) return null

  const bot = BOT_RE.test(text) || BOT_PREFIX_RE.test(text)
  if (breaking) section = 'breaking'
  const entry: Entry = { section, summary: body, refs, breaking, bot, raw }
  if (type) entry.type = type
  if (scope) entry.scope = scope
  return entry
}

function markBreaking(e: Entry) {
  e.breaking = true
  e.section = 'breaking'
}

function parseGitLog(lines: string[]): Entry[] {
  const out: Entry[] = []
  let subject: Entry | null = null
  let state: 'none' | 'header' | 'subject' | 'body' = 'none'
  for (const line of lines) {
    if (COMMIT_RE.test(line)) {
      state = 'header'
      subject = null
      continue
    }
    if (state === 'none') continue
    if (state === 'header') {
      if (line.trim() === '') state = 'subject'
      else if (HEADER_RE.test(line)) continue
      continue
    }
    const text = line.trim()
    if (!text) continue
    if (state === 'subject') {
      state = 'body'
      subject = parseLine(text)
      if (subject) out.push(subject)
      continue
    }
    // body
    if (BREAKING_RE.test(text.replace(/^[-*]\s+/, ''))) {
      if (subject) markBreaking(subject)
    } else if (/^[-*]\s+/.test(text)) {
      const e = parseLine(text)
      if (e) out.push(e)
    } else if (subject && !TRAILER_RE.test(text)) {
      for (const r of uniqueRefs(text)) if (!subject.refs.includes(r)) subject.refs.push(r)
    }
  }
  return out
}

export function parse(input: string): Entry[] {
  const lines = input.replace(/\r\n?/g, '\n').split('\n')
  if (lines.some(l => COMMIT_RE.test(l))) return parseGitLog(lines)
  return lines.map(parseLine).filter((e): e is Entry => e !== null)
}
