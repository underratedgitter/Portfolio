import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { education, experience, profile } from '../src/data/content.ts'
import { PAGES, jsonLdScript, personJsonLd, sitemapXml } from '../scripts/seo.mjs'

test('person JSON-LD is derived from the site content', () => {
  const person = personJsonLd()
  const current = experience.find((item) => item.status === 'current')
  assert.equal(person['@type'], 'Person')
  assert.equal('email' in person, false)
  assert.deepEqual(person.sameAs, [profile.github, profile.linkedin, profile.leetcode])
  assert.equal(person.worksFor.name, current?.org)
  assert.ok(education.school.startsWith(person.alumniOf.name))
  assert.ok(profile.location.startsWith(person.address.addressLocality))
})

test('JSON-LD cannot close its script element early', () => {
  const html = jsonLdScript({ name: '</script><script>alert(1)</script>' })
  assert.equal(html.match(/<script/g)?.length, 1)
  assert.equal(html.match(/<\/script>/g)?.length, 1)
  const body = html.slice(html.indexOf('>') + 1, html.lastIndexOf('</script>'))
  assert.equal(JSON.parse(body).name, '</script><script>alert(1)</script>')
})

test('omit lastmod when the content date is unknown', () => {
  assert.doesNotMatch(sitemapXml(), /<lastmod>/)
})

test('the sitemap lists the homepage, the résumé and a case study per featured project', () => {
  const xml = sitemapXml('2026-12-08')
  assert.deepEqual(PAGES, ['/', '/resume/', '/work/societyos/', '/work/aegis/', '/work/mailroom/'])
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/)
  for (const page of PAGES) {
    assert.ok(xml.includes(`<loc>https://thepatelsuraj.dev${page}</loc>`), page)
  }
  assert.equal(xml.match(/<lastmod>2026-12-08<\/lastmod>/g)?.length, PAGES.length)
})

test('every page has its own 1200×630 preview image that exists in the build', async () => {
  const seen = new Map()
  for (const page of PAGES.filter((p) => p !== '/')) {
    const html = await readFile(new URL(`../dist${page}index.html`, import.meta.url), 'utf8')
    const image = html.match(/<meta property="og:image" content="https:\/\/thepatelsuraj\.dev(\/og\/[a-z0-9-]+\.png)"/)?.[1]
    assert.ok(image, `${page} has no per-page og:image`)
    assert.equal(html.match(/<meta name="twitter:image" content="[^"]*(\/og\/[a-z0-9-]+\.png)"/)?.[1], image, `${page} twitter:image differs`)
    assert.match(html, /<meta name="twitter:card" content="summary_large_image"/)
    const png = await readFile(new URL(`../dist${image}`, import.meta.url))
    assert.equal(png.subarray(1, 4).toString(), 'PNG', `${image} is not a PNG`)
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], `${image} size`)
    assert.ok(!seen.has(image), `${page} and ${seen.get(image)} share ${image}`)
    seen.set(image, page)
  }
})
