// Renders the small Markdown subset that src/core/formatter.ts emits.
// All text is HTML-escaped before any markup is added, so user input can't inject HTML.

const SECTION_CLASS: Record<string, string> = {
  'Breaking Changes': 'breaking',
  Features: 'features',
  'Bug Fixes': 'fixes',
  'Performance & Refactors': 'perf',
  Improvements: 'improvements',
  'Chores & Docs': 'chores',
}

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function inline(raw: string): string {
  let s = escape(raw)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener noreferrer">$2</a>')
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1<em>$2</em>')
  return s
}

export function renderMarkdown(md: string): string {
  const out: string[] = []
  let inList = false
  for (const line of md.split('\n')) {
    if (line.startsWith('- ')) {
      if (!inList) out.push('<ul>')
      inList = true
      out.push(`<li>${inline(line.slice(2))}</li>`)
      continue
    }
    if (inList) out.push('</ul>')
    inList = false
    if (line.startsWith('### ')) {
      const title = line.slice(4)
      out.push(`<h3 class="sec sec-${SECTION_CLASS[title] ?? 'other'}">${escape(title)}</h3>`)
    } else if (line.startsWith('## ')) {
      out.push(`<h2>${inline(line.slice(3))}</h2>`)
    } else if (line.trim()) {
      out.push(`<p>${inline(line)}</p>`)
    }
  }
  if (inList) out.push('</ul>')
  return out.join('')
}
