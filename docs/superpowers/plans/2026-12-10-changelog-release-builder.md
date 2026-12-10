# changelog-release-builder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship a deterministic commit-log → Markdown release notes engine with an Astro/Preact web UI, an npm CLI and an agent skill, all sharing `src/core/`.

**Architecture:** Pure TS core (`parse` → `Entry[]`, `format` → Markdown). The CLI and the Preact island both import the core directly. The skill shells out to the CLI.

**Tech Stack:** Astro (static), Preact, TypeScript, Vitest, npm, nginx on VPS.

**Spec:** `docs/superpowers/specs/2026-12-10-changelog-release-builder-design.md`

## Global Constraints

- `src/core/` has zero runtime dependencies and never reads `Date`, `process` or the environment.
- No LLM calls anywhere.
- Light: bg `#F5F4F0`, surface `#FFFFFF`, border `#E2E0D8`, text `#141414`, muted `#666560`, accent `#F95722`.
- Dark: bg `#111111`, surface `#191919`, border `#2A2A2A`, text `#F4F4F2`, muted `#9A9892`, accent `#F95722`.
- Option defaults: `hideChores=true`, `includeImprovements=true`, `stripScopes=false`, `deduplicate=true`, `filterBots=true`.
- Section titles verbatim: `Breaking Changes`, `Features`, `Bug Fixes`, `Performance & Refactors`, `Improvements`, `Chores & Docs`.
- Node 22+ for build and CLI.

## Review Focus

1. CRLF line endings (Windows paste) → parse identically to LF.
2. A line that is only a hash or only whitespace → no entry.
3. Duplicate subjects whose refs differ only in formatting (`(#12)` vs `#12`) → one entry, ref `#12` once.
4. `repoSlug` given but no `previousVersion` → no footer, refs still linked.
5. A `feat(api)!:` subject plus a body with `BREAKING CHANGE:` → one breaking entry, not two.

---

### Task 1: Scaffold + types + parser

**Files:**
- Create: `package.json`, `tsconfig.json`, `astro.config.mjs`, `.gitignore`, `src/core/types.ts`, `src/core/parser.ts`, `src/core/samples.ts`
- Test: `tests/parser.test.ts`

**Interfaces:**
- Produces:
  - `type Section = 'breaking' | 'features' | 'fixes' | 'perf' | 'improvements' | 'chores'`
  - `interface Entry { section: Section; type?: string; scope?: string; summary: string; refs: string[]; breaking: boolean; bot: boolean; raw: string }`
  - `interface FormatOptions { hideChores?: boolean; includeImprovements?: boolean; stripScopes?: boolean; deduplicate?: boolean; filterBots?: boolean; repoSlug?: string; version?: string; previousVersion?: string; date?: string }`
  - `export const DEFAULT_OPTIONS: Required<Pick<FormatOptions,'hideChores'|'includeImprovements'|'stripScopes'|'deduplicate'|'filterBots'>>`
  - `parse(input: string): Entry[]`
  - `SAMPLE_LOG: string`

- [ ] **Step 1: Scaffold.** `package.json` with `"type": "module"`, `bin: { "changelog-release-builder": "dist/bin/cli.js" }`, `files: ["dist/bin","dist/src/core","skills"]`, scripts `dev`, `build` (`astro build`), `build:cli` (`tsc -p tsconfig.cli.json`), `test` (`vitest run`), `prepublishOnly` (`npm run build:cli`). Dev deps: `astro`, `@astrojs/preact`, `preact`, `typescript`, `vitest`, `@types/node`. Astro writes to `dist/site` (`outDir`) so it never clashes with the CLI build in `dist/bin`. `astro.config.mjs`: `site: 'https://example.com' // TODO: set domain`, `outDir: './dist/site'`, preact integration. `tsconfig.cli.json` compiles `bin/` + `src/core/` to `dist/` with `rewriteRelativeImportExtensions`. Run `npm install`.

- [ ] **Step 2: Write failing tests** in `tests/parser.test.ts`:

```ts
expect(parse('a1b2c3d feat(auth): add SSO (#12)')[0]).toMatchObject({ section: 'features', scope: 'auth', summary: 'add SSO', refs: ['#12'] })
expect(parse('- fix: crash on empty\n* docs: readme').map(e => e.section)).toEqual(['fixes', 'chores'])
expect(parse('Merge pull request #9 from x/y\nMerge branch main\nCo-authored-by: A <a@b>')).toEqual([])
expect(parse('chore(deps): bump vite from 5 to 6')[0].bot).toBe(true)
expect(parse('Bump lodash (dependabot)')[0].bot).toBe(true)
expect(parse('feat(api)!: drop v1')[0]).toMatchObject({ section: 'breaking', breaking: true })
expect(parse('Add dark mode\nResolve race\nUpdate README').map(e => e.section)).toEqual(['features', 'fixes', 'improvements'])
expect(parse('revert: undo x')[0].section).toBe('fixes')
expect(parse('i18n: add fr')[0].section).toBe('improvements')
// full git log: subject, BREAKING CHANGE body, squash bullets, CRLF
const log = 'commit ' + 'a'.repeat(40) + '\r\nAuthor: A <a@b>\r\nDate:   Mon\r\n\r\n    feat(api)!: new auth (#5)\r\n\r\n    BREAKING CHANGE: tokens rotate\r\n    * fix: typo in login\r\n'
expect(parse(log).map(e => [e.section, e.summary])).toEqual([['breaking', 'new auth'], ['fixes', 'typo in login']])
expect(parse('abc1234\n   \n')).toEqual([])
```

- [ ] **Step 3: Run** `npm test` → FAIL (`parse` not defined).
- [ ] **Step 4: Implement** `types.ts`, `parser.ts`, `samples.ts` per the spec's Parser section. Normalize `\r\n` → `\n` first. `SAMPLE_LOG` mixes oneline, conventional, breaking, merges, bot bumps, trailers and a duplicate.
- [ ] **Step 5: Run** `npm test` → PASS.
- [ ] **Step 6: Commit** `feat(core): parser and types`.

### Task 2: Formatter

**Files:** Create `src/core/formatter.ts`; Test: `tests/parser.test.ts` (new `describe('format')`).

**Interfaces:**
- Consumes: `Entry`, `FormatOptions`, `DEFAULT_OPTIONS`, `parse` (Task 1).
- Produces: `format(entries: Entry[], options?: FormatOptions): string`; `buildPolishPrompt(markdown: string): string`.

- [ ] **Step 1: Write failing tests:**

```ts
const md = (s: string, o: FormatOptions = {}) => format(parse(s), o)
expect(md('feat(ui): x (#1)\nfeat(ui): X #2')).toBe('### Features\n\n- **ui:** x (#1, #2)\n')
expect(md('feat(ui): x', { stripScopes: true })).toContain('- x\n')
expect(md('chore: tidy')).toBe('_No notable changes._\n')
expect(md('chore: tidy', { hideChores: false })).toContain('### Chores & Docs')
expect(md('Update README', { includeImprovements: false })).toBe('_No notable changes._\n')
expect(md('chore(deps): bump a', { hideChores: false })).toBe('_No notable changes._\n')
expect(md('fix: a (#3)', { repoSlug: 'o/r' })).toContain('[#3](https://github.com/o/r/pull/3)')
expect(md('fix: a', { repoSlug: 'o/r', version: 'v1.4.0' })).not.toContain('Full Changelog')
expect(md('fix: a', { repoSlug: 'o/r', version: 'v1.4.0', previousVersion: 'v1.3.0', date: '2026-12-10' }))
  .toBe('## v1.4.0 (2026-12-10)\n\n### Bug Fixes\n\n- a\n\n**Full Changelog**: https://github.com/o/r/compare/v1.3.0...v1.4.0\n')
expect(md('feat!: a\nfix: b').indexOf('Breaking Changes')).toBeLessThan(md('feat!: a\nfix: b').indexOf('Bug Fixes'))
expect(buildPolishPrompt('- a')).toContain('- a')
```

- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** per the spec's Formatter section. Dedupe key: `summary.toLowerCase().replace(/[^\p{L}\p{N} ]/gu,'').trim()` within the same section. Sections are joined by a blank line; output ends with one `\n`. Polish prompt instructions: keep every item and ref, invent nothing, tighten wording only, return Markdown.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(core): formatter`.

### Task 3: CLI

**Files:** Create `bin/cli.ts`, `tsconfig.cli.json` (if not done in Task 1); Test: `tests/cli.test.ts`.

**Interfaces:**
- Consumes: `parse`, `format`.
- Produces: `run(argv: string[], input: string): { code: number; out: string }`, exported for tests; the `main` guard reads the file arg or stdin and calls `run`.

- [ ] **Step 1: Write failing tests:**

```ts
expect(run(['--version','v1.4.0','--prev','v1.3.0','--repo','o/r','--date','2026-12-10'], 'fix: a').out).toContain('compare/v1.3.0...v1.4.0')
expect(run(['--show-chores'], 'chore: x').out).toContain('Chores & Docs')
expect(run(['--bogus'], '').code).toBe(1)
```

- [ ] **Step 2: Run** → FAIL. **Step 3:** Implement with `node:util` `parseArgs`. Flags exactly as in the spec's CLI section, plus `-h/--help`. Bad flag → usage on stderr, code 1. **Step 4:** `npm test` → PASS, then `npm run build:cli && echo "feat: x" | node dist/bin/cli.js` prints `### Features`. **Step 5: Commit** `feat(cli): add CLI`.

### Task 4: Agent skill

**Files:** Create `skills/release-notes/SKILL.md`.

- [ ] **Step 1:** Write frontmatter (`name: release-notes`, a description that triggers on release notes/changelog requests). Body: find the previous tag (`git describe --tags --abbrev=0`), run `git log <prev>..HEAD --no-merges | npx changelog-release-builder --version <v> --prev <prev> --repo <owner/repo>`, return the output verbatim. Never parse or regroup commits by hand; optional wording polish only after showing the raw output.
- [ ] **Step 2:** Verify the command in the skill runs against this repo's log with the locally built CLI.
- [ ] **Step 3: Commit** `docs(skill): release-notes skill`.

### Task 5: Web UI

**Files:** Create `src/layouts/BaseLayout.astro`, `src/pages/index.astro`, `src/styles/global.css`, `src/components/ReleaseBuilder.tsx`.

**Interfaces:** Consumes `parse`, `format`, `buildPolishPrompt`, `DEFAULT_OPTIONS`, `SAMPLE_LOG`.

- [ ] **Step 1:** `BaseLayout.astro`: inline head script (`is:inline`) sets `document.documentElement.dataset.theme` from `localStorage.theme` (in try/catch), else from `prefers-color-scheme`. Imports `global.css`.
- [ ] **Step 2:** `global.css`: tokens on `:root[data-theme=light]` and `:root[data-theme=dark]` with the Global Constraints hex values. Two-column grid, stacking below 900px. Pills, buttons and `<details>` styled. Monospace textarea and output.
- [ ] **Step 3:** `ReleaseBuilder.tsx` (`client:load` from `index.astro`): header (SVG mark, title, Load Sample Log, theme toggle writing `localStorage.theme`). Left: textarea, pills `Hide chores/CI` / `Strip scopes` / `Deduplicate`, `<details>` Advanced Options (Version tag, Previous tag, GitHub owner/repo, Date defaulting to today's local `YYYY-MM-DD`, Filter bot bumps, Include improvements). Right: `<pre>` output computed via `useMemo(() => format(parse(text), opts))`, plus buttons Copy Markdown, Copy AI Polish Prompt and Download `.md` (`release-notes-${version || date}.md`), with brief "Copied" feedback.
- [ ] **Step 4: Verify:** `npm run build` succeeds. `npm run dev`, load sample → grouped output. Toggles change it. Theme persists across reload with no flash. Layout stacks at 375px.
- [ ] **Step 5: Commit** `feat(ui): release builder page`.

### Task 6: Deploy config + README

**Files:** Create `deploy/nginx.conf`, `README.md`.

- [ ] **Step 1:** `deploy/nginx.conf`: `server_name changelog.example.com; # TODO`, `root /var/www/changelog-release-builder/dist/site;`, `try_files $uri $uri/ =404;`, long cache for `/_astro/`.
- [ ] **Step 2:** README: what it is, web/CLI/skill usage with examples, options table with defaults, development commands, VPS deploy (`git pull && npm ci && npm run build`, include nginx block, `certbot --nginx` once a domain exists), MIT license note.
- [ ] **Step 3:** Run `npm test && npm run build && npm run build:cli` → all pass.
- [ ] **Step 4: Commit** `docs: README and nginx config`.
