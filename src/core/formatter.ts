import type { Entry, FormatOptions, Section } from './types.ts'
import { DEFAULT_OPTIONS } from './types.ts'

const SECTIONS: [Section, string][] = [
  ['breaking', 'Breaking Changes'],
  ['features', 'Features'],
  ['fixes', 'Bug Fixes'],
  ['perf', 'Performance & Refactors'],
  ['improvements', 'Improvements'],
  ['chores', 'Chores & Docs'],
]

const key = (s: string) =>
  s.toLowerCase().replace(/(?<=\d)\.(?=\d)|[^\p{L}\p{N} ]/gu, m => (m === '.' ? '.' : '')).trim() || s.trim().toLowerCase()

function line(e: Entry, o: FormatOptions & typeof DEFAULT_OPTIONS): string {
  const scope = e.scope && !o.stripScopes ? `**${e.scope}:** ` : ''
  const refs = e.refs.map(r => (o.repoSlug ? `[${r}](https://github.com/${o.repoSlug}/pull/${r.slice(1)})` : r))
  return `- ${scope}${e.summary}${refs.length ? ` (${refs.join(', ')})` : ''}`
}

export function format(entries: Entry[], options: FormatOptions = {}): string {
  const o = { ...DEFAULT_OPTIONS, ...options }
  const blocks: string[] = []
  for (const [section, title] of SECTIONS) {
    if (section === 'chores' && o.hideChores) continue
    if (section === 'improvements' && !o.includeImprovements) continue
    let items = entries.filter(e => e.section === section && !(o.filterBots && e.bot))
    if (o.deduplicate) {
      const seen = new Map<string, Entry>()
      for (const e of items) {
        const k = key(e.summary)
        const prev = seen.get(k)
        if (prev) prev.refs = [...new Set([...prev.refs, ...e.refs])]
        else seen.set(k, { ...e, refs: [...new Set(e.refs)] })
      }
      items = [...seen.values()]
    }
    if (items.length) blocks.push(`### ${title}\n\n${items.map(e => line(e, o)).join('\n')}`)
  }
  const out: string[] = []
  if (o.version) out.push(`## ${o.version}${o.date ? ` (${o.date})` : ''}`)
  out.push(blocks.length ? blocks.join('\n\n') : '_No notable changes._')
  if (o.repoSlug && o.version && o.previousVersion)
    out.push(`**Full Changelog**: https://github.com/${o.repoSlug}/compare/${o.previousVersion}...${o.version}`)
  return out.join('\n\n') + '\n'
}

export function buildPolishPrompt(markdown: string): string {
  return `Polish the release notes below.
- Keep every item and every reference (#123 etc.).
- Do not invent changes or details.
- Tighten wording only.
- Return Markdown.

${markdown}`
}
