import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ciState, collectStats, countCases, repoOf, TEST_PATTERNS } from '../scripts/repo-stats.mjs'
import { describeStats } from '../src/data/repo-stats-format.ts'

const run = (workflow_id, conclusion, status = 'completed') => ({ workflow_id, conclusion, status })

test('CI is passing when the newest run of every workflow succeeded', () => {
  assert.equal(ciState({ workflow_runs: [run(1, 'success'), run(2, 'success'), run(1, 'failure')] }), 'passing')
})

test('CI is failing when the newest run of any workflow failed, even if an older one passed', () => {
  assert.equal(ciState({ workflow_runs: [run(1, 'failure'), run(1, 'success'), run(2, 'success')] }), 'failing')
})

test('runs still in progress are ignored, and no finished runs means unknown', () => {
  assert.equal(ciState({ workflow_runs: [run(1, null, 'in_progress'), run(1, 'success')] }), 'passing')
  assert.equal(ciState({ workflow_runs: [run(1, null, 'in_progress')] }), 'unknown')
  assert.equal(ciState({}), 'unknown')
  assert.equal(ciState(undefined), 'unknown')
})

test('test cases are counted per pattern', () => {
  const js = "describe('x', () => {\n  it('a', () => {})\n  test('b', async () => {})\n  // it('c')\n})\n"
  assert.equal(countCases(js, TEST_PATTERNS.societyos.cases), 2)
  const py = 'def helper():\n    pass\n\ndef test_a():\n    pass\n\nasync def test_b():\n    pass\n'
  assert.equal(countCases(py, TEST_PATTERNS.aegis.cases), 2)
  assert.equal(countCases('nothing here', TEST_PATTERNS.aegis.cases), 0)
})

test('the repository name comes from the project link', () => {
  assert.equal(repoOf('https://github.com/underratedgitter/Mailroom-'), 'underratedgitter/Mailroom-')
})

function fakeGitHub({ failTree = false, headers = [] } = {}) {
  const files = {
    'underratedgitter/SocietyOS/main/a.spec.ts': "it('a', () => {})\nit('b', () => {})\n",
    'underratedgitter/SocietyOS/main/b.test.ts': "test('c', () => {})\n",
    'underratedgitter/Aegis/main/tests/test_x.py': 'def test_a():\n    pass\n',
    'underratedgitter/Mailroom-/main/test/x.test.mjs': "test('a', () => {})\ntest('b', () => {})\n",
  }
  return async (url, options = {}) => {
    headers.push(options.headers?.Authorization)
    const json = (body, ok = true) => ({ ok, status: ok ? 200 : 500, json: async () => body, text: async () => '' })
    const api = url.match(/api\.github\.com\/repos\/([^/]+\/[^/?]+)(.*)/)
    if (api) {
      const [, repo, rest] = api
      if (rest === '') return json({ default_branch: 'main' })
      if (rest.startsWith('/actions/runs')) {
        assert.match(rest, /branch=main/)
        return json({ workflow_runs: [run(1, repo.includes('Aegis') ? 'failure' : 'success')] })
      }
      if (rest.startsWith('/git/trees/main')) {
        if (failTree) return json({}, false)
        const prefix = `${repo}/main/`
        const tree = Object.keys(files).filter((path) => path.startsWith(prefix)).map((path) => ({ type: 'blob', path: path.slice(prefix.length) }))
        return json({ tree: [...tree, { type: 'blob', path: 'README.md' }], truncated: false })
      }
    }
    const raw = url.match(/raw\.githubusercontent\.com\/(.*)/)
    if (raw && files[raw[1]] !== undefined) return { ok: true, status: 200, text: async () => files[raw[1]] }
    return { ok: false, status: 404, json: async () => ({}), text: async () => '' }
  }
}

test('collectStats reads CI state and counts tests for each featured project', async () => {
  const stats = await collectStats({ fetchFn: fakeGitHub(), now: new Date('2026-12-14T10:00:00Z'), log: () => {} })
  assert.deepEqual(stats, {
    societyos: { repo: 'underratedgitter/SocietyOS', checkedAt: '2026-12-14', ci: 'passing', tests: 3 },
    aegis: { repo: 'underratedgitter/Aegis', checkedAt: '2026-12-14', ci: 'failing', tests: 1 },
    mailroom: { repo: 'underratedgitter/Mailroom-', checkedAt: '2026-12-14', ci: 'passing', tests: 2 },
  })
})

test('a failure for one repository is logged and leaves out only what could not be read', async () => {
  const logged = []
  const stats = await collectStats({ fetchFn: fakeGitHub({ failTree: true }), log: (line) => logged.push(line) })
  assert.equal(logged.length, 3)
  assert.match(logged[0], /societyos/)
  assert.equal(stats.societyos.ci, 'passing')
  assert.equal(stats.societyos.tests, undefined)
})

test('without network nothing is invented and the build does not throw', async () => {
  const stats = await collectStats({ fetchFn: async () => { throw new Error('offline') }, log: () => {} })
  assert.deepEqual(stats, {})
})

test('the token is sent only when there is one', async () => {
  const seen = []
  await collectStats({ fetchFn: fakeGitHub({ headers: seen }), token: 'abc', log: () => {} })
  assert.ok(seen.includes('Bearer abc'))
  const none = []
  await collectStats({ fetchFn: fakeGitHub({ headers: none }), log: () => {} })
  assert.ok(none.every((value) => value === undefined))
})

test('the status line says only what is known', () => {
  assert.equal(describeStats({ repo: 'a/b', ci: 'passing', tests: 1234, checkedAt: '2026-12-14' }), 'CI passing · 1,234 tests · 14 Dec 2026')
  assert.equal(describeStats({ repo: 'a/b', tests: 5, checkedAt: '2026-01-02' }), '5 tests · 2 Jan 2026')
  assert.equal(describeStats({ repo: 'a/b', ci: 'failing', checkedAt: '2026-01-02' }), 'CI failing · 2 Jan 2026')
  assert.equal(describeStats({ repo: 'a/b', checkedAt: '2026-01-02' }), null)
  assert.equal(describeStats(undefined), null)
})

test('the figures the build read appear on the homepage and the case study', async () => {
  const { readFile } = await import('node:fs/promises')
  const stats = JSON.parse(await readFile(new URL('../src/data/generated/repo-stats.json', import.meta.url), 'utf8'))
  const line = describeStats(stats.societyos)
  if (line === null) return // built without network: nothing to show, and nothing invented
  for (const page of ['index.html', 'work/societyos/index.html']) {
    const html = await readFile(new URL(`../dist/${page}`, import.meta.url), 'utf8')
    assert.ok(html.includes(line), `${page} does not show "${line}"`)
  }
})
