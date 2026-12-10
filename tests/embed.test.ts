import { describe, it, expect } from 'vitest'
import { dedent, embedSnippet, EMBED_SCRIPT } from '../src/embed/markdown.ts'

describe('embed helpers', () => {
  it('dedents indented inline markdown', () => {
    expect(dedent('\n    ### Features\n\n    - a\n  ')).toBe('### Features\n\n- a\n')
  })

  it('builds a snippet that survives HTML parsing', () => {
    const snip = embedSnippet('### Features\n\n- add <b> & co\n')
    expect(snip).toContain(`<script type="module" src="${EMBED_SCRIPT}"></script>`)
    expect(snip).toContain('- add &lt;b> &amp; co')
    expect(snip).not.toContain('<b>')
    expect(snip.trim().endsWith('</shipmd-release>')).toBe(true)
  })
})
