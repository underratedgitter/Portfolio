import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PAGES, personJsonLd } from '../scripts/seo.mjs'

const dist = new URL('../dist/', import.meta.url)
const read = (path) => readFile(new URL(path, dist), 'utf8')
const pagePath = (page) => (page.endsWith('/') ? `${page.slice(1)}index.html` : page.slice(1))
const pages = [...PAGES.map(pagePath), '404.html']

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

test('the homepage carries exactly the generated JSON-LD', async () => {
  const html = await read('index.html')
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  assert.equal(blocks.length, 1)
  assert.deepEqual(JSON.parse(blocks[0][1]), JSON.parse(JSON.stringify(personJsonLd())))
})

test('the sitemap lists pages that exist in the build', async () => {
  const xml = await read('sitemap.xml')
  const locs = [...xml.matchAll(/<loc>([^<]*)<\/loc>/g)].map(([, loc]) => loc)
  assert.deepEqual(locs, PAGES.map((page) => `https://thepatelsuraj.dev${page}`))
  for (const page of PAGES) assert.ok(await exists(pagePath(page)), `${page} is not built`)
})

test('inline scripts fit the Content-Security-Policy in the Nginx reference config', async () => {
  const conf = await readFile(new URL('../deploy/nginx-portfolio.conf', import.meta.url), 'utf8')
  const policies = [...conf.matchAll(/add_header Content-Security-Policy "([^"]*)"/g)].map(([, policy]) => policy)
  assert.ok(policies.length > 0, 'no Content-Security-Policy found')
  const location = policies[policies.length - 1]
  assert.ok(policies.every((policy) => policy === location), 'every location should send the same policy')
  const scriptSrc = location.split(';').map((part) => part.trim().split(/\s+/)).find(([name]) => name === 'script-src')?.slice(1) ?? []
  assert.ok(scriptSrc.length > 0, 'script-src is not set')

  for (const page of pages) {
    const html = await read(page)
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, `${page}: inline event handlers are blocked by script-src`)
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
  for (const page of ['index.html', 'resume/index.html', '404.html']) {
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
