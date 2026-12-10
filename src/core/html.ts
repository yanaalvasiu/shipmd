// Renders the Markdown that formatter.ts emits as an HTML release card.
// All text is HTML-escaped before any markup is added, so commit text can't inject HTML.
// Pure and dependency-free like the rest of src/core.

import { RELEASE_CSS } from './html-styles.ts'

export { RELEASE_CSS }

export interface HtmlOptions {
  /** Prepend a <style> block so the card looks right on any page. Default false. */
  styles?: boolean
  /** Color theme. 'auto' follows the visitor's OS setting. Default 'light'. */
  theme?: 'light' | 'dark' | 'auto'
}

const SECTION_CLASS: Record<string, string> = {
  'Breaking Changes': 'breaking',
  Features: 'features',
  'Bug Fixes': 'fixes',
  'Performance & Refactors': 'perf',
  Improvements: 'improvements',
  'Chores & Docs': 'chores',
}

interface Section {
  title: string
  items: string[]
}

function escape(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

function link(href: string, text: string, cls = ''): string {
  return `<a${cls ? ` class="${cls}"` : ''} href="${href}" target="_blank" rel="noopener noreferrer">${text}</a>`
}

function item(raw: string): string {
  let s = escape(raw)
  let scope = ''
  const m = s.match(/^\*\*([^*]+):\*\*\s*/)
  if (m) {
    scope = `<span class="rn-scope">${m[1]}</span>`
    s = s.slice(m[0].length)
  }
  // trailing refs: "(#1, [#2](url))"
  let refs = ''
  const r = s.match(/\s*\(((?:\[?#\d+\]?(?:\(https?:\/\/[^)\s]+\))?(?:, )?)+)\)$/)
  if (r) {
    s = s.slice(0, r.index)
    refs = r[1]
      .split(', ')
      .map((ref) => {
        const l = ref.match(/^\[(#\d+)\]\((https?:\/\/[^)\s]+)\)$/)
        return l ? link(l[2], l[1], 'rn-ref') : `<span class="rn-ref">${ref}</span>`
      })
      .join('')
  }
  return `<li>${scope}<span class="rn-text">${s}</span>${refs ? `<span class="rn-refs">${refs}</span>` : ''}</li>`
}

export function renderHtml(md: string, options: HtmlOptions = {}): string {
  let heading = ''
  let footer = ''
  let empty = false
  const sections: Section[] = []
  for (const line of md.split('\n')) {
    if (line.startsWith('## ')) heading = line.slice(3)
    else if (line.startsWith('### ')) sections.push({ title: line.slice(4), items: [] })
    else if (line.startsWith('- ') && sections.length) sections[sections.length - 1].items.push(line.slice(2))
    else if (line.startsWith('**Full Changelog**')) footer = line
    else if (line.startsWith('_No notable changes._')) empty = true
  }

  const hm = heading.match(/^(\S+)(?:\s+\((\d{4}-\d{2}-\d{2})\))?$/)
  const tag = hm ? hm[1] : 'Unreleased'
  const date = hm?.[2] ?? ''
  const total = sections.reduce((n, s) => n + s.items.length, 0)

  const stats = sections
    .map((s) => `<span class="rn-stat sec-${SECTION_CLASS[s.title] ?? 'other'}"><i></i>${s.items.length} ${escape(s.title)}</span>`)
    .join('')

  let out =
    `<div class="rn-hero"><div class="rn-hero-top"><span class="rn-tag">${escape(tag)}</span>` +
    `${date ? `<span class="rn-date">${date}</span>` : ''}</div>` +
    `<div class="rn-total">${total} ${total === 1 ? 'change' : 'changes'}</div>` +
    `${stats ? `<div class="rn-stats">${stats}</div>` : ''}</div>`

  if (empty) out += `<p class="rn-empty">No notable changes in this range.</p>`

  for (const s of sections) {
    out +=
      `<section class="rn-sec sec-${SECTION_CLASS[s.title] ?? 'other'}">` +
      `<h3><span class="rn-badge">${escape(s.title)}</span><span class="rn-n">${s.items.length}</span></h3>` +
      `<ul>${s.items.map(item).join('')}</ul></section>`
  }

  const fm = footer.match(/(https?:\/\/\S+)$/)
  if (fm) out += `<div class="rn-foot">${link(escape(fm[1]), 'Full Changelog →', 'rn-full')}</div>`
  const theme = options.theme && options.theme !== 'light' ? ` shipmd-${options.theme}` : ''
  const card = `<div class="shipmd${theme}">${out}</div>`
  return options.styles ? `<style>${RELEASE_CSS}</style>\n${card}` : card
}
