// CI state and test counts for the featured repositories, read from GitHub at build time.
// GitHub does not publish test counts, so the number is the test cases found in the repository's
// test files by pattern: a close figure, not a runner's. Anything that cannot be read is left out.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { projects } from '../src/data/content.ts'

const API = 'https://api.github.com'
const RAW = 'https://raw.githubusercontent.com'
export const OUTPUT = new URL('../src/data/generated/repo-stats.json', import.meta.url)

// How to find the tests in each featured repository, keyed by project id.
export const TEST_PATTERNS = {
  societyos: { files: /\.(spec|test)\.(ts|tsx|mjs)$/, cases: /^\s*(?:it|test)\(/gm },
  aegis: { files: /(^|\/)test_[^/]*\.py$/, cases: /^\s*(?:async )?def test_/gm },
  mailroom: { files: /\.test\.(mjs|js)$/, cases: /^\s*(?:it|test)\(/gm },
}

export const repoOf = (href) => new URL(href).pathname.slice(1)

/** passing / failing / unknown from a "list workflow runs" response: the newest finished run of each workflow. */
export function ciState(response) {
  const latest = new Map()
  for (const run of response?.workflow_runs ?? []) {
    if (run.status === 'completed' && !latest.has(run.workflow_id)) latest.set(run.workflow_id, run.conclusion)
  }
  const results = [...latest.values()]
  if (results.length === 0) return 'unknown'
  if (results.some((result) => ['failure', 'timed_out', 'startup_failure', 'cancelled'].includes(result))) return 'failing'
  return results.every((result) => ['success', 'skipped', 'neutral'].includes(result)) ? 'passing' : 'unknown'
}

export const countCases = (source, pattern) => (source.match(pattern) ?? []).length

async function getJson(fetchFn, url, token) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'portfolio-build' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetchFn(url, { headers })
  if (!response.ok) throw new Error(`${url} answered ${response.status}`)
  return response.json()
}

async function inBatches(items, size, work) {
  const out = []
  for (let i = 0; i < items.length; i += size) out.push(...(await Promise.all(items.slice(i, i + size).map(work))))
  return out
}

async function testCount(fetchFn, repo, branch, pattern, token) {
  const tree = await getJson(fetchFn, `${API}/repos/${repo}/git/trees/${branch}?recursive=1`, token)
  if (tree.truncated) throw new Error(`${repo}: file list is truncated`)
  const files = tree.tree.filter((entry) => entry.type === 'blob' && pattern.files.test(entry.path))
  const counts = await inBatches(files, 8, async (file) => {
    const response = await fetchFn(`${RAW}/${repo}/${branch}/${file.path}`)
    if (!response.ok) throw new Error(`${file.path} answered ${response.status}`)
    return countCases(await response.text(), pattern.cases)
  })
  return counts.reduce((sum, n) => sum + n, 0)
}

/** { [projectId]: { repo, ci?, tests?, checkedAt } } for the featured projects; failures are logged and skipped. */
export async function collectStats({ fetchFn = fetch, token = '', now = new Date(), log = console.warn } = {}) {
  const stats = {}
  for (const project of projects.filter((p) => p.featured)) {
    const repo = repoOf(project.href)
    const entry = { repo, checkedAt: now.toISOString().slice(0, 10) }
    try {
      const info = await getJson(fetchFn, `${API}/repos/${repo}`, token)
      const runs = await getJson(fetchFn, `${API}/repos/${repo}/actions/runs?branch=${info.default_branch}&status=completed&per_page=30`, token)
      const state = ciState(runs)
      if (state !== 'unknown') entry.ci = state
      const pattern = TEST_PATTERNS[project.id]
      if (pattern) {
        const tests = await testCount(fetchFn, repo, info.default_branch, pattern, token)
        if (tests > 0) entry.tests = tests
      }
    } catch (error) {
      log(`repo-stats: ${project.id}: ${error.message}`)
    }
    if (entry.ci || entry.tests) stats[project.id] = entry
  }
  return stats
}

async function main() {
  const stats = await collectStats({ token: process.env.GITHUB_TOKEN ?? '' })
  // A build with no network keeps the last figures it had instead of dropping them.
  const previous = await readFile(OUTPUT, 'utf8').then(JSON.parse, () => ({}))
  const merged = { ...previous, ...stats }
  await mkdir(new URL('./', OUTPUT), { recursive: true })
  await writeFile(OUTPUT, `${JSON.stringify(merged, null, 2)}\n`)
  console.log(`repo-stats: ${Object.keys(stats).length} of ${projects.filter((p) => p.featured).length} featured repositories read`)
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
