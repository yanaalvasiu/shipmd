import { useEffect, useMemo, useState } from 'preact/hooks'
import { parse } from '../core/parser.ts'
import { format, buildPolishPrompt } from '../core/formatter.ts'
import { DEFAULT_OPTIONS } from '../core/types.ts'
import { SAMPLE_LOG } from '../core/samples.ts'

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
    a.download = `release-notes-${version.trim() || date}.md`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 0)
  }

  const pill = (label: string, value: boolean, set: (v: boolean) => void) => (
    <button type="button" class="pill" aria-pressed={value} onClick={() => set(!value)}>
      {label}
    </button>
  )

  return (
    <div class="app">
      <header class="header">
        <div class="brand">
          <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
            <rect width="28" height="28" rx="7" fill="var(--accent)" />
            <path d="M8 9h12M8 14h9M8 19h6" stroke="#fff" stroke-width="2.2" stroke-linecap="round" />
          </svg>
          <h1>changelog-release-builder</h1>
        </div>
        <button type="button" onClick={() => setText(SAMPLE_LOG)}>
          Load Sample Log
        </button>
        <button type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>
          {theme === 'dark' ? 'Light' : 'Dark'}
        </button>
      </header>

      <main class="grid">
        <section class="panel">
          <label class="label" for="log-input">
            Paste your git log (e.g. <code>git log --oneline v1.1.0..HEAD</code>)
          </label>
          <textarea
            id="log-input"
            value={text}
            onInput={(e) => setText(e.currentTarget.value)}
            spellcheck={false}
            placeholder="a1b2c3d feat(auth): add SSO login (#12)"
          />
          <div class="pills" role="group" aria-label="Options">
            {pill('Hide chores/CI', hideChores, setHideChores)}
            {pill('Strip scopes', stripScopes, setStripScopes)}
            {pill('Deduplicate', deduplicate, setDeduplicate)}
          </div>
          <details>
            <summary>Advanced Options</summary>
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

        <section class="panel" aria-label="Release notes output">
          <div class="actions">
            <button type="button" class="primary" onClick={() => copy('md')}>
              {copied === 'md' ? 'Copied' : 'Copy Markdown'}
            </button>
            <button type="button" onClick={() => copy('prompt')}>
              {copied === 'prompt' ? 'Copied' : 'Copy AI Polish Prompt'}
            </button>
            <button type="button" onClick={download}>
              Download .md
            </button>
          </div>
          <pre aria-live="polite">{output}</pre>
        </section>
      </main>
    </div>
  )
}
