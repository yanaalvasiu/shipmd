export type Section = 'breaking' | 'features' | 'fixes' | 'perf' | 'improvements' | 'chores'

export interface Entry {
  section: Section
  type?: string
  scope?: string
  summary: string
  refs: string[]
  breaking: boolean
  bot: boolean
  raw: string
}

export interface FormatOptions {
  hideChores?: boolean
  includeImprovements?: boolean
  stripScopes?: boolean
  deduplicate?: boolean
  filterBots?: boolean
  repoSlug?: string
  version?: string
  previousVersion?: string
  date?: string
}

export const DEFAULT_OPTIONS: Required<
  Pick<FormatOptions, 'hideChores' | 'includeImprovements' | 'stripScopes' | 'deduplicate' | 'filterBots'>
> = {
  hideChores: true,
  includeImprovements: true,
  stripScopes: false,
  deduplicate: true,
  filterBots: true,
}
