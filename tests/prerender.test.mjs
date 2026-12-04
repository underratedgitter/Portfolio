import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'

test('the built homepage contains visible, usable content without JavaScript', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  assert.match(html, /<div id="root">[\s\S]*?<main id="main">/)
  assert.match(html, /id="work"/)
  assert.match(html, /id="experience"/)
  assert.match(html, /id="contact"/)
  assert.match(html, /<noscript>[\s\S]*opacity:\s*1\s*!important[\s\S]*<\/noscript>/)
  assert.match(html, /<noscript>[\s\S]*transform:\s*none\s*!important[\s\S]*#mobile-menu\s*\{\s*display:\s*flex\s*!important/)
})
