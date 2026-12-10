// Public library entry for `shipmd-cli`.
// import { releaseNotes, parse, format, renderHtml } from 'shipmd-cli'
import { parse } from './core/parser.ts'
import { format } from './core/formatter.ts'
import { renderHtml, RELEASE_CSS } from './core/html.ts'
import type { FormatOptions } from './core/types.ts'
import type { HtmlOptions } from './core/html.ts'

export { parse, format, renderHtml, RELEASE_CSS }
export { DEFAULT_OPTIONS } from './core/types.ts'
export type { Entry, Section, FormatOptions } from './core/types.ts'
export type { HtmlOptions }

/** One call from a raw git log to Markdown (default) or an HTML release card. */
export function releaseNotes(
  log: string,
  options: FormatOptions & { output?: 'markdown' | 'html' } & HtmlOptions = {},
): string {
  const { output = 'markdown', styles, theme, ...formatOptions } = options
  const md = format(parse(log), formatOptions)
  return output === 'html' ? renderHtml(md, { styles, theme }) : md
}
