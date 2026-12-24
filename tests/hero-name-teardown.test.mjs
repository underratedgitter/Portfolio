import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

// CI waits for the hero name test before a deploy, so a crashing browser must fail it, not hang it.
test('the hero name test fails, ends and cleans up when Chrome dies from a signal', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'hero-teardown-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const chrome = join(dir, 'chrome')
  const temp = join(dir, 'tmp')
  await mkdir(temp)
  await writeFile(chrome, '#!/bin/sh\nkill -TERM $$\n', { mode: 0o755 })

  const { NODE_TEST_CONTEXT: _, ...env } = process.env
  const run = spawn(process.execPath, [fileURLToPath(new URL('hero-name.test.mjs', import.meta.url))], { env: { ...env, CHROME_PATH: chrome, TMPDIR: temp }, stdio: 'ignore', timeout: 20_000, killSignal: 'SIGKILL' })
  const [code, signal] = await once(run, 'exit')
  assert.equal(signal, null, 'the test was still running after 20 seconds')
  assert.equal(code, 1)
  assert.deepEqual(await readdir(temp), [], 'a temporary profile was left behind')
})
