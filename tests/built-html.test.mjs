import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAGES, pageJsonLd } from '../scripts/seo.mjs'
import { profile } from '../src/data/content.ts'

const dist = new URL('../dist/', import.meta.url)
const read = (path) => readFile(new URL(path, dist), 'utf8')
const pagePath = (page) => (page.endsWith('/') ? `${page.slice(1)}index.html` : page.slice(1))
const pages = [...PAGES.map(pagePath), '404.html']

test('the homepage is titled, described and structured for the name "Suraj Patel"', async () => {
  const html = await read('index.html')
  const title = 'Suraj Patel | IAM Intern at North Star Identity'
  const description = html.match(/name="description"\s+content="([^"]+)"/)?.[1] ?? ''
  assert.equal(html.match(/<title>([^<]+)<\/title>/)?.[1], title)
  assert.ok(description.startsWith('Suraj Patel') && description.length < 160, description)
  for (const word of ['IAM', 'DevOps', 'AWS']) assert.ok(description.includes(word), word)
  assert.equal(html.match(/<h1[\s>]/g)?.length, 1)
  assert.match(html, /<h1[^>]*>[\s\S]*Suraj Patel[\s\S]*<\/h1>/)
  assert.match(html, /<link rel="canonical" href="https:\/\/thepatelsuraj\.dev\/"/)
  assert.doesNotMatch(html, /noindex/i)
  for (const prefix of ['og:', 'twitter:']) {
    const attr = prefix === 'og:' ? 'property' : 'name'
    assert.match(html, new RegExp(`${attr}="${prefix}title"\\s+content="${title}"`))
    assert.match(html, new RegExp(`${attr}="${prefix}description"\\s+content="${description}"`))
    assert.match(html, new RegExp(`${attr}="${prefix}image"`))
  }
  assert.match(html, /property="og:url"\s+content="https:\/\/thepatelsuraj\.dev\/"/)
  const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)?.[1] ?? 'null')
  const ld = graph['@graph'].find((item) => item['@type'] === 'Person')
  assert.equal(ld.name, 'Suraj Patel')
  assert.equal(ld.jobTitle, 'IAM Intern')
  assert.equal(ld.worksFor.name, 'North Star Identity')
  assert.ok(ld.sameAs.includes('https://www.linkedin.com/in/thepatelsuraj'))
  assert.ok(ld.sameAs.includes('https://github.com/underratedgitter'))
  assert.match(html, /href="https:\/\/www\.linkedin\.com\/in\/thepatelsuraj"/)
})

test('robots.txt allows indexing and points at the sitemap', async () => {
  const robots = await read('robots.txt')
  assert.match(robots, /^Allow: \/$/m)
  assert.doesNotMatch(robots, /^Disallow: \/\s*$/m)
  assert.match(robots, /^Sitemap: https:\/\/thepatelsuraj\.dev\/sitemap\.xml$/m)
})

// The vhost sends the policy through a `map` ($portfolio_csp); its quoted default value is the page policy.
function cspFromNginxConf(conf) {
  const policies = [...conf.matchAll(/"(default-src [^"]*)"/g)].map(([, policy]) => policy)
  assert.equal(policies.length, 1, 'expected exactly one quoted Content-Security-Policy in the Nginx reference config')
  return policies[0]
}

const directive = (policy, name) =>
  policy.split(';').map((part) => part.trim().split(/\s+/)).find(([key]) => key === name)?.slice(1) ?? []

async function exists(path) {
  try {
    await readFile(new URL(path, dist))
    return true
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') return false
    throw error
  }
}

test('every internal link and in-page anchor in the built HTML resolves', async () => {
  for (const page of pages) {
    const html = await read(page)
    for (const [, href] of html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)) {
      if (/^(https?:|mailto:|tel:)/.test(href)) continue
      const url = new URL(href, new URL(`https://example.test/${page.replace(/index\.html$/, '')}`))
      const target = url.pathname === '/' ? 'index.html' : url.pathname.endsWith('/') ? `${url.pathname.slice(1)}index.html` : url.pathname.slice(1)
      assert.ok(await exists(target), `${page}: ${href} points to a missing file`)
      if (url.hash) {
        const ids = (await read(target)).matchAll(/\sid="([^"]*)"/g)
        assert.ok([...ids].some(([, id]) => `#${id}` === url.hash), `${page}: ${href} points to a missing id`)
      }
    }
  }
})

const jsonLdBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, body]) => body)

test('every indexed page carries exactly its generated JSON-LD, in the head', async () => {
  for (const page of PAGES) {
    const html = await read(pagePath(page))
    const blocks = jsonLdBlocks(html)
    assert.equal(blocks.length, 1, page)
    assert.deepEqual(JSON.parse(blocks[0]), JSON.parse(JSON.stringify(pageJsonLd(page))), page)
    assert.equal(jsonLdBlocks(html.slice(0, html.indexOf('</head>'))).length, 1, `${page}: JSON-LD is outside the head`)
  }
  assert.equal(jsonLdBlocks(await read('404.html')).length, 0)
})

const decode = (text) => text.replaceAll('&amp;', '&').replaceAll('&#x27;', "'").replaceAll('&quot;', '"')

test('the JSON-LD states only what its page shows', async () => {
  for (const page of PAGES) {
    const html = await read(pagePath(page))
    const body = html.slice(html.indexOf('<body'))
    const text = decode(body.replace(/<[^>]+>/g, ' '))
    const shows = (value) => assert.ok(text.includes(value), `${page}: "${value}" is not shown`)
    const links = (href) => assert.ok(body.includes(`href="${href}"`), `${page}: ${href} is not linked`)
    const graph = pageJsonLd(page)['@graph']
    const person = graph.find((item) => item['@type'] === 'Person')
    for (const href of person.sameAs ?? []) links(href)
    // "&" and "and" are the same word here.
    const spelled = text.replaceAll('&', 'and')
    for (const topic of person.knowsAbout ?? []) assert.ok(spelled.includes(topic), `${page}: "${topic}" is not shown`)
    for (const value of [person.jobTitle, person.worksFor?.name, person.alumniOf?.name, person.address?.addressLocality]) {
      if (value) shows(value)
    }
    for (const code of graph.filter((item) => item['@type'] === 'SoftwareSourceCode')) {
      shows(code.name)
      shows(code.description)
      links(code.codeRepository)
      assert.ok(code.keywords?.length > 0, `${page}: ${code.name} has no topics`)
      for (const topic of code.keywords) shows(topic)
      if (page !== '/') assert.ok(html.includes(`<link rel="canonical" href="${code.url}"/>`), `${page}: ${code.url} is not its address`)
      else links(new URL(code.url).pathname)
    }
    for (const list of graph.filter((item) => item['@type'] === 'BreadcrumbList')) {
      for (const { name } of list.itemListElement) shows(name)
    }
    const { name } = graph.find((item) => item['@id'] === `https://thepatelsuraj.dev${page}#webpage`)
    assert.ok(decode(html.match(/<title>([^<]+)<\/title>/)[1]).startsWith(name), `${page}: ${name}`)
  }
})

test('the JSON-LD calls nobody an alumnus while the page text calls them a student', async () => {
  // alumniOf is for former students. The bio is the text that says which one applies, on the homepage and the résumé.
  const student = profile.bio.find((paragraph) => /\bstudent\b/i.test(paragraph))
  for (const page of ['/', '/resume/']) {
    const text = decode((await read(pagePath(page))).replace(/<[^>]+>/g, ' '))
    for (const paragraph of profile.bio) assert.ok(text.includes(paragraph), `${page}: the bio is not shown`)
  }
  for (const page of PAGES) {
    const [data] = jsonLdBlocks(await read(pagePath(page)))
    if (student) assert.doesNotMatch(data, /"alumni(Of)?"/, `${page}: the bio says "${student.slice(0, 40)}…"`)
  }
})

test('the sitemap lists pages that exist in the build', async () => {
  const xml = await read('sitemap.xml')
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => loc)
  assert.deepEqual(locs, PAGES.map((page) => `https://thepatelsuraj.dev${page}`))
  for (const page of PAGES) assert.ok(await exists(pagePath(page)), `${page} is not built`)
})

test('inline <style> blocks fit the style-src hashes in the Nginx reference config', async () => {
  const conf = await readFile(new URL('../deploy/nginx-portfolio.conf', import.meta.url), 'utf8')
  const styleSrc = directive(cspFromNginxConf(conf), 'style-src')
  assert.ok(styleSrc.includes("'self'"), "style-src does not allow 'self'")
  for (const page of pages) {
    const html = await read(page)
    for (const [, body] of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)) {
      const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`
      assert.ok(styleSrc.includes("'unsafe-inline'") || styleSrc.includes(hash), `${page}: inline <style> hash ${hash} is missing from style-src; add it to deploy/nginx-portfolio.conf (and the VPS vhost)`)
    }
  }
})

// Attribute names of every tag, split the way an HTML parser does: whitespace or "/" separates attributes, and none is
// needed after a closing quote. Every "<" and letter starts a tag here, even in comments and quoted values, so a tag
// this misreads cannot hide the next one.
function eventAttributes(html) {
  const found = []
  for (const tag of html.matchAll(/<[a-z][^\t\n\f\r />]*/gi)) {
    const attribute = /[\t\n\f\r /]*([^\t\n\f\r />][^\t\n\f\r />=]*)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r >"'][^\t\n\f\r >]*))?/y
    attribute.lastIndex = tag.index + tag[0].length
    for (let match = attribute.exec(html); match; match = attribute.exec(html)) {
      if (/^on/i.test(match[1])) found.push(`${tag[0]} ${match[1]}`)
    }
  }
  return found
}

test('event attributes are found however they are separated, and only in tags', () => {
  for (const html of [
    '<svg/onload="alert(1)"></svg>',
    '<svg onload="alert(1)"></svg>',
    '<svg\n\tONLOAD\n=\nalert(1)>',
    '<img src="x"onerror="alert(1)">',
    "<img alt='a > b'/onerror='alert(1)'>",
    '<img src=x / onerror=alert(1)>',
    '<img alt=""//onerror=alert(1)>',
    '<body onpageshow>',
    '<p title="unclosed><svg/onload=alert(1)>',
  ]) {
    assert.equal(eventAttributes(html).length, 1, html)
  }
  for (const html of ['<p>Turn on = off</p>', '<a href="/on/onload=x">on</a>', '<a href=/x/onload=1>', '<p title="set onload=x">', '<p data-on="x" content="x">']) {
    assert.deepEqual(eventAttributes(html), [], html)
  }
})

test('inline scripts fit the Content-Security-Policy in the Nginx reference config', async () => {
  const conf = await readFile(new URL('../deploy/nginx-portfolio.conf', import.meta.url), 'utf8')
  const location = cspFromNginxConf(conf)
  const scriptSrc = directive(location, 'script-src')
  assert.ok(scriptSrc.length > 0, 'script-src is not set')

  for (const page of pages) {
    const html = await read(page)
    assert.deepEqual(eventAttributes(html), [], `${page}: inline event handlers are blocked by script-src`)
    for (const [, attributes, body] of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)) {
      const type = attributes.match(/\btype="([^"]*)"/)?.[1] ?? 'text/javascript'
      const src = attributes.match(/\bsrc="([^"]*)"/)?.[1]
      if (src !== undefined) {
        assert.ok(scriptSrc.includes("'self'") && /^\/(?!\/)/.test(src), `${page}: script ${src} is not same-origin`)
      } else if (['module', 'text/javascript', 'application/javascript'].includes(type)) {
        const hash = `'sha256-${createHash('sha256').update(body).digest('base64')}'`
        assert.ok(scriptSrc.includes("'unsafe-inline'") || scriptSrc.includes(hash), `${page}: executable inline script is blocked by script-src`)
      } else {
        assert.equal(type, 'application/ld+json', `${page}: unexpected inline script type ${type}`)
      }
    }
  }
})

test('ids are unique, ARIA references resolve and new-tab links cannot reach the opener', async () => {
  for (const page of [...PAGES.map(pagePath), '404.html']) {
    const html = await readFile(new URL(`../dist/${page}`, import.meta.url), 'utf8')
    const ids = [...html.matchAll(/\sid="([^"]*)"/g)].map(([, id]) => id)
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], `${page}: duplicate ids`)
    for (const [, attribute, value] of html.matchAll(/\s(aria-controls|aria-labelledby|aria-describedby)="([^"]*)"/g)) {
      for (const id of value.split(/\s+/)) assert.ok(ids.includes(id), `${page}: ${attribute} points to missing id ${id}`)
    }
    for (const [tag] of html.matchAll(/<a\b[^>]*\starget="_blank"[^>]*>/g)) {
      assert.match(tag, /\srel="[^"]*\b(noopener|noreferrer)\b/, `${page}: ${tag}`)
    }
  }
})
