import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { test } from 'node:test'
import { ENQUIRIES, emailAddress, enquiryHref } from '../src/data/contact.ts'

const dist = new URL('../dist/', import.meta.url).pathname

async function* files(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (/\.(html|xml|txt|json|js|css|webmanifest)$/.test(entry.name)) yield path
  }
}

test('each enquiry opens a drafted email with its own subject', () => {
  assert.deepEqual(Object.keys(ENQUIRIES), ['job', 'product'])
  for (const kind of Object.keys(ENQUIRIES)) {
    const url = new URL(enquiryHref(kind))
    assert.equal(url.protocol, 'mailto:')
    assert.equal(decodeURIComponent(url.pathname), emailAddress())
    assert.equal(url.searchParams.get('subject'), ENQUIRIES[kind].subject)
    assert.ok(url.searchParams.get('body').startsWith('Hi Suraj'))
  }
  assert.match(emailAddress(), /^[^@\s]+@[^@\s]+\.[^@\s]+$/)
})

test('the address appears nowhere in the build output, as text or as a mailto link', async () => {
  const address = emailAddress()
  let checked = 0
  for await (const path of files(dist)) {
    const text = await readFile(path, 'utf8')
    assert.ok(!text.includes(address), `${path} contains the address`)
    if (/\.(html|xml|txt|json)$/.test(path)) assert.doesNotMatch(text, /mailto:/i, `${path} has a mailto link`)
    checked += 1
  }
  assert.ok(checked > 10, 'the build output was not scanned')
})

test('without JavaScript the contact section still offers both enquiries and a way to reach me', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  for (const { label } of Object.values(ENQUIRIES)) {
    assert.match(html, new RegExp(`href="https://www\\.linkedin\\.com/in/thepatelsuraj"[^>]*>${label}<`), `${label} has no fallback link`)
  }
  assert.ok(html.includes('href="#contact"'), 'hero and footer do not point at the contact section')
})
