import { describe, it, expect } from 'vitest'
import { renderHtml, RELEASE_CSS } from '../src/core/html.ts'
import { releaseNotes } from '../src/index.ts'
import { run } from '../bin/cli.ts'

describe('renderHtml', () => {
  const md = releaseNotes('feat(ui): add x (#3)\nfix: y', {
    version: 'v1.4.0',
    previousVersion: 'v1.3.0',
    repoSlug: 'o/r',
    date: '2026-12-10',
  })

  it('wraps the card in .shipmd with sections, scopes, refs and footer', () => {
    const html = renderHtml(md)
    expect(html.startsWith('<div class="shipmd">')).toBe(true)
    expect(html).toContain('<span class="rn-tag">v1.4.0</span>')
    expect(html).toContain('<span class="rn-scope">ui</span>')
    expect(html).toContain('href="https://github.com/o/r/pull/3"')
    expect(html).toContain('href="https://github.com/o/r/compare/v1.3.0...v1.4.0"')
    expect(html).toContain('sec-features')
    expect(html).toContain('sec-fixes')
  })

  it('escapes commit text', () => {
    const html = releaseNotes('feat: <img src=x onerror=alert(1)>', { output: 'html' })
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;img')
  })

  it('adds scoped styles only when asked', () => {
    expect(renderHtml(md)).not.toContain('<style>')
    const styled = renderHtml(md, { styles: true })
    expect(styled.startsWith(`<style>${RELEASE_CSS}</style>`)).toBe(true)
    // every rule is scoped so it can't leak into the host page
    const selectors = RELEASE_CSS.replace(/@media[^{]*\{/g, '').match(/[^{}]+(?=\{)/g) ?? []
    for (const sel of selectors) for (const part of sel.split(',')) expect(part.trim().startsWith('.shipmd')).toBe(true)
  })
})

describe('theme', () => {
  it('defaults to light and opts into dark or auto', () => {
    expect(renderHtml('- a\n')).toContain('<div class="shipmd">')
    expect(renderHtml('- a\n', { theme: 'dark' })).toContain('<div class="shipmd shipmd-dark">')
    expect(run(['--format', 'html', '--theme', 'auto'], 'fix: a').out).toContain('shipmd shipmd-auto')
    expect(RELEASE_CSS).not.toMatch(/prefers-color-scheme: dark\) \{\s*\.shipmd \{/)
  })
})

describe('releaseNotes', () => {
  it('returns markdown by default', () => {
    expect(releaseNotes('fix: a')).toBe('### Bug Fixes\n\n- a\n')
  })
})

describe('cli --format', () => {
  it('writes html with styles by default', () => {
    const r = run(['--format', 'html'], 'fix: a')
    expect(r.code).toBe(0)
    expect(r.out).toContain('<style>')
    expect(r.out).toContain('<div class="shipmd">')
  })
  it('omits styles with --no-styles', () => {
    expect(run(['--format', 'html', '--no-styles'], 'fix: a').out).not.toContain('<style>')
  })
  it('rejects unknown formats', () => {
    expect(run(['--format', 'pdf'], 'fix: a').code).toBe(1)
  })
})
