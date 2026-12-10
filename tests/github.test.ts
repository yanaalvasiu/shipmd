import { describe, it, expect } from 'vitest'
import { parse } from '../src/core/parser.ts'
import { parseRepoUrl, commitsToLog, fetchTags, fetchCommits, GitHubError, type GhCommit } from '../src/lib/github.ts'

const commit = (i: number): GhCommit => ({ sha: String(i).padStart(40, '0'), commit: { message: `fix: c${i}`, committer: null } })

function fakeFetch(responses: { status?: number; body?: unknown; headers?: Record<string, string> }[]) {
  const calls: { url: string; init?: RequestInit }[] = []
  const impl = (async (url: string, init?: RequestInit) => {
    calls.push({ url, init })
    const r = responses[calls.length - 1]
    return new Response(JSON.stringify(r.body ?? null), { status: r.status ?? 200, headers: r.headers })
  }) as unknown as typeof fetch
  return { impl, calls }
}

async function catchErr(p: Promise<unknown>): Promise<GitHubError> {
  try {
    await p
  } catch (e) {
    return e as GitHubError
  }
  throw new Error('expected rejection')
}

describe('parseRepoUrl', () => {
  it('accepts common forms', () => {
    expect(parseRepoUrl('https://github.com/preactjs/preact')).toEqual({ owner: 'preactjs', repo: 'preact' })
    expect(parseRepoUrl('github.com/preactjs/preact.git')).toEqual({ owner: 'preactjs', repo: 'preact' })
    expect(parseRepoUrl('preactjs/preact')).toEqual({ owner: 'preactjs', repo: 'preact' })
    expect(parseRepoUrl('https://github.com/preactjs/preact/tree/main/src')).toEqual({ owner: 'preactjs', repo: 'preact' })
    expect(parseRepoUrl('git@github.com:preactjs/preact.git')).toEqual({ owner: 'preactjs', repo: 'preact' })
  })
  it('rejects others', () => {
    expect(parseRepoUrl('https://gitlab.com/a/b')).toBeNull()
    expect(parseRepoUrl('nonsense')).toBeNull()
  })
})

describe('commitsToLog', () => {
  it('round-trips through parse', () => {
    const log = commitsToLog([
      { sha: 'a'.repeat(40), commit: { message: 'feat(api)!: new auth (#5)\n\nBREAKING CHANGE: rotate', committer: { date: '2026-12-01T00:00:00Z' } } },
      { sha: 'b'.repeat(40), commit: { message: 'Merge pull request #9 from x/y\n\nfix: z', committer: null } },
      { sha: 'c'.repeat(40), commit: { message: 'fix: typo (#7)', committer: null } },
    ])
    expect(parse(log).map((e) => [e.section, e.summary])).toEqual([
      ['breaking', 'new auth'],
      ['fixes', 'typo'],
    ])
  })
})

describe('fetch', () => {
  it('fetchTags returns names and sends Accept header', async () => {
    const f = fakeFetch([{ body: [{ name: 'v2' }, { name: 'v1' }] }])
    expect(await fetchTags('o', 'r', f.impl)).toEqual(['v2', 'v1'])
    expect(f.calls[0].url).toBe('https://api.github.com/repos/o/r/tags?per_page=100')
    expect(new Headers(f.calls[0].init?.headers).get('accept')).toBe('application/vnd.github+json')
  })
  it('404 → not_found', async () => {
    const f = fakeFetch([{ status: 404, body: { message: 'Not Found' } }])
    const e = await catchErr(fetchTags('o', 'r', f.impl))
    expect(e).toBeInstanceOf(GitHubError)
    expect(e.kind).toBe('not_found')
  })
  it('403 with remaining 0 → rate_limit with resetAt', async () => {
    const f = fakeFetch([{ status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1765000000' } }])
    const e = await catchErr(fetchTags('o', 'r', f.impl))
    expect(e.kind).toBe('rate_limit')
    expect(e.resetAt?.getTime()).toBe(1765000000 * 1000)
  })
  it('other non-ok → http; rejection → network', async () => {
    expect((await catchErr(fetchTags('o', 'r', fakeFetch([{ status: 500 }]).impl))).kind).toBe('http')
    const boom = (async () => {
      throw new TypeError('Failed to fetch')
    }) as unknown as typeof fetch
    expect((await catchErr(fetchTags('o', 'r', boom))).kind).toBe('network')
  })
  it('compare paginates until a short page', async () => {
    const f = fakeFetch([
      { body: { commits: Array.from({ length: 100 }, (_, i) => commit(i)) } },
      { body: { commits: Array.from({ length: 3 }, (_, i) => commit(100 + i)) } },
    ])
    const out = await fetchCommits('o', 'r', { prev: 'v1', next: 'v2' }, f.impl)
    expect(out).toHaveLength(103)
    expect(f.calls).toHaveLength(2)
    expect(f.calls[0].url).toContain('compare/v1...v2')
    expect(f.calls[1].url).toContain('page=2')
  })
  it('compare stops at 1000', async () => {
    const page = { body: { commits: Array.from({ length: 100 }, (_, i) => commit(i)) } }
    const f = fakeFetch(Array.from({ length: 12 }, () => page))
    expect(await fetchCommits('o', 'r', { prev: 'v1', next: 'HEAD' }, f.impl)).toHaveLength(1000)
    expect(f.calls).toHaveLength(10)
    expect(f.calls[0].url).toContain('compare/v1...HEAD')
  })
  it('no prev → /commits (sha unless HEAD)', async () => {
    const f = fakeFetch([{ body: [commit(1)] }, { body: [] }, { body: [] }])
    expect(await fetchCommits('o', 'r', { next: 'v2' }, f.impl)).toHaveLength(1)
    await fetchCommits('o', 'r', { next: 'HEAD' }, f.impl)
    await fetchCommits('o', 'r', null, f.impl)
    expect(f.calls.map((c) => c.url)).toEqual([
      'https://api.github.com/repos/o/r/commits?per_page=100&sha=v2',
      'https://api.github.com/repos/o/r/commits?per_page=100',
      'https://api.github.com/repos/o/r/commits?per_page=100',
    ])
  })
})
