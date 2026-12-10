import { describe, it, expect } from 'vitest'
import { parse } from '../src/core/parser.ts'
import { SAMPLE_LOG } from '../src/core/samples.ts'
import { format, buildPolishPrompt } from '../src/core/formatter.ts'
import type { FormatOptions } from '../src/core/types.ts'

describe('parse', () => {
  it('parses oneline conventional with hash, scope, ref', () => {
    expect(parse('a1b2c3d feat(auth): add SSO (#12)')[0]).toMatchObject({ section: 'features', scope: 'auth', summary: 'add SSO', refs: ['#12'] })
  })
  it('handles bullets', () => {
    expect(parse('- fix: crash on empty\n* docs: readme').map(e => e.section)).toEqual(['fixes', 'chores'])
  })
  it('drops merges and trailers', () => {
    expect(parse('Merge pull request #9 from x/y\nMerge branch main\nCo-authored-by: A <a@b>')).toEqual([])
  })
  it('flags bots', () => {
    expect(parse('chore(deps): bump vite from 5 to 6')[0].bot).toBe(true)
    expect(parse('Bump lodash (dependabot)')[0].bot).toBe(true)
    expect(parse('build(deps): bump x')[0].bot).toBe(true)
    expect(parse('fix: renovate config')[0].bot).toBe(true)
    expect(parse('feat: add x')[0].bot).toBe(false)
  })
  it('breaking via !', () => {
    expect(parse('feat(api)!: drop v1')[0]).toMatchObject({ section: 'breaking', breaking: true })
  })
  it('classifies non-conventional', () => {
    expect(parse('Add dark mode\nResolve race\nUpdate README').map(e => e.section)).toEqual(['features', 'fixes', 'improvements'])
  })
  it('maps other types', () => {
    expect(parse('revert: undo x')[0].section).toBe('fixes')
    expect(parse('i18n: add fr')[0].section).toBe('improvements')
    expect(parse('refactor: tidy')[0].section).toBe('perf')
    expect(parse('perf: faster')[0].section).toBe('perf')
  })
  it('parses a full git log with CRLF', () => {
    const log = 'commit ' + 'a'.repeat(40) + '\r\nAuthor: A <a@b>\r\nDate:   Mon\r\n\r\n    feat(api)!: new auth (#5)\r\n\r\n    BREAKING CHANGE: tokens rotate\r\n    * fix: typo in login\r\n'
    expect(parse(log).map(e => [e.section, e.summary])).toEqual([['breaking', 'new auth'], ['fixes', 'typo in login']])
  })
  it('BREAKING CHANGE body marks subject and refs are collected', () => {
    const log = 'commit ' + 'b'.repeat(40) + '\nMerge: 1 2\nAuthor: A\nDate: x\n\n    feat: thing\n\n    BREAKING CHANGE: x\n    Closes #7\n'
    expect(parse(log)[0]).toMatchObject({ section: 'breaking', breaking: true, refs: ['#7'] })
  })
  it('empty-ish input', () => {
    expect(parse('abc1234\n   \n')).toEqual([])
    expect(parse('')).toEqual([])
  })
  it('parses the sample log', () => {
    const entries = parse(SAMPLE_LOG)
    expect(entries.length).toBeGreaterThan(8)
    expect(entries.some(e => e.breaking)).toBe(true)
    expect(entries.some(e => e.bot)).toBe(true)
  })
  it('keeps hex-letter words', () => {
    expect(parse('defaced the logo')[0].summary).toBe('defaced the logo')
    expect(parse('a1b2c3d fix: x')[0].summary).toBe('x')
  })
  it('ignores hex colours as refs', () => {
    const e = parse('fix: set color #123456')[0]
    expect(e.refs).toEqual([])
    expect(e.summary).toBe('set color #123456')
    expect(parse('fix: a (#12) and #15')[0].refs).toEqual(['#12', '#15'])
    expect(parse('fix: abc#12')[0].refs).toEqual([])
  })
  it('bulleted BREAKING CHANGE marks subject', () => {
    const log = 'commit ' + 'c'.repeat(40) + '\n\n    feat: a\n\n    - BREAKING-CHANGE: tokens rotate\n'
    const r = parse(log)
    expect(r).toHaveLength(1)
    expect(r[0]).toMatchObject({ section: 'breaking', breaking: true })
  })
})

describe('format', () => {
  const md = (s: string, o: FormatOptions = {}) => format(parse(s), o)
  it('merges duplicates and refs', () => {
    expect(md('feat(ui): x (#1)\nfeat(ui): X #2')).toBe('### Features\n\n- **ui:** x (#1, #2)\n')
  })
  it('strips scopes', () => {
    expect(md('feat(ui): x', { stripScopes: true })).toContain('- x\n')
  })
  it('hides chores by default', () => {
    expect(md('chore: tidy')).toBe('_No notable changes._\n')
    expect(md('chore: tidy', { hideChores: false })).toContain('### Chores & Docs')
  })
  it('toggles improvements', () => {
    expect(md('Update README', { includeImprovements: false })).toBe('_No notable changes._\n')
  })
  it('filters bots', () => {
    expect(md('chore(deps): bump a', { hideChores: false })).toBe('_No notable changes._\n')
  })
  it('links refs and footer', () => {
    expect(md('fix: a (#3)', { repoSlug: 'o/r' })).toContain('[#3](https://github.com/o/r/pull/3)')
    expect(md('fix: a', { repoSlug: 'o/r', version: 'v1.4.0' })).not.toContain('Full Changelog')
    expect(md('fix: a', { repoSlug: 'o/r', version: 'v1.4.0', previousVersion: 'v1.3.0', date: '2026-12-10' }))
      .toBe('## v1.4.0 (2026-12-10)\n\n### Bug Fixes\n\n- a\n\n**Full Changelog**: https://github.com/o/r/compare/v1.3.0...v1.4.0\n')
  })
  it('orders breaking first', () => {
    const o = md('feat!: a\nfix: b')
    expect(o.indexOf('Breaking Changes')).toBeLessThan(o.indexOf('Bug Fixes'))
  })
  it('respects deduplicate false', () => {
    expect(md('fix: a\nfix: a', { deduplicate: false })).toBe('### Bug Fixes\n\n- a\n- a\n')
  })
  it('builds polish prompt', () => {
    expect(buildPolishPrompt('- a')).toContain('- a')
  })
})

describe('core fixes', () => {
  it('keeps emoji/punctuation-only summaries distinct', () => {
    const out = format(parse('feat: 🚀\nfeat: 🎉\nfeat: !!!'))
    expect(out).toContain('- 🚀')
    expect(out).toContain('- 🎉')
    expect(out).toContain('- !!!')
  })
  it('keeps dots between digits in dedupe key', () => {
    const out = format(parse('fix: support v1.2\nfix: support v12'))
    expect(out).toContain('support v1.2')
    expect(out).toContain('support v12')
  })
  it('parses decorated oneline', () => {
    expect(parse('a1b2c3d (HEAD -> main, tag: v1.0) feat: add x')[0]).toMatchObject({ section: 'features', summary: 'add x' })
  })
  it('ignores lone bullets', () => {
    expect(parse('a\n-')).toHaveLength(1)
    expect(parse('  *  ')).toEqual([])
  })
})
