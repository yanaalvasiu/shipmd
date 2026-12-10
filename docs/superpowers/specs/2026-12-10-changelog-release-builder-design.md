# changelog-release-builder — Design

Date: 2026-12-10
Status: Draft, awaiting approval

## Intent

An open-source, zero-backend tool that turns raw commit logs or PR titles into clean, grouped Markdown release notes. One deterministic TypeScript engine powers three targets: a web UI, an npm CLI, and an agent skill. No LLM is used for parsing; the UI only offers a copyable "AI polish" prompt.

## Goals

- Deterministic parsing, filtering, dedupe and formatting in pure TS (`src/core/`), zero runtime deps.
- The web UI, the CLI and the skill all call the same `src/core/` engine.
- A fast, minimal UI with progressive disclosure (advanced options in a `<details>` drawer).

## Non-goals

- No backend or accounts. The only network calls are browser-side requests to the public GitHub REST API (web UI only; `src/core/` stays offline).
- No LLM calls anywhere in the code.
- No tag detection in the CLI; the CLI user supplies versions. The web UI lists tags from GitHub.
- No private repos or tokens in the web UI.

## Anti-goals

- Silently losing a change line or a `#ref`.
- The core reading the clock or environment (breaks determinism).

## Stack (decided)

| Layer | Choice |
|---|---|
| Site | Astro, static output |
| Island | Preact (`@astrojs/preact`), `client:load` |
| Styling | Plain CSS custom properties in `src/styles/global.css` |
| Core | Pure TS, zero runtime deps |
| CLI | `node:util` `parseArgs`; `tsc` build to `dist/`; published to npm with a `bin` entry |
| Tests | Vitest |
| Package manager | npm |
| Hosting | User's Contabo Linux VPS, existing nginx serves static `dist/` |
| Deploy | Claude pushes to git; user runs `git pull && npm ci && npm run build` on the VPS (Node 22+) |
| Domain | None yet; placeholder in `astro.config.mjs` and the nginx block |

### Approaches considered

- **Island:** Preact (picked, ~4 KB) vs React (~45 KB, no need for React-only libs).
- **CLI delivery:** npm publish with build step (picked; Node refuses to type-strip `.ts` inside `node_modules`) vs repo-only `node bin/cli.ts`.
- **Hosting:** static files behind existing nginx (picked) vs Caddy, Docker, or an Astro Node adapter (rejected: no backend, so a running process adds only cost).

## Directory structure

As specified by the user, plus `dist/` (build output, gitignored), `deploy/nginx.conf` (example server block) and this `docs/` folder.

```
src/core/{types,parser,formatter,samples}.ts
src/components/ReleaseBuilder.tsx
src/layouts/BaseLayout.astro
src/pages/index.astro
src/styles/global.css
bin/cli.ts
skills/release-notes/SKILL.md
tests/parser.test.ts
astro.config.mjs  package.json  tsconfig.json  README.md
```

## Core engine

### Types (`types.ts`)

- `Section`: `breaking | features | fixes | perf | improvements | chores`.
- `Entry`: `{ section, type?, scope?, summary, refs: string[], breaking: boolean, raw: string }`.
- `FormatOptions`: `hideChores=true`, `includeImprovements=true`, `stripScopes=false`, `deduplicate=true`, `filterBots=true`, `repoSlug?`, `version?`, `previousVersion?`, `date?`.

### Parser (`parser.ts`) — `parse(input: string): Entry[]`

Input detection, line by line:

1. **Full `git log`:** `commit <sha>` starts a block; `Author:`, `Date:` and `Merge:` lines are skipped. The first indented line is the subject (one entry). In the body, only `BREAKING CHANGE:` (marks the entry breaking) and `#refs` (added to the entry) are kept. Body bullet lines (`* feat: …`, `- fix: …`) become their own entries, which covers squash merges.
2. **Flat text** (`--oneline`, PR titles, pasted lists): each non-empty line is one entry.

Cleanup per line:
- Strip a leading hash (`^[0-9a-f]{7,40}\b`) and bullet markers (`- `, `* `).
- Drop trailers: `Co-authored-by:`, `Signed-off-by:`.
- Drop merge commits: `Merge pull request #…`, `Merge branch …`.
- Mark bot bumps (`dependabot`, `renovate`, `chore(deps)`); the formatter drops them when `filterBots` is on.
- Extract `#123` refs (including `(#123)`) into `refs` and remove them from the summary.

Classification:
- Conventional `type(scope)!: summary`. A `!` before the colon or `BREAKING CHANGE:` anywhere makes it `breaking`.
- `feat` → features. `fix` → fixes. `perf`, `refactor` → perf. `chore`, `docs`, `test`, `ci`, `build`, `style` → chores. `revert` → fixes. Other types → improvements.
- Non-conventional: first word `Add|Support|Introduce|Implement` → features; `Fix|Resolve|Patch|Prevent` → fixes; anything else → improvements.
- Breaking entries render only under Breaking Changes.

### Formatter (`formatter.ts`) — `format(entries, options): string`

- Dedupe key: summary lowercased with type, scope, refs and punctuation removed. Duplicates merge refs in first-seen order.
- Section order: Breaking Changes, Features, Bug Fixes, Performance & Refactors, Improvements, Chores & Docs. Empty sections are omitted. `hideChores` drops Chores & Docs. `includeImprovements` toggles Improvements.
- Entry line: `- **scope:** summary (#12, #15)`, or `- summary (#12)` when there is no scope or `stripScopes` is on.
- With `repoSlug`, refs become `[#123](https://github.com/owner/repo/pull/123)`.
- Heading: `## v1.4.0 (2026-12-10)` when a version is given. The date appears only if given. No version means no heading.
- Footer: `**Full Changelog**: https://github.com/owner/repo/compare/prev...next` only when `repoSlug`, `version` and `previousVersion` are all set.
- No input, or nothing left after filtering → a short "_No notable changes._" line.

### Samples (`samples.ts`)

A realistic mixed log (oneline, conventional, breaking, merges, bot bumps, trailers, duplicates) for "Load Sample Log" and tests.

## CLI (`bin/cli.ts`)

```
changelog-release-builder [file] [--version v1.4.0] [--prev v1.3.0] [--repo owner/repo]
  [--date YYYY-MM-DD] [--show-chores] [--no-improvements] [--strip-scopes]
  [--no-dedupe] [--keep-bots]
```
Reads the file or stdin, writes Markdown to stdout. Example: `git log v1.3.0..HEAD --oneline | npx changelog-release-builder --version v1.4.0 --prev v1.3.0 --repo owner/repo`. Exits 1 with a usage message on bad flags.

## Agent skill (`skills/release-notes/SKILL.md`)

Tells the agent to run `git log <prev>..HEAD`, pipe it into `npx changelog-release-builder` with the right flags, and return the output. The agent must not parse or regroup commits itself; it may offer an optional wording polish afterwards.

## Web UI

- `BaseLayout.astro`: inline `<head>` script reads `localStorage.theme` (falling back to `prefers-color-scheme`) and sets `data-theme` before the page draws.
- `global.css`: color tokens on `:root[data-theme=light|dark]` with the exact hex values from the spec; system font for UI, monospace for the textarea and output.
- Header: SVG brand mark, title `changelog-release-builder`, "Load Sample Log" button, theme toggle.
- Two columns on desktop, stacked below ~900px.
  - Left: monospace textarea; pills `Hide chores/CI`, `Strip scopes`, `Deduplicate`; `<details>` "Advanced Options" with Version tag, Previous tag, GitHub owner/repo, Date (default today), Filter bot bumps, Include improvements.
  - Right: live Markdown output (rendered as raw Markdown in a `<pre>`), buttons Copy Markdown, Copy AI Polish Prompt, Download `.md` (`release-notes-<version|date>.md`).
- The AI polish prompt is the Markdown plus fixed instructions: keep every item and ref, don't invent changes, tighten wording only.
- Output recomputes on every input change; the core is fast enough without debounce for normal logs.

## Testing

`tests/parser.test.ts` (Vitest) covers: hash and bullet stripping, trailer and merge removal, bot filtering, ref extraction, `!:` and `BREAKING CHANGE:`, verb heuristics, full `git log` and squash body bullets, dedupe with ref merge, scope rendering, repo links and footer, and option defaults.

## Deploy

`deploy/nginx.conf`: an example server block with `root /var/www/changelog-release-builder/dist;` and a placeholder `server_name`. README documents: clone on the VPS, `npm ci && npm run build`, symlink/point nginx at `dist/`, `certbot --nginx` once a domain exists.

## Left to the builder

- Exact verb lists beyond those named, pill styling, brand mark design, copy-feedback UI.
- npm name availability check before first publish; fall back to a scoped name if it's taken.

## Amendment 2026-12-10: GitHub repo mode (web UI)

User-approved change. The web UI no longer has a paste textarea. Instead:

- Repo field + Fetch button. Accepts `https://github.com/o/r`, `github.com/o/r`, `o/r`, `.git` suffix, extra path segments.
- Fetch: `GET https://api.github.com/repos/{o}/{r}/tags?per_page=100` → two selects, New (default latest tag; also "HEAD (unreleased)") and Previous (default the tag before New).
- Commits: `GET /repos/{o}/{r}/compare/{prev}...{new}?per_page=100&page=N`, paginate, cap 1000 commits. No tags → `GET /repos/{o}/{r}/commits?per_page=100` (default branch).
- Commits are converted to `git log` text (`commit <sha>` + indented message) and run through `parse()` → `format()`.
- Auto-filled: repoSlug, version (new tag; omitted for HEAD), previousVersion, date (newest commit's committer date, editable).
- Inline errors: 404 not found/private, 403 rate limit with reset time from `X-RateLimit-Reset`, network failure.
- "Load Sample Log" becomes "Try an example" (fills `preactjs/preact` and fetches).
- Code lives in `src/lib/github.ts`; CLI and skill unchanged.
