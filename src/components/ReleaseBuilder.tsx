import { useEffect, useMemo, useState } from 'preact/hooks'
import { parse } from '../core/parser.ts'
import { format, buildPolishPrompt } from '../core/formatter.ts'
import { DEFAULT_OPTIONS } from '../core/types.ts'
import { SAMPLE_LOG } from '../core/samples.ts'
import { renderMarkdown } from './renderMarkdown.ts'

type Theme = 'light' | 'dark'

function todayLocal(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export default function ReleaseBuilder() {
  const [text, setText] = useState('')
  const [hideChores, setHideChores] = useState(DEFAULT_OPTIONS.hideChores)
  const [stripScopes, setStripScopes] = useState(DEFAULT_OPTIONS.stripScopes)
  const [deduplicate, setDeduplicate] = useState(DEFAULT_OPTIONS.deduplicate)
  const [filterBots, setFilterBots] = useState(DEFAULT_OPTIONS.filterBots)
  const [includeImprovements, setIncludeImprovements] = useState(DEFAULT_OPTIONS.includeImprovements)
  const [version, setVersion] = useState('')
  const [previousVersion, setPreviousVersion] = useState('')
  const [repoSlug, setRepoSlug] = useState('')
  const [date, setDate] = useState('')
  const [view, setView] = useState<'preview' | 'markdown'>('preview')
  const [theme, setTheme] = useState<Theme>('light')
  const [copied, setCopied] = useState<'md' | 'prompt' | null>(null)

  // Set client-only values after hydration so server and client markup match.
  useEffect(() => {
    setDate(todayLocal())
    setTheme(document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
  }, [])

  const output = useMemo(
    () =>
      format(parse(text), {
        hideChores,
        stripScopes,
        deduplicate,
        filterBots,
        includeImprovements,
        version: version.trim() || undefined,
        previousVersion: previousVersion.trim() || undefined,
        repoSlug: repoSlug.trim() || undefined,
        date: date || undefined,
      }),
    [text, hideChores, stripScopes, deduplicate, filterBots, includeImprovements, version, previousVersion, repoSlug, date],
  )

  const html = useMemo(() => renderMarkdown(output), [output])
  const changeCount = output.split('\n').filter((l) => l.startsWith('- ')).length
  const lineCount = text.split('\n').filter((l) => l.trim()).length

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
    a.download = `release-notes-${version.trim() || date || "draft"}.md`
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
          Release notes, formatted. <span>Paste your commits, get clean Markdown you can ship.</span>
        </h1>
        <div class="meta">
          <span>{icon('M20 6 9 17l-5-5', 14)}deterministic</span>
          <span>{icon('M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5', 14)}conventional commits</span>
          <span>{icon('M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 14)}runs in your browser</span>
        </div>
        <button type="button" class="link-btn" onClick={() => setText(SAMPLE_LOG)}>
          Load sample log {icon('M12 5v14M19 12l-7 7-7-7', 14)}
        </button>
      </section>

      <main class="grid">
        <section class="col">
          <div class="card">
            <div class="card-head">
              <label class="eyebrow" for="log-input">
                Raw commits
              </label>
              <div class="head-actions">
                {lineCount > 0 && <span class="count">{lineCount} lines</span>}
                {text ? (
                  <button type="button" class="ghost" onClick={() => setText('')}>
                    Clear
                  </button>
                ) : (
                  <button type="button" class="ghost" onClick={() => setText(SAMPLE_LOG)}>
                    Load sample
                  </button>
                )}
              </div>
            </div>
            <textarea
              id="log-input"
              value={text}
              onInput={(e) => setText(e.currentTarget.value)}
              spellcheck={false}
              placeholder={'Paste git log --oneline v1.1.0..HEAD\n\na1b2c3d feat(auth): add SSO login (#12)'}
            />
            <div class="card-foot">
              <div class="pills" role="group" aria-label="Options">
                {pill('Hide chores/CI', hideChores, setHideChores)}
                {pill('Strip scopes', stripScopes, setStripScopes)}
                {pill('Deduplicate', deduplicate, setDeduplicate)}
              </div>
            </div>
          </div>
          <details>
            <summary>{icon('m9 18 6-6-6-6', 14)}Advanced options</summary>
            <div class="fields">
              <label class="field">
                Version tag
                <input type="text" value={version} placeholder="v1.2.0" onInput={(e) => setVersion(e.currentTarget.value)} />
              </label>
              <label class="field">
                Previous tag
                <input
                  type="text"
                  value={previousVersion}
                  placeholder="v1.1.0"
                  onInput={(e) => setPreviousVersion(e.currentTarget.value)}
                />
              </label>
              <label class="field">
                GitHub owner/repo
                <input type="text" value={repoSlug} placeholder="owner/repo" onInput={(e) => setRepoSlug(e.currentTarget.value)} />
              </label>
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
          <div class="card">
            <div class="card-head">
              <span class="eyebrow">release.md</span>
              <div class="segmented" role="group" aria-label="Output view">
                <button type="button" aria-pressed={view === 'preview'} onClick={() => setView('preview')}>
                  Preview
                </button>
                <button type="button" aria-pressed={view === 'markdown'} onClick={() => setView('markdown')}>
                  Markdown
                </button>
              </div>
            </div>
            {!text.trim() ? (
              <div class="empty">
                <div class="empty-icon">{icon('M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6M8 13h8M8 17h5', 22)}</div>
                <p>Paste commits on the left to see release notes here.</p>
                <button type="button" class="btn" onClick={() => setText(SAMPLE_LOG)}>
                  Try the sample log
                </button>
              </div>
            ) : view === 'preview' ? (
              <div class="rendered" aria-live="polite" dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <pre aria-live="polite">{output}</pre>
            )}
            <div class="card-foot">
              <span class="count">
                {changeCount} {changeCount === 1 ? 'change' : 'changes'}
              </span>
              <div class="actions">
                <button type="button" class="btn primary" onClick={() => copy('md')}>
                  {copied === 'md' ? 'Copied' : 'Copy Markdown'}
                </button>
                <button type="button" class="btn" onClick={() => copy('prompt')}>
                  {copied === 'prompt' ? 'Copied' : 'Copy AI Polish Prompt'}
                </button>
                <button type="button" class="btn" onClick={download} aria-label="Download .md" title="Download .md">
                  {icon('M12 3v12M7 10l5 5 5-5M5 21h14', 14)}.md
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  )
}
