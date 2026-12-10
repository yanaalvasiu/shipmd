import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { parse } from '../core/parser.ts'
import { format, buildPolishPrompt } from '../core/formatter.ts'
import { DEFAULT_OPTIONS } from '../core/types.ts'
import { parseRepoUrl, commitsToLog, fetchTags, fetchCommits, GitHubError, type GhCommit } from '../lib/github.ts'

type Theme = 'light' | 'dark'
type Repo = { owner: string; repo: string }
type Status = { kind: 'idle' | 'loading' | 'ok' } | { kind: 'error'; message: string }

const EXAMPLE_REPO = 'preactjs/preact'

function errorMessage(e: unknown): string {
  if (!(e instanceof GitHubError)) return 'Something went wrong.'
  if (e.kind === 'not_found') return 'Repo not found or private.'
  if (e.kind === 'network') return 'Network error. Check your connection.'
  if (e.kind === 'rate_limit') {
    const t = e.resetAt
    const pad = (n: number) => String(n).padStart(2, '0')
    return `GitHub rate limit reached. Try again after ${t ? `${pad(t.getHours())}:${pad(t.getMinutes())}` : 'a while'}.`
  }
  return `${e.message}.`
}

// Previous tag defaults to the one right after New (all tags when New is HEAD).
function defaultPrev(tags: string[], next: string): string {
  return next === 'HEAD' ? (tags[0] ?? '') : (tags[tags.indexOf(next) + 1] ?? '')
}

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function ReleaseBuilder() {
  const [repoInput, setRepoInput] = useState('')
  const [repo, setRepo] = useState<Repo | null>(null)
  const [tags, setTags] = useState<string[]>([])
  const [next, setNext] = useState('HEAD')
  const [prev, setPrev] = useState('')
  const [commits, setCommits] = useState<GhCommit[] | null>(null)
  const [status, setStatus] = useState<Status>({ kind: 'idle' })
  const requestId = useRef(0)
  const [hideChores, setHideChores] = useState(DEFAULT_OPTIONS.hideChores)
  const [stripScopes, setStripScopes] = useState(DEFAULT_OPTIONS.stripScopes)
  const [deduplicate, setDeduplicate] = useState(DEFAULT_OPTIONS.deduplicate)
  const [filterBots, setFilterBots] = useState(DEFAULT_OPTIONS.filterBots)
  const [includeImprovements, setIncludeImprovements] = useState(DEFAULT_OPTIONS.includeImprovements)
  const [date, setDate] = useState('')
  const [theme, setTheme] = useState<Theme>('light')
  const [copied, setCopied] = useState<'md' | 'prompt' | null>(null)

  // Set client-only values after hydration so server and client markup match.
  useEffect(() => {
    setDate(todayLocal())
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  }, [])

  const version = next === 'HEAD' ? '' : next

  const output = useMemo(
    () =>
      commits === null || !repo
        ? '_Enter a GitHub repo to generate release notes._'
        : format(parse(commitsToLog(commits)), {
            hideChores,
            stripScopes,
            deduplicate,
            filterBots,
            includeImprovements,
            version: version || undefined,
            previousVersion: prev || undefined,
            repoSlug: `${repo.owner}/${repo.repo}`,
            date: date || undefined,
          }),
    [commits, repo, hideChores, stripScopes, deduplicate, filterBots, includeImprovements, version, prev, date],
  )

  // Each fetch takes a new id; a response is applied only if no later fetch started.
  async function loadCommits(r: Repo, nextRef: string, prevRef: string) {
    const id = ++requestId.current
    setStatus({ kind: 'loading' })
    try {
      const list = await fetchCommits(r.owner, r.repo, prevRef ? { prev: prevRef, next: nextRef } : { next: nextRef })
      if (id !== requestId.current) return
      setCommits(list)
      const newest = list.map((c) => c.commit.committer?.date ?? '').sort().pop()
      if (newest) setDate(newest.slice(0, 10))
      setStatus({ kind: 'ok' })
    } catch (e) {
      if (id === requestId.current) setStatus({ kind: 'error', message: errorMessage(e) })
    }
  }

  async function loadRepo(input: string) {
    const r = parseRepoUrl(input)
    if (!r) {
      requestId.current++
      setStatus({ kind: 'error', message: 'Enter a GitHub repo like owner/repo.' })
      return
    }
    const id = ++requestId.current
    setStatus({ kind: 'loading' })
    try {
      const list = await fetchTags(r.owner, r.repo)
      if (id !== requestId.current) return
      const n = list[0] ?? 'HEAD'
      const p = defaultPrev(list, n)
      setRepo(r)
      setTags(list)
      setNext(n)
      setPrev(p)
      setCommits(null)
      await loadCommits(r, n, p)
    } catch (e) {
      if (id === requestId.current) setStatus({ kind: 'error', message: errorMessage(e) })
    }
  }

  function tryExample() {
    setRepoInput(EXAMPLE_REPO)
    loadRepo(EXAMPLE_REPO)
  }

  function changeNext(n: string) {
    const p = defaultPrev(tags, n)
    setNext(n)
    setPrev(p)
    if (repo) loadCommits(repo, n, p)
  }

  function changePrev(p: string) {
    setPrev(p)
    if (repo) loadCommits(repo, next, p)
  }

  const prevOptions = next === 'HEAD' ? tags : tags.slice(tags.indexOf(next) + 1)
  const statusText =
    status.kind === 'loading'
      ? 'Fetching…'
      : status.kind === 'error'
        ? status.message
        : status.kind === 'ok' && commits
          ? `${commits.length} commits · ${prev ? `${prev}…` : ''}${next}`
          : ''

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try {
      localStorage.theme = next
    } catch {}
    setTheme(next)
  }

  async function copy(kind: 'md' | 'prompt') {
    try {
      await navigator.clipboard.writeText(kind === 'md' ? output : buildPolishPrompt(output))
      setCopied(kind)
      setTimeout(() => setCopied(null), 1500)
    } catch {}
  }

  function download() {
    const blob = new Blob([output], { type: 'text/markdown' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `release-notes-${version || date || "draft"}.md`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const pill = (label: string, value: boolean, set: (v: boolean) => void) => (
    <button type="button" class="pill" aria-pressed={value} onClick={() => set(!value)}>
      {label}
    </button>
  )

  const icon = (d: string, size = 16) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )

  return (
    <div class="wrap">
      <header class="header">
        <div class="brand">
          <img src="/logo.png" width="28" height="28" alt="" />
          shipmd
        </div>
        <div class="toolbar">
          <button
            type="button"
            class="icon-btn"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title="Toggle theme"
          >
            {theme === 'dark'
              ? icon('M12 3v2M12 19v2M5 5l1.5 1.5M17.5 17.5 19 19M3 12h2M19 12h2M5 19l1.5-1.5M17.5 6.5 19 5M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z')
              : icon('M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z')}
          </button>
        </div>
      </header>

      <section class="hero">
        <h1>
          Release notes, formatted. <span>Point at a GitHub repo, get clean Markdown you can ship.</span>
        </h1>
        <div class="meta">
          <span>{icon('M20 6 9 17l-5-5', 14)}deterministic</span>
          <span>{icon('M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5', 14)}conventional commits</span>
          <span>{icon('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 14)}runs in your browser</span>
        </div>
        <button type="button" class="link-btn" onClick={tryExample}>
          Try an example {icon('M12 5v14M19 12l-7 7-7-7', 14)}
        </button>
      </section>

      <main class="grid">
        <section class="col">
          <div class="section-head">
            <label class="eyebrow" for="repo-input">
              Repository
            </label>
          </div>
          <form
            class="repo-form"
            onSubmit={(e) => {
              e.preventDefault()
              loadRepo(repoInput)
            }}
          >
            <input
              id="repo-input"
              type="text"
              value={repoInput}
              placeholder="github.com/owner/repo"
              spellcheck={false}
              autocomplete="off"
              onInput={(e) => setRepoInput(e.currentTarget.value)}
            />
            <button type="submit" class="btn primary">
              Fetch
            </button>
          </form>
          {repo && (
            <div class="fields">
              <label class="field">
                New
                <select value={next} onChange={(e) => changeNext(e.currentTarget.value)}>
                  {tags.map((t) => (
                    <option value={t}>{t}</option>
                  ))}
                  <option value="HEAD">HEAD (unreleased)</option>
                </select>
              </label>
              <label class="field">
                Previous
                <select value={prev} onChange={(e) => changePrev(e.currentTarget.value)}>
                  {prevOptions.map((t) => (
                    <option value={t}>{t}</option>
                  ))}
                  <option value="">— none —</option>
                </select>
              </label>
            </div>
          )}
          <p class={`status${status.kind === 'error' ? ' error' : ''}`} role="status">
            {statusText}
          </p>
          <div class="pills" role="group" aria-label="Options">
            {pill('Hide chores/CI', hideChores, setHideChores)}
            {pill('Strip scopes', stripScopes, setStripScopes)}
            {pill('Deduplicate', deduplicate, setDeduplicate)}
          </div>
          <details>
            <summary>{icon('m9 18 6-6-6-6', 14)}Advanced options</summary>
            <div class="fields">
              <label class="field">
                Date
                <input type="date" value={date} onInput={(e) => setDate(e.currentTarget.value)} />
              </label>
              <label class="check">
                <input type="checkbox" checked={filterBots} onChange={(e) => setFilterBots(e.currentTarget.checked)} />
                Filter bot bumps
              </label>
              <label class="check">
                <input
                  type="checkbox"
                  checked={includeImprovements}
                  onChange={(e) => setIncludeImprovements(e.currentTarget.checked)}
                />
                Include improvements
              </label>
            </div>
          </details>
        </section>

        <section class="col" aria-label="Release notes output">
          <div class="section-head">
            <span class="eyebrow">Preview release.md</span>
            <div class="actions">
              <button type="button" class="btn primary" onClick={() => copy('md')}>
                {copied === 'md' ? 'Copied' : 'Copy Markdown'}
              </button>
              <button type="button" class="btn" onClick={() => copy('prompt')}>
                {copied === 'prompt' ? 'Copied' : 'Copy AI Polish Prompt'}
              </button>
              <button type="button" class="btn" onClick={download}>
                {icon('M12 3v12M7 10l5 5 5-5M5 21h14', 14)}Download .md
              </button>
            </div>
          </div>
          <pre aria-live="polite">{output}</pre>
        </section>
      </main>
    </div>
  )
}
