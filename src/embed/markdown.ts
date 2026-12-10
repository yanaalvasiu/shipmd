// Pure helpers for the <shipmd-release> embed (kept DOM-free so they can be unit tested).

/** Remove the common leading indentation, so Markdown can be indented inside HTML. */
export function dedent(text: string): string {
  const lines = text.replace(/\r\n/g, '\n').split('\n')
  while (lines.length && !lines[0].trim()) lines.shift()
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop()
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^\s*/)![0].length))
  return lines.map((l) => l.slice(Number.isFinite(indent) ? indent : 0)).join('\n') + '\n'
}

export const EMBED_SCRIPT = 'https://cdn.jsdelivr.net/npm/shipmd-cli@0/dist/src/embed.js'

/** HTML snippet that embeds the given shipmd Markdown on any page. */
export function embedSnippet(markdown: string): string {
  const body = markdown.trimEnd().replace(/&/g, '&amp;').replace(/</g, '&lt;')
  return `<script type="module" src="${EMBED_SCRIPT}"></script>\n<shipmd-release>\n${body}\n</shipmd-release>\n`
}
