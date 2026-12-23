import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { projects } from '../src/data/content.ts'

let server
let ProjectPlate
before(async () => {
  server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
  ;({ ProjectPlate } = await server.ssrLoadModule('/src/components/ProjectPlate.tsx'))
})
after(() => server.close())

// The labels in each part of a drawing, and whether that part is dimmed.
function parts(id, activeStep) {
  const html = renderToStaticMarkup(createElement(ProjectPlate, { id, activeStep }))
  return html.split(/(?=<g class="transition-opacity)/).slice(1).map((part) => ({
    dimmed: /^<g class="[^"]*\bopacity-25\b/.test(part),
    labels: [...part.matchAll(/<text[^>]*>([^<]*)</g)].map(([, label]) => label),
  }))
}
const lit = (id, step) => parts(id, step).filter(({ dimmed }) => !dimmed).flatMap(({ labels }) => labels)

test('without an active step the whole drawing is shown', () => {
  for (const { id } of projects.filter(({ featured }) => featured)) {
    assert.ok(parts(id).length > 1, id)
    assert.ok(parts(id).every(({ dimmed }) => !dimmed), id)
  }
})

test('every step of a featured project lights its own part of the drawing and dims the rest', () => {
  for (const { id, how } of projects.filter(({ featured }) => featured)) {
    const seen = new Set()
    how.forEach((_, step) => {
      const labels = lit(id, step)
      assert.ok(labels.length > 0, `${id} step ${step + 1} lights nothing`)
      assert.ok(parts(id, step).some(({ dimmed }) => dimmed), `${id} step ${step + 1} dims nothing`)
      seen.add(labels.join())
    })
    assert.equal(seen.size, how.length, `${id}: two steps light the same part`)
  }
})

test('steps light the nodes they describe', () => {
  assert.ok(lit('societyos', 3).includes('redeem once'))
  assert.ok(!lit('societyos', 3).includes('verify'))
  assert.ok(lit('aegis', 2).includes('03  investigate'))
  assert.deepEqual(lit('mailroom', 0), ['your SMTP'])
})
