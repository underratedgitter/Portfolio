import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { preview } from 'vite'

// Lays the built page out in a real Chrome (CHROME_PATH, or the local install Lighthouse also uses), driven over
// the DevTools protocol, because only a browser can tell whether text fits.
const CHROME = process.env.CHROME_PATH ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome')
// Two phones, the `sm` breakpoint (where the maximum size doubles), a tablet and a desktop.
const WIDTHS = [320, 375, 640, 768, 1280]

let site, chrome, exited, profile, socket
let lastId = 0
const replies = new Map()
const heldFonts = new Map()

function send(method, params = {}, sessionId) {
  if (socket?.readyState !== WebSocket.OPEN) return Promise.reject(new Error('Chrome is not connected'))
  const id = ++lastId
  socket.send(JSON.stringify({ id, method, params, sessionId }))
  return new Promise((resolve, reject) => replies.set(id, { resolve, reject }))
}

function receive({ data }) {
  const { id, result, error, method, params, sessionId } = JSON.parse(data)
  if (method === 'Fetch.requestPaused') heldFonts.set(sessionId, [...(heldFonts.get(sessionId) ?? []), params.requestId])
  if (error) replies.get(id)?.reject(new Error(error.message))
  else replies.get(id)?.resolve(result)
  replies.delete(id)
}

before(async () => {
  site = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 4319, open: false } })
  profile = await mkdtemp(join(tmpdir(), 'hero-name-'))
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  // Settles once however Chrome ends: it exits, a signal kills it, or it never starts.
  exited = new Promise((resolve) => {
    chrome.once('error', (error) => resolve(error.message))
    chrome.once('exit', (code, signal) => resolve(`it ended with ${signal ?? `code ${code}`}`))
  })
  const endpoint = await new Promise((resolve, reject) => {
    exited.then((reason) => reject(new Error(`This test needs Chrome; set CHROME_PATH to its location (${reason})`)))
    createInterface({ input: chrome.stderr }).on('line', (line) => {
      const url = line.match(/DevTools listening on (ws:\S+)/)?.[1]
      if (url) resolve(url)
    })
  })
  socket = new WebSocket(endpoint)
  socket.addEventListener('message', receive)
  socket.addEventListener('close', () => {
    for (const { reject } of replies.values()) reject(new Error('Chrome disconnected'))
    replies.clear()
  })
  await once(socket, 'open')
}, { timeout: 30_000 })

after(async () => {
  try {
    chrome?.kill()
    const force = setTimeout(() => chrome?.kill('SIGKILL'), 5_000)
    await exited
    clearTimeout(force)
  } finally {
    await site?.close()
    if (profile) await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}, { timeout: 30_000 })

// Runs in the page before its own scripts and records every frame that has the name, so the whole intro is covered:
// how many pixels of the name fall outside its line or the screen, how far the page scrolls sideways, and the
// heading's heights (more than one means the name changed its number of lines and moved the page).
function watchName(enlarge) {
  if (enlarge) {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync(':root { text-size-adjust: 200% !important }')
    document.adoptedStyleSheets = [sheet]
  }
  window.seen = { moving: false, settled: false, cutOff: 0, sideways: 0, heights: [] }
  requestAnimationFrame(function sample() {
    const line = document.querySelector('h1 > span')
    if (line) {
      const range = document.createRange()
      range.selectNodeContents(line.firstElementChild)
      const name = range.getBoundingClientRect()
      const box = line.getBoundingClientRect()
      const { clientWidth, scrollWidth } = document.documentElement
      const moving = !['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(line.firstElementChild).transform)
      window.seen.settled = window.seen.moving && !moving
      window.seen.moving ||= moving
      window.seen.cutOff = Math.max(window.seen.cutOff, box.left - name.left, name.right - box.right, -name.left, name.right - clientWidth)
      window.seen.sideways = Math.max(window.seen.sideways, scrollWidth - clientWidth)
      if (!window.seen.heights.includes(line.offsetHeight)) window.seen.heights.push(line.offsetHeight)
    }
    requestAnimationFrame(sample)
  })
}

async function load({ width, lateFont = false, fontSize = 16, enlarge = false }) {
  // Its own browser context: an empty cache, and no waiting for the other tabs' connections.
  const { browserContextId } = await send('Target.createBrowserContext')
  const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const page = (method, params) => send(method, params, sessionId)
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }
  // Resolves two frames after the condition holds, so the watcher has seen the result.
  const until = (condition) => evaluate(`new Promise((resolve, reject) => {
    const started = performance.now()
    const check = () => {
      if (${condition}) requestAnimationFrame(() => requestAnimationFrame(resolve))
      else if (performance.now() - started > 20000) reject(new Error('timed out at ${width}px'))
      else setTimeout(check, 50)
    }
    check()
  })`)
  const usesHeadlineFont = async () => {
    const { root } = await page('DOM.getDocument')
    const { nodeId } = await page('DOM.querySelector', { nodeId: root.nodeId, selector: 'h1 > span > span' })
    return (await page('CSS.getPlatformFontsForNode', { nodeId })).fonts.every((font) => font.isCustomFont)
  }

  await page('Page.enable')
  await page('DOM.enable')
  await page('CSS.enable')
  // Background tabs get no animation frames, and the tabs in this test load side by side.
  await page('Emulation.setFocusEmulationEnabled', { enabled: true })
  // Chrome only honours text-size-adjust, used by `enlarge`, on mobile screens.
  await page('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: enlarge })
  // The intro must play even on a computer set to reduce motion.
  await page('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] })
  await page('Page.setFontSizes', { fontSizes: { standard: fontSize } })
  if (lateFont) await page('Fetch.enable', { patterns: [{ urlPattern: '*akira-expanded*' }] })
  await page('Page.addScriptToEvaluateOnNewDocument', { source: `(${watchName})(${enlarge})` })
  await page('Page.navigate', { url: site.resolvedUrls.local[0] })

  // The intro is over once the name has moved and come to rest.
  await until('window.seen?.settled')
  assert.equal(await usesHeadlineFont(), !lateFont, `${width}px: wrong font during the intro`)
  if (lateFont) {
    for (const requestId of heldFonts.get(sessionId)) await page('Fetch.continueRequest', { requestId })
    await until(`[...document.fonts].find((face) => face.family.includes('Akira')).status === 'loaded'`)
  }

  assert.equal(await evaluate('getComputedStyle(document.documentElement).fontSize'), `${enlarge ? fontSize * 2 : fontSize}px`)
  const { cutOff, sideways, heights } = await evaluate('window.seen')
  await send('Target.disposeBrowserContext', { browserContextId })
  return [
    cutOff > 0.5 && `${width}px: ${cutOff.toFixed(1)}px cut off`,
    sideways > 0 && `${width}px: the page scrolls ${sideways}px sideways`,
    heights.length > 1 && `${width}px: the heading changed height, ${heights.join(' to ')}px`,
  ].filter(Boolean)
}

const TEXT = {
  'normal text': {},
  'a 200% browser font size': { fontSize: 32 },
  // Firefox's text-only zoom and iOS text size multiply every font size, even ones set from the layout width.
  'all text enlarged to 200% after layout': { enlarge: true },
}

for (const [text, options] of Object.entries(TEXT)) {
  for (const lateFont of [false, true]) {
    test(`the whole hero name shows and stays put, with ${text}${lateFont ? ' and a late headline font' : ''}`, { timeout: 60_000 }, async () => {
      const problems = await Promise.all(WIDTHS.map((width) => load({ width, lateFont, ...options })))
      assert.deepEqual(problems.flat(), [])
    })
  }
}
