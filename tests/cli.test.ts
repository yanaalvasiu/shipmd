import { execFileSync } from 'node:child_process'
import { describe, expect, it } from 'vitest'
import { run } from '../bin/cli.ts'

describe('cli run', () => {
  it('maps version/prev/repo/date flags', () => {
    const r = run(['--version', 'v1.4.0', '--prev', 'v1.3.0', '--repo', 'o/r', '--date', '2026-12-10'], 'fix: a')
    expect(r.code).toBe(0)
    expect(r.out).toContain('compare/v1.3.0...v1.4.0')
  })
  it('--show-chores shows chores', () => {
    expect(run(['--show-chores'], 'chore: x').out).toContain('Chores & Docs')
    expect(run([], 'chore: x').out).not.toContain('Chores & Docs')
  })
  it('--strip-scopes, --no-dedupe, --keep-bots, --no-improvements accepted', () => {
    expect(run(['--strip-scopes'], 'feat(ui): x').out).not.toContain('ui')
    expect(run(['--no-dedupe', '--keep-bots', '--no-improvements'], 'feat: x').code).toBe(0)
  })
  it('bad flag gives usage on err, code 1', () => {
    const r = run(['--bogus'], '')
    expect(r.code).toBe(1)
    expect(r.err).toContain('Usage')
  })
  it('help goes to stdout, code 0', () => {
    const r = run(['--help'], '')
    expect(r.code).toBe(0)
    expect(r.out).toContain('Usage')
  })
})

describe('cli main', () => {
  it('value flags work end-to-end via stdin', () => {
    const out = execFileSync(
      'node',
      ['bin/cli.ts', '--version', 'v1.4.0', '--prev', 'v1.3.0', '--repo', 'o/r', '--date', '2026-12-10'],
      { input: 'fix: a', encoding: 'utf8' },
    )
    expect(out).toContain('compare/v1.3.0...v1.4.0')
  })
})
