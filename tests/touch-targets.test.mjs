import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profile } from '../src/data/content.ts'

const dist = new URL('../dist/', import.meta.url)
const html = await readFile(new URL('index.html', dist), 'utf8')
const footer = html.match(/<footer>[^]*?<\/footer>/)?.[0] ?? ''
const linksIn = (markup) => [...markup.matchAll(/<a\b[^>]*>/g)].map(([tag]) => tag)

test('the footer links to the HTML résumé, in the same tab', () => {
  const [, tag] = footer.match(/(<a\b[^>]*>)Résumé<\/a>/) ?? []
  assert.ok(tag, 'no résumé link')
  assert.match(tag, /href="\/resume\/"/)
  assert.doesNotMatch(tag, /target=/)
})

// These tests read the markup and stylesheet, not a rendered page: the repository has no browser test setup.
test('footer and About text links are given a 44px box on small and touch screens', async () => {
  const about = linksIn(html).filter((tag) => tag.includes(`href="${profile.linkedinCertifications}"`) || (tag.includes('href="/resume/"') && !footer.includes(tag)))
  assert.equal(about.length, 2, 'the About links were not found')
  const links = [...linksIn(footer), ...about]
  assert.equal(links.length, 7)
  for (const tag of links) {
    const classes = tag.match(/class="([^"]*)"/)?.[1].split(' ') ?? []
    // Inline boxes ignore min-width and min-height.
    for (const name of ['inline-flex', 'min-w-11', 'max-md:min-h-11', 'pointer-coarse:min-h-11']) assert.ok(classes.includes(name), `${name}: ${tag}`)
  }

  const assets = new URL('assets/', dist)
  const [name] = (await readdir(assets)).filter((file) => file.endsWith('.css'))
  const css = await readFile(new URL(name, assets), 'utf8')
  assert.match(css, /--spacing:\s*\.25rem/)
  assert.match(css, /@media not all and \(min-width:\s*48rem\)\{[^@]*?\.max-md\\:min-h-11\{min-height:calc\(var\(--spacing\)\s*\*\s*11\)\}/)
  assert.match(css, /@media\s*\(pointer:\s*coarse\)\{[^@]*?\.pointer-coarse\\:min-h-11\{min-height:calc\(var\(--spacing\)\s*\*\s*11\)\}/)
})
