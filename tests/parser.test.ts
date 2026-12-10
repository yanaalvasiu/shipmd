import { describe, it, expect } from 'vitest'
import { parse } from '../src/core/parser.ts'
import { SAMPLE_LOG } from '../src/core/samples.ts'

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
