import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { experience, profile, projects } from '../src/data/content.ts'
import { PAGES, addJsonLd, jsonLdScript, pageJsonLd, personJsonLd, sitemapXml } from '../scripts/seo.mjs'

test('person JSON-LD is derived from the site content', () => {
  const person = personJsonLd()
  const current = experience.find((item) => item.status === 'current')
  assert.equal(person['@type'], 'Person')
  assert.equal('email' in person, false)
  assert.equal(person.jobTitle, current?.role)
  assert.deepEqual(person.sameAs, [profile.github, profile.linkedin, profile.leetcode])
  assert.equal(person.worksFor.name, current?.org)
  assert.ok(profile.location.startsWith(person.address.addressLocality))
})

test('JSON-LD cannot close its script element early', () => {
  const html = jsonLdScript({ name: '</script><script>alert(1)</script>' })
  assert.equal(html.match(/<script/g)?.length, 1)
  assert.equal(html.match(/<\/script>/g)?.length, 1)
  const body = html.slice(html.indexOf('>') + 1, html.lastIndexOf('</script>'))
  assert.equal(JSON.parse(body).name, '</script><script>alert(1)</script>')
})

const ORIGIN = 'https://thepatelsuraj.dev'
const node = (page, id) => pageJsonLd(page)['@graph'].find((item) => item['@id'] === `${ORIGIN}${id}`)
const ref = (id) => ({ '@id': `${ORIGIN}${id}` })

test('every page describes itself as part of one website by one person, under the same ids', () => {
  for (const page of PAGES) {
    const { '@context': context, '@graph': graph } = pageJsonLd(page)
    assert.equal(context, 'https://schema.org')
    assert.equal(node(page, '/#person')?.['@type'], 'Person', page)
    assert.equal(node(page, '/#website')?.['@type'], 'WebSite', page)
    assert.deepEqual(node(page, '/#website').author, ref('/#person'))
    assert.equal(node(page, `${page}#webpage`)?.url, `${ORIGIN}${page}`)
    const ids = graph.map((item) => item['@id'])
    assert.ok(ids.every(Boolean), `${page}: a node has no @id`)
    assert.equal(new Set(ids).size, ids.length, `${page}: duplicate @id`)
    for (const item of graph.filter(({ '@id': id }) => id.endsWith('#webpage'))) assert.deepEqual(item.isPartOf, ref('/#website'))
  }
})

test('references resolve on the page that makes them, since search engines read each page on its own', () => {
  for (const page of PAGES) {
    const graph = pageJsonLd(page)['@graph']
    const ids = new Set(graph.map((item) => item['@id']))
    const references = graph.flatMap(Object.values).filter((value) => value?.['@id'])
    assert.ok(references.length >= 3, page)
    for (const reference of references) assert.ok(ids.has(reference['@id']), `${page}: ${reference['@id']}`)
  }
})

test('the homepage and the résumé are profile pages of the person', () => {
  for (const page of ['/', '/resume/']) {
    assert.equal(node(page, `${page}#webpage`)['@type'], 'ProfilePage')
    assert.deepEqual(node(page, `${page}#webpage`).mainEntity, ref('/#person'))
  }
  assert.equal(node('/', '/resume/#webpage')['@type'], 'ProfilePage', 'the homepage does not link the résumé')
})

test('each case study is about source code written by the person, described the same on the homepage', () => {
  for (const project of projects.filter(({ featured }) => featured)) {
    const page = `/work/${project.id}/`
    const code = node(page, `${page}#project`)
    assert.deepEqual(node(page, `${page}#webpage`).mainEntity, ref(`${page}#project`))
    assert.equal(code['@type'], 'SoftwareSourceCode')
    assert.equal(code.name, project.name)
    assert.equal(code.description, project.description)
    assert.equal(code.codeRepository, project.href)
    assert.equal(code.url, `${ORIGIN}${page}`)
    assert.deepEqual(code.keywords, project.stack)
    assert.deepEqual(code.author, ref('/#person'))
    assert.deepEqual(node('/', `${page}#project`), code)
    assert.deepEqual(node('/', `${page}#webpage`), node(page, `${page}#webpage`))
  }
})

test('each case study, and no other page, names its place in the site', () => {
  for (const page of PAGES) {
    const lists = pageJsonLd(page)['@graph'].filter((item) => item['@type'] === 'BreadcrumbList')
    const project = projects.find(({ id }) => page === `/work/${id}/`)
    // A list on another page would be read as that page's own trail.
    assert.equal(lists.length, project ? 1 : 0, page)
    if (!project) continue
    assert.deepEqual(lists[0].itemListElement, [
      { '@type': 'ListItem', position: 1, name: 'Portfolio', item: `${ORIGIN}/` },
      { '@type': 'ListItem', position: 2, name: project.name, item: `${ORIGIN}${page}` },
    ])
  }
})

test('the structured data claims no ratings, offers, dates or job search', () => {
  const terms = []
  const collect = (key, value) => {
    terms.push(key === '@type' ? value : key)
    return value
  }
  for (const page of PAGES) JSON.stringify(pageJsonLd(page), collect)
  assert.ok(terms.includes('SoftwareSourceCode') && terms.includes('sameAs'))
  assert.deepEqual(terms.filter((term) => /rating|review|offer|price|date|seeks|available|hire|email|telephone/i.test(term)), [])
})

test('JSON-LD is not silently dropped from a page without a head', () => {
  assert.throws(() => addJsonLd('<html><body></body></html>', {}), /no head/)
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
    assert.equal(html.match(/<meta property="og:image:type" content="([^"]+)"/)?.[1], 'image/png', `${page} og:image:type`)
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630], `${image} size`)
    assert.ok(!seen.has(image), `${page} and ${seen.get(image)} share ${image}`)
    seen.set(image, page)
  }
})
