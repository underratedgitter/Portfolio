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

test('every project is listed, every case study has its own diagram and steps', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  for (const name of ['Aegis', 'SocietyOS', 'Terraform AWS ECS Platform', 'RAG Teaching Assistant', 'Mailroom', 'Drift', 'Meridian Chronometer', 'Event Horizon', 'Text-to-Audio Generator']) {
    assert.ok(html.includes(`>${name}<`), `${name} is missing`)
  }
  for (const plate of ['Incident flow', 'Visitor to gate', 'AWS environment', 'Lecture to answer', 'Campaign to inbox', 'Mac to Mac']) {
    assert.ok(html.includes(`aria-label="${plate} diagram"`), `${plate} diagram is missing`)
  }
  assert.doesNotMatch(html, /architecture plate pending/)
  assert.equal(html.match(/How it works/g)?.length, 6)
  assert.ok(html.includes('href="https://underratedgitter.github.io/Meridian-Chronometer/"'))
  assert.ok(html.includes('href="https://underratedgitter.github.io/Event-Horizon/"'))
})
