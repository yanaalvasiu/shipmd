const API = 'https://api.github.com'
const MAX_COMMITS = 1000

export interface GhCommit {
  sha: string
  commit: { message: string; committer: { date: string } | null }
}

export class GitHubError extends Error {
  constructor(
    message: string,
    public kind: 'not_found' | 'rate_limit' | 'network' | 'http',
    public resetAt?: Date,
  ) {
    super(message)
    this.name = 'GitHubError'
  }
}

export function parseRepoUrl(input: string): { owner: string; repo: string } | null {
  const s = input.trim().replace(/^git@github\.com:/i, 'github.com/').replace(/^(https?:\/\/)?(www\.)?/i, '')
  // Owners can't contain dots, so another host (gitlab.com/...) never matches.
  const m = s.match(/^(?:github\.com\/)?([\w-]+)\/([\w.-]+?)(?:\.git)?(?:[/?#].*)?$/i)
  return m ? { owner: m[1], repo: m[2] } : null
}

export function commitsToLog(commits: GhCommit[]): string {
  return commits
    .map((c) => `commit ${c.sha}\n\n` + c.commit.message.split(/\r?\n/).map((l) => `    ${l}`).join('\n'))
    .join('\n\n')
}

async function get(url: string, fetchImpl: typeof fetch): Promise<unknown> {
  let res: Response
  try {
    res = await fetchImpl(url, { headers: { Accept: 'application/vnd.github+json' } })
  } catch {
    throw new GitHubError('Network error', 'network')
  }
  if (res.ok) return res.json()
  if (res.status === 404) throw new GitHubError('Not found', 'not_found')
  if ((res.status === 403 || res.status === 429) && res.headers.get('x-ratelimit-remaining') === '0') {
    const reset = Number(res.headers.get('x-ratelimit-reset'))
    throw new GitHubError('Rate limited', 'rate_limit', reset ? new Date(reset * 1000) : undefined)
  }
  throw new GitHubError(`GitHub API error ${res.status}`, 'http')
}

export async function fetchTags(owner: string, repo: string, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const tags = (await get(`${API}/repos/${owner}/${repo}/tags?per_page=100`, fetchImpl)) as { name: string }[]
  return tags.map((t) => t.name)
}

export async function fetchCommits(
  owner: string,
  repo: string,
  range: { prev?: string; next: string } | null,
  fetchImpl: typeof fetch = fetch,
): Promise<GhCommit[]> {
  const base = `${API}/repos/${owner}/${repo}`
  if (!range?.prev) {
    const sha = range && range.next !== 'HEAD' ? `&sha=${encodeURIComponent(range.next)}` : ''
    return (await get(`${base}/commits?per_page=100${sha}`, fetchImpl)) as GhCommit[]
  }
  const spec = `${encodeURIComponent(range.prev)}...${encodeURIComponent(range.next)}`
  const out: GhCommit[] = []
  for (let page = 1; out.length < MAX_COMMITS; page++) {
    const { commits } = (await get(`${base}/compare/${spec}?per_page=100&page=${page}`, fetchImpl)) as { commits: GhCommit[] }
    out.push(...commits)
    if (commits.length < 100) break
  }
  return out.slice(0, MAX_COMMITS)
}
