#!/usr/bin/env node
import { readFileSync, realpathSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { parse } from '../src/core/parser.ts'
import { format } from '../src/core/formatter.ts'
import { renderHtml } from '../src/core/html.ts'
import type { FormatOptions } from '../src/core/types.ts'

const USAGE = `Usage: shipmd [file] [--version v1.4.0] [--prev v1.3.0] [--repo owner/repo]
  [--date YYYY-MM-DD] [--show-chores] [--no-improvements] [--strip-scopes]
  [--no-dedupe] [--keep-bots] [--format md|html] [--no-styles] [--theme light|dark|auto] [-h|--help]

Reads the file (or stdin) and writes release notes to stdout.
--format html writes a styled HTML card; add --no-styles to omit the <style> block.
`

function parseCli(argv: string[]) {
  return parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      version: { type: 'string' },
      prev: { type: 'string' },
      repo: { type: 'string' },
      date: { type: 'string' },
      'show-chores': { type: 'boolean' },
      'no-improvements': { type: 'boolean' },
      'strip-scopes': { type: 'boolean' },
      'no-dedupe': { type: 'boolean' },
      'keep-bots': { type: 'boolean' },
      format: { type: 'string' },
      'no-styles': { type: 'boolean' },
      theme: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  })
}

export function run(argv: string[], input: string): { code: number; out: string; err: string } {
  let parsed
  try {
    parsed = parseCli(argv)
  } catch (e) {
    return { code: 1, out: '', err: `${(e as Error).message}\n${USAGE}` }
  }
  const v = parsed.values
  if (v.help) return { code: 0, out: USAGE, err: '' }
  const options: FormatOptions = {
    version: v.version,
    previousVersion: v.prev,
    repoSlug: v.repo,
    date: v.date,
  }
  if (v['show-chores']) options.hideChores = false
  if (v['no-improvements']) options.includeImprovements = false
  if (v['strip-scopes']) options.stripScopes = true
  if (v['no-dedupe']) options.deduplicate = false
  if (v['keep-bots']) options.filterBots = false
  const fmt = v.format ?? 'md'
  if (fmt !== 'md' && fmt !== 'html') {
    return { code: 1, out: '', err: `Unknown --format '${fmt}' (use md or html)\n${USAGE}` }
  }
  const md = format(parse(input), options)
  const out = fmt === 'html' ? renderHtml(md, {
          styles: !v['no-styles'],
          theme: v.theme === 'dark' || v.theme === 'auto' ? v.theme : 'light',
        }) : md
  return { code: 0, out: out.endsWith('\n') ? out : out + '\n', err: '' }
}

function main(): void {
  const argv = process.argv.slice(2)
  let file: string | undefined
  let wantsHelp = false
  try {
    const p = parseCli(argv)
    file = p.positionals[0]
    wantsHelp = !!p.values.help
  } catch {
    wantsHelp = true // bad flags: run() reports usage, no input needed
  }
  if (!file && !wantsHelp && process.stdin.isTTY) {
    process.stderr.write(USAGE)
    process.exit(1)
  }
  let input = ''
  if (!wantsHelp) {
    try {
      input = readFileSync(file ?? 0, 'utf8')
    } catch (e) {
      process.stderr.write(`${(e as Error).message}\n`)
      process.exit(1)
    }
  }
  const r = run(argv, input)
  if (r.out) process.stdout.write(r.out)
  if (r.err) process.stderr.write(r.err)
  process.exitCode = r.code
}

const entry = process.argv[1]
if (entry && import.meta.url === pathToFileURL(realpathSync(entry)).href) main()
