# shipmd

Turn a git log into grouped Markdown release notes, in the browser, from the command line, or through an agent skill.

## Features

- Accepts full `git log` output, `--oneline` output, PR titles or any pasted list.
- Groups entries by Conventional Commit type, with verb-based fallbacks for plain messages.
- Strips hashes, bullets, trailers and merge commits; extracts `#123` refs.
- Merges duplicate entries and filters dependency-bot bumps.
- Links refs and adds a "Full Changelog" compare link when given a GitHub repo.
- Deterministic: the same input and options always give the same output.

## Web UI

Paste a log into the Raw commits box; the release notes appear above it and update as you type. "Load sample" fills in an example. Advanced options set the version, previous tag, GitHub `owner/repo`, date and the filters. Switch between a styled preview and raw Markdown, then copy the Markdown, copy self-contained HTML, copy an embed snippet, or download a `.md` file.

```sh
npm install
npm run dev
```

## CLI

Requires Node 22+. The CLI reads a file or stdin and writes Markdown to stdout. The npm package is `shipmd-cli`; it installs a `shipmd` command (`npm i -g shipmd-cli`), or run it without installing via `npx shipmd-cli`.

```sh
git log v1.3.0..HEAD --oneline | npx shipmd-cli --version v1.4.0 --prev v1.3.0 --repo owner/repo
```

```sh
# from a file, with a date, keeping chores
shipmd log.txt --version v1.4.0 --date 2026-12-10 --show-chores

# full log without merge commits, scopes removed
git log v1.3.0..HEAD --no-merges | npx shipmd-cli --strip-scopes
```

From a clone, run `npm run build:cli` first and use `node dist/bin/cli.js` in place of `shipmd`.

### Options

| CLI flag | Option | Default |
| --- | --- | --- |
| `--version <tag>` | `version` | none (no heading) |
| `--prev <tag>` | `previousVersion` | none |
| `--repo <owner/repo>` | `repoSlug` | none (no links) |
| `--date <YYYY-MM-DD>` | `date` | none |
| `--show-chores` | `hideChores: false` | chores hidden |
| `--no-improvements` | `includeImprovements: false` | improvements included |
| `--strip-scopes` | `stripScopes: true` | scopes kept |
| `--no-dedupe` | `deduplicate: false` | duplicates merged |
| `--keep-bots` | `filterBots: false` | bot bumps removed |
| `--format html` | n/a | Markdown |
| `--no-styles` | `styles: false` | styles included with `--format html` |
| `--theme dark\|auto` | `theme` | light |

The compare link at the bottom needs `--repo`, `--version` and `--prev` together.

## Use it on your own site

Pick whichever fits your site:

**Markdown into your content folder.** Most site generators (Astro, Next.js/MDX, Docusaurus, Hugo, Jekyll) render Markdown, so generate a file per release in CI:

```sh
git log v1.3.0..HEAD --oneline | npx shipmd-cli --version v1.4.0 --prev v1.3.0 --repo owner/repo > src/content/changelog/v1.4.0.md
```

**HTML you can paste anywhere.** `--format html` (or the Copy HTML button) writes a styled release card with its own `<style>` block. Every rule is scoped under `.shipmd`, so it won't touch the rest of your page. Use `--no-styles` if you'd rather style it yourself.

```sh
git log v1.3.0..HEAD --oneline | npx shipmd-cli --format html --version v1.4.0 > release.html
```

Theme it by overriding the variables: `--shipmd-text`, `--shipmd-muted`, `--shipmd-border`, `--shipmd-soft`, `--shipmd-accent`. The card is light by default; pass `--theme dark`, or `--theme auto` to follow the visitor's OS setting.

**Embed with a script tag.** No build step. Load the web component once, then point it at a Markdown file you publish (for example the one CI generates above), or put the Markdown inline. The Copy embed button in the web UI gives you the inline version ready to paste.

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/shipmd-cli@0/dist/src/embed.js"></script>

<shipmd-release src="/changelog/v1.4.0.md"></shipmd-release>

<shipmd-release theme="auto">
  ### Features

  - **ui:** add dark mode (#22)
</shipmd-release>
```

The card renders in a shadow root, so your page's CSS can't break it and its CSS can't leak out. The `--shipmd-*` variables still work for theming. `theme` is `light` (default), `dark` or `auto`. A `src` on another domain needs CORS. The CDN link works once the package is published to npm.

**As a library.** `npm i shipmd-cli`, then:

```ts
import { releaseNotes, parse, format, renderHtml, RELEASE_CSS } from 'shipmd-cli'

const md = releaseNotes(gitLog, { version: 'v1.4.0', previousVersion: 'v1.3.0', repoSlug: 'owner/repo' })
const html = releaseNotes(gitLog, { version: 'v1.4.0', output: 'html', styles: true })
```

`releaseNotes` takes the same options as the CLI (`hideChores`, `includeImprovements`, `stripScopes`, `deduplicate`, `filterBots`, `repoSlug`, `version`, `previousVersion`, `date`) plus `output: 'markdown' | 'html'`, `styles` and `theme`. Types are included. It has no runtime dependencies and runs in Node or the browser.

## Agent skill

`skills/release-notes/SKILL.md` tells a coding agent to run the CLI on your git history instead of writing release notes itself. To install it, copy the folder into your user skills or into a project:

```sh
cp -R skills/release-notes ~/.claude/skills/
# or, for one project
cp -R skills/release-notes /path/to/project/.claude/skills/
```

Then ask the agent for release notes since the last tag.

## How it works

The core in `src/core` has no runtime dependencies and is shared by the web UI and the CLI. A parser turns the input into entries, and a formatter groups and renders them. No network calls, no model calls.

Sections appear in this order, and empty ones are omitted:

1. Breaking Changes: a `!` before the colon, or `BREAKING CHANGE:` anywhere in the message. These appear only here.
2. Features: `feat`, or a message starting with Add, Support, Introduce or Implement.
3. Bug Fixes: `fix`, `revert`, or a message starting with Fix, Resolve, Patch or Prevent.
4. Performance & Refactors: `perf`, `refactor`.
5. Improvements: any other type, and messages that match no verb.
6. Chores & Docs: `chore`, `docs`, `test`, `ci`, `build`, `style`. Hidden by default.

## Development

```sh
npm install
npm run dev        # Astro dev server
npm test           # Vitest
npm run build      # static site into dist/site
npm run build:cli  # compile the CLI into dist/bin
```

## Deploy

The site is static files, so any web server works. These steps assume a Linux VPS with nginx and Node 22+.

First time:

```sh
cd /var/www
sudo git clone <repo-url> shipmd
cd shipmd
npm ci && npm run build
sudo cp deploy/nginx.conf /etc/nginx/sites-available/shipmd
sudo ln -s /etc/nginx/sites-available/shipmd /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

Edit `server_name` in the copied config first. Once the domain points at the server, add HTTPS:

```sh
sudo certbot --nginx -d <your-domain>
```

To update:

```sh
cd /var/www/shipmd && git pull && npm ci && npm run build
```

nginx serves `dist/site` directly, so no reload is needed after a rebuild. The server block is in `deploy/nginx.conf`.

## License

MIT. See `LICENSE`.
