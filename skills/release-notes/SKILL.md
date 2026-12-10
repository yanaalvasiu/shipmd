---
name: release-notes
description: Generate grouped Markdown release notes from git history. Use when the user asks to write release notes, a changelog, or "what changed since vX" / "since the last release".
---

# Release notes

Turn git history into release notes with the deterministic `changelog-release-builder` CLI.
Do not parse, group, reword or filter commits yourself.

## Steps

1. Previous tag: `git describe --tags --abbrev=0`.
   If it fails (no tags), ask the user for a starting ref, or use the full log (`git log --no-merges`) and omit `--prev`.
2. New version: ask the user, or infer it if they stated it (e.g. "release v1.4.0"). Ask if unclear.
3. Repo: `git remote get-url origin`. If it is GitHub, extract `owner/repo` from
   `git@github.com:owner/repo.git` or `https://github.com/owner/repo(.git)`. Otherwise omit `--repo`.
4. Run:

   ```sh
   git log <prev>..HEAD --no-merges | npx changelog-release-builder --version <v> --prev <prev> --repo <owner/repo>
   ```

5. Return the CLI output verbatim as Markdown.

## Optional flags

`--date YYYY-MM-DD`, `--show-chores`, `--no-improvements`, `--strip-scopes`, `--no-dedupe`, `--keep-bots`.
Add one only when the user asks for that behavior.

## Running from a clone

If the package is not published, build and run it locally:

```sh
npm run build:cli
git log <prev>..HEAD --no-merges | node dist/bin/cli.js --version <v> --prev <prev> --repo <owner/repo>
```

## Polishing

Only if the user asks. Show the raw output first, then offer a reworded version
that keeps every item and every `#ref`, and invents no changes.
