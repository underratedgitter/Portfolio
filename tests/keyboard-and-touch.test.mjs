import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { emailAddress } from '../src/data/contact.ts'
import { projects } from '../src/data/content.ts'
import { startBrowser } from './support/browser.mjs'

const featured = projects.filter((project) => project.featured)
const PALETTE = 'dialog[aria-label="Command palette"]'
const SEARCH = `${PALETTE} input`
const LIST = `${PALETTE} [role="listbox"]`

let browser
before(async () => {
  browser = await startBrowser()
}, { timeout: 30_000 })
after(() => browser?.close(), { timeout: 30_000 })

async function openPage(t, options) {
  const page = await browser.open(options)
  t.after(() => page.close())
  return page
}

async function openPalette(page) {
  await page.press('k', 'ctrl')
  await page.until(`document.activeElement.matches('${SEARCH}')`)
}

// What has focus, and whether all of it can be seen: inside the window and not behind the header or the diagram.
const FOCUSED = `(() => {
  const element = document.activeElement
  const { left, right, top, bottom, width } = element.getBoundingClientRect()
  const covered = [top + 1, (top + bottom) / 2, bottom - 1].some((y) => document.elementFromPoint(left + Math.min(width / 2, 20), y)?.closest('header, article > a'))
  return {
    step: element.matches('[id$="-how"] li > button') ? [...element.closest('ol').querySelectorAll('button')].indexOf(element) + 1 : null,
    project: element.closest('article')?.querySelector('[id$="-how"]')?.id.replace('-how', ''),
    toggle: element.matches('[aria-controls$="-how"]'),
    text: element.textContent.slice(0, 40),
    visible: !covered && top >= 0 && bottom <= innerHeight && left >= 0 && right <= innerWidth,
  }
})()`

for (const [width, height] of [[320, 568], [375, 667], [667, 375], [1280, 800]]) {
  test(`every opened step is in view when tabbing through it either way, at ${width}x${height}`, { timeout: 60_000 }, async (t) => {
    const page = await openPage(t, { width, height })
    for (const { id, how } of featured) {
      await page.evaluate(`document.querySelector('[aria-controls="${id}-how"]').focus()`)
      await page.press('Enter')
      await page.until(`document.querySelector('[aria-controls="${id}-how"]').ariaExpanded === 'true'`)

      const visit = async (...modifiers) => {
        await page.press('Tab', ...modifiers)
        const focused = await page.evaluate(FOCUSED)
        if (focused.project === id) assert.ok(focused.visible, `${id}: "${focused.text}" has focus but is not fully in view`)
        return focused
      }
      const steps = how.map((_, i) => i + 1)
      const forwards = []
      for (const _ of steps) forwards.push((await visit()).step)
      assert.deepEqual(forwards, steps, `${id}: Tab from the button that opened the steps must go through them`)

      await page.press('Tab')
      const backwards = []
      for (const _ of steps) backwards.push((await visit('shift')).step)
      assert.deepEqual(backwards, steps.toReversed(), `${id}: Shift+Tab must come back through the steps`)
      assert.ok((await visit('shift')).toggle, `${id}: Shift+Tab from the first step must return to the button`)
      // The links above the steps sit behind the same diagram.
      while ((await visit('shift')).project === id);
    }
  })
}

test('without JavaScript the steps are plain text, not buttons that do nothing', async (t) => {
  const page = await openPage(t, { width: 375, height: 667, javascript: false })
  const steps = await page.evaluate(`[...document.querySelectorAll('[id$="-how"] ol > li')].map((step) => step.checkVisibility() && step.textContent)`)
  assert.deepEqual(steps, featured.flatMap(({ how }) => how.map((step, i) => String(i + 1).padStart(2, '0') + step)))
  assert.equal(await page.evaluate(`document.querySelectorAll('[id$="-how"] :is(button, a, [tabindex])').length`), 0)
})

test('Tab in the palette never lands on the list, where the arrow keys and Enter would do nothing', async (t) => {
  for (const [width, height] of [[320, 568], [1280, 800]]) {
    const page = await openPage(t, { width, height })
    await openPalette(page)
    assert.ok(await page.evaluate(`document.querySelector('${LIST}').scrollHeight > document.querySelector('${LIST}').clientHeight`), 'the list must scroll for this test to mean anything')
    for (let i = 0; i < 4; i++) {
      await page.press('Tab')
      assert.ok(!(await page.evaluate(`document.querySelector('${LIST}').contains(document.activeElement)`)), `Tab ${i + 1} at ${width}px`)
    }
  }
})

test('after a click on a command that keeps the palette open, the arrow keys still work', async (t) => {
  const page = await openPage(t, { width: 1280, height: 800 })
  await openPalette(page)
  await page.click('#command-email')
  assert.ok(await page.evaluate(`document.activeElement.matches('${SEARCH}')`))
  await page.press('ArrowDown')
  assert.equal(await page.evaluate(`document.querySelector('${LIST} [aria-selected="true"]') === document.querySelector('${LIST}').firstElementChild`), true)
})

test('the palette shortcut keeps an open palette and the search typed into it', async (t) => {
  const page = await openPage(t, { width: 1280, height: 800 })
  for (const modifier of ['ctrl', 'meta']) {
    await openPalette(page)
    await page.type('aegis')
    await page.press('k', modifier)
    assert.deepEqual(await page.evaluate(`({ open: document.querySelector('${PALETTE}').open, search: document.querySelector('${SEARCH}')?.value })`), { open: true, search: 'aegis' }, modifier)
    await page.press('Escape')
    await page.until(`!document.querySelector('${SEARCH}')`)
  }
})

test('on a phone the menu opens the palette, and closing it returns to the menu button', async (t) => {
  const page = await openPage(t, { width: 375, height: 667, touch: true })
  await page.click('[aria-controls="mobile-menu"]')
  await page.until(`document.querySelector('#mobile-menu').checkVisibility()`)
  await page.click('#mobile-menu button')
  await page.until(`document.activeElement.matches('${SEARCH}')`)
  assert.equal(await page.evaluate(`document.querySelector('#mobile-menu').checkVisibility()`), false)
  assert.equal(await page.evaluate(`document.querySelector('${PALETTE} button').innerText`), 'Close', 'a phone has no Esc key')
  await page.click(`${PALETTE} button`)
  await page.until(`document.activeElement.matches('[aria-controls="mobile-menu"]')`)
})

test('without JavaScript the phone menu offers no palette', async (t) => {
  const page = await openPage(t, { width: 375, height: 667, javascript: false })
  assert.equal(await page.evaluate(`document.querySelector('#mobile-menu').checkVisibility()`), true)
  assert.equal(await page.evaluate(`document.querySelectorAll('#mobile-menu button').length`), 0)
})

test('without clipboard access the whole email address fits in the palette on a small phone', async (t) => {
  const page = await openPage(t, { width: 320, height: 568 })
  await page.evaluate(`Object.defineProperty(navigator, 'clipboard', { value: undefined })`)
  await openPalette(page)
  // Email is the last command, so the arrow leaves it at the very bottom of the list, where the address has to fit too.
  await page.press('ArrowUp')
  await page.press('Enter')
  await page.until(`document.querySelector('#command-email').textContent.includes(${JSON.stringify(emailAddress())})`)
  const cutOff = await page.evaluate(`(() => {
    const list = document.querySelector('${LIST}')
    const box = list.getBoundingClientRect()
    const address = document.querySelector('#command-email').lastElementChild.getBoundingClientRect()
    return { sideways: list.scrollWidth - list.clientWidth, below: Math.max(0, Math.round(address.bottom - box.bottom)), right: Math.max(0, Math.round(address.right - box.right)) }
  })()`)
  assert.deepEqual(cutOff, { sideways: 0, below: 0, right: 0 })
})
