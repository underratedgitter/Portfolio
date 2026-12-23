import assert from 'node:assert/strict'
import { access, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { emailAddress } from '../src/data/contact.ts'
import { commands, searchCommands } from '../src/data/commands.ts'
import { profile, projects } from '../src/data/content.ts'

const dist = new URL('../dist/', import.meta.url)
const names = (query) => searchCommands(query).map(({ verb, label }) => `${verb} ${label}`)

test('every section, page and file the command palette points to exists in the build', async () => {
  const html = await readFile(new URL('index.html', dist), 'utf8')
  for (const { id, href } of commands) {
    if (!href || href.startsWith('https://')) continue
    if (href.startsWith('#')) assert.ok(html.includes(`id="${href.slice(1)}"`), `${id}: no section ${href}`)
    else await access(new URL(href.endsWith('/') ? `.${href}index.html` : `.${href}`, dist))
  }
})

test('the palette offers each featured case study and repository, GitHub, the résumé and the email address', () => {
  const hrefs = commands.map(({ href }) => href)
  for (const project of projects.filter(({ featured }) => featured)) {
    assert.ok(hrefs.includes(`/work/${project.id}/`), `${project.id} case study`)
    assert.ok(hrefs.includes(project.href), `${project.id} repository`)
  }
  assert.ok(hrefs.includes(profile.github))
  assert.ok(hrefs.includes(profile.resume))
  assert.deepEqual(names('copy'), ['Copy Email'])
  assert.ok(!JSON.stringify(commands).includes(emailAddress()), 'the address must stay encoded until it is copied')
  assert.equal(new Set(commands.map(({ id }) => id)).size, commands.length, 'duplicate command ids')
})

test('searching ignores case, accents and word order, and an empty search lists everything', () => {
  assert.deepEqual(names('RESUME'), ['Download Résumé'])
  assert.deepEqual(names('aegis code'), ['Code Aegis'])
  assert.deepEqual(names('  '), commands.map(({ verb, label }) => `${verb} ${label}`))
  assert.deepEqual(names('no such thing'), [])
})
