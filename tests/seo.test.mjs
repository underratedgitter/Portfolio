import { test } from 'node:test'
import assert from 'node:assert/strict'
import { education, experience, profile } from '../src/data/content.ts'
import { PAGES, jsonLdScript, personJsonLd, sitemapXml } from '../scripts/seo.mjs'

test('person JSON-LD is derived from the site content', () => {
  const person = personJsonLd()
  const current = experience.find((item) => item.status === 'current')
  assert.equal(person['@type'], 'Person')
  assert.equal(person.email, profile.email)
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

test('the sitemap lists the homepage and the HTML résumé', () => {
  const xml = sitemapXml('2026-12-08')
  assert.deepEqual(PAGES, ['/', '/resume/'])
  assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/)
  for (const page of PAGES) {
    assert.ok(xml.includes(`<loc>https://thepatelsuraj.dev${page}</loc>`), page)
  }
  assert.equal(xml.match(/<lastmod>2026-12-08<\/lastmod>/g)?.length, PAGES.length)
})
