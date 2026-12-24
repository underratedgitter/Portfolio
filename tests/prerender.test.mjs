import { readdir, readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { profile, skillGroups } from '../src/data/content.ts'

test('the built homepage contains visible, usable content without JavaScript', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  assert.match(html, /<div id="root">[\s\S]*?<main id="main">/)
  assert.match(html, /id="work"/)
  assert.match(html, /id="experience"/)
  assert.match(html, /id="contact"/)
  assert.match(html, /<noscript>[\s\S]*opacity:\s*1\s*!important[\s\S]*<\/noscript>/)
  assert.match(html, /<noscript>[\s\S]*transform:\s*none\s*!important[\s\S]*#mobile-menu\s*\{\s*display:\s*flex\s*!important/)
})

test('without JavaScript the mobile menu does not repeat the desktop nav on wide screens', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const rules = html.match(/<noscript>\s*<style>([\s\S]*?)<\/style>/)?.[1] ?? ''
  // The always-open mobile menu is forced on by the rule above; from `sm` (40rem) up it must hide again.
  assert.match(rules, /@media\s*\(min-width:\s*40rem\)\s*\{\s*#mobile-menu\s*\{\s*display:\s*none\s*!important/)
})

test('without JavaScript the case-study steps are shown and their inert toggle is hidden', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const rules = html.match(/<noscript>\s*<style>([\s\S]*?)<\/style>/)?.[1] ?? ''
  assert.match(html, /id="aegis-how"[^>]*\bhidden\b/, 'the steps ship collapsed, so only the noscript rules can reveal them')
  assert.match(rules, /\[id\$="?-how"?\]\s*\{\s*display:\s*block\s*!important/)
  assert.match(rules, /button\[aria-controls\$="?-how"?\]\s*\{\s*display:\s*none\s*!important/)
})

test('without JavaScript the case-study diagrams show their lines, not just their labels', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const rules = html.match(/<noscript>\s*<style>([\s\S]*?)<\/style>/)?.[1] ?? ''
  // Lines prerender undrawn: a zero-length dash, which the noscript opacity rule alone does not undo.
  assert.ok(html.includes('stroke-dasharray="0 1"'), 'drawn lines should prerender with a zero-length dash')
  assert.match(rules, /svg\s+\[stroke-dasharray=["']0 1["']\]\s*\{\s*stroke-dasharray:\s*none\s*!important/)
})

test('every project is listed, every case study has its own diagram and steps', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  for (const name of ['Aegis', 'SocietyOS', 'Terraform AWS ECS Platform', 'RAG Teaching Assistant', 'Mailroom', 'Drift', 'Meridian Chronometer', 'Event Horizon', 'Text-to-Audio Generator']) {
    assert.ok(html.includes(`>${name}<`), `${name} is missing`)
  }
  for (const plate of ['Incident flow', 'Visitor to gate', 'Campaign to inbox']) {
    assert.ok(html.includes(`aria-label="${plate} diagram"`), `${plate} diagram is missing`)
  }
  assert.doesNotMatch(html, /architecture plate pending/)
  assert.equal(html.match(/How it works/g)?.length, 3)
  assert.ok(html.includes('href="https://underratedgitter.github.io/Meridian-Chronometer/"'))
  assert.ok(html.includes('href="https://underratedgitter.github.io/Event-Horizon/"'))
})

test('SocietyOS, Aegis and Mailroom come first, each with its problem, what was built, and links', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const order = ['SocietyOS', 'Aegis', 'Mailroom', 'Terraform AWS ECS Platform'].map((name) => html.search(new RegExp(`<h3[^>]*><a[^>]*>${name}<`)))
  assert.ok(order.every((position) => position > 0), 'a featured project is missing')
  assert.deepEqual([...order].sort((a, b) => a - b), order, 'featured projects are out of order')
  assert.equal(html.match(/>Problem</g)?.length, 3)
  assert.equal(html.match(/>What I built</g)?.length, 3)
  for (const repo of ['SocietyOS', 'Aegis', 'Mailroom-']) {
    assert.ok(html.includes(`href="https://github.com/underratedgitter/${repo}"`), `${repo} link is missing`)
  }
})

test('reduced-motion visitors see the hero at once, before and during hydration', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  // The decorative SVG graphic runs its own animations, so only the hero's own markup is checked.
  const hero = (html.match(/<section id="top"[\s\S]*?<\/section>/)?.[0] ?? '').replace(/<svg[\s\S]*?<\/svg>/g, '')
  const hidden = [...hero.matchAll(/<[a-z]+\b[^>]*\bstyle="[^"]*(?:opacity:\s*0|translateY\(110%\))[^"]*"[^>]*>/g)].map(([tag]) => tag)
  assert.ok(hidden.length > 0, 'the hero should prerender its entry animations hidden')
  for (const tag of hidden) assert.match(tag, /class="[^"]*\bmotion-entry\b/, tag)

  const assets = new URL('../dist/assets/', import.meta.url)
  const [name] = (await readdir(assets)).filter((file) => file.endsWith('.css'))
  const css = await readFile(new URL(name, assets), 'utf8')
  const rule = css.indexOf('.motion-entry')
  assert.ok(rule > -1, '.motion-entry is not styled')
  const media = css.lastIndexOf('@media', rule)
  const between = css.slice(media, rule)
  assert.match(between, /^@media\s*\(prefers-reduced-motion:\s*reduce\)/)
  assert.equal(between.split('{').length - between.split('}').length, 1, 'rule is not directly inside the media query')
  assert.match(css.slice(rule, css.indexOf('}', rule)), /opacity:\s*1\s*!important[^}]*transform:\s*none\s*!important/)
})

test('each hero packet has its own route and stays invisible until its animation starts', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const packets = html.match(/<rect data-packet="\d+"[^>]*>/g) ?? []
  assert.equal(packets.length, 3)
  const routes = packets.map((packet) => packet.match(/offset-path:path\(&quot;(M[\d.]+ [\d.]+(?: L[\d.]+ [\d.]+)+)&quot;\)/)?.[1])
  assert.ok(routes.every(Boolean), 'a packet has no route to follow')
  assert.equal(new Set(routes).size, 3)
  for (const packet of packets) assert.match(packet, / opacity="0"/)
})

test('toolkit cells fill complete rows of 12 columns, and only the last in a row drops its right-hand rule', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const toolkit = html.slice(html.indexOf('id="toolkit"'), html.indexOf('id="about"'))
  const cells = toolkit.split(/(?=<div class="[^"]*lg:col-span-)/).slice(1)
  assert.equal(cells.length, skillGroups.length)
  let column = 0
  for (const cell of cells) {
    column += Number(cell.match(/lg:col-span-(\d+)/)[1])
    assert.ok(column <= 12, 'a cell wraps and leaves a gap')
    assert.equal(/lg:hidden/.test(cell), column === 12)
    if (column === 12) column = 0
  }
  assert.equal(column, 0, 'the last row is not full')
})

test('the hero links to GitHub and says what roles I am open to', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const hero = html.match(/<section id="top"[\s\S]*?<\/section>/)?.[0] ?? ''
  assert.ok(hero.includes(`href="${profile.github}"`))
  assert.ok(hero.includes(profile.availability))
})

test('without JavaScript the command palette leaves no inert button behind', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8')
  const button = html.match(/<button[^>]*aria-label="Open command palette"[^>]*>/)?.[0] ?? ''
  assert.match(button, /class="[^"]*\binvisible\b/)
  assert.match(html, /<dialog[^>]*aria-label="Command palette"[^>]*><\/dialog>/)
})
