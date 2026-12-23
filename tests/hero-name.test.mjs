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
const WIDTHS = [320, 360, 375, 390, 414, 640, 768, 1024, 1280, 1440]

let site, chrome, profile, socket
let lastId = 0
const replies = new Map()

function send(method, params = {}, sessionId) {
  const id = ++lastId
  socket.send(JSON.stringify({ id, method, params, sessionId }))
  return new Promise((resolve, reject) => replies.set(id, { resolve, reject }))
}

before(async () => {
  site = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 4319, open: false } })
  profile = await mkdtemp(join(tmpdir(), 'hero-name-'))
  chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const endpoint = await new Promise((resolve, reject) => {
    chrome.on('error', (error) => reject(new Error(`This test needs Chrome; set CHROME_PATH to its location (${error.message})`)))
    chrome.on('exit', (code) => reject(new Error(`Chrome exited with code ${code} before it was ready`)))
    createInterface({ input: chrome.stderr }).on('line', (line) => {
      const url = line.match(/DevTools listening on (ws:\S+)/)?.[1]
      if (url) resolve(url)
    })
  })
  socket = new WebSocket(endpoint)
  await once(socket, 'open')
  socket.addEventListener('message', ({ data }) => {
    const { id, result, error } = JSON.parse(data)
    if (error) replies.get(id)?.reject(new Error(error.message))
    else replies.get(id)?.resolve(result)
    replies.delete(id)
  })
}, { timeout: 30_000 })

after(async () => {
  socket?.close()
  if (chrome?.pid && chrome.exitCode === null) {
    chrome.kill()
    await once(chrome, 'exit')
  }
  await site?.close()
  if (profile) await rm(profile, { recursive: true, force: true, maxRetries: 5 })
})

// Runs in the page before its own scripts: `cutOff()` is how many pixels of the name fall outside its line or the
// screen, and `intro` keeps the worst value of every frame from the first one that has the name.
function watchName() {
  window.cutOff = () => {
    const line = document.querySelector('h1 > span')
    if (!line) return 0
    const range = document.createRange()
    range.selectNodeContents(line.firstElementChild)
    const name = range.getBoundingClientRect()
    const box = line.getBoundingClientRect()
    return Math.max(box.left - name.left, name.right - box.right, -name.left, name.right - document.documentElement.clientWidth)
  }
  window.intro = { frames: 0, cutOff: -Infinity }
  requestAnimationFrame(function sample() {
    if (document.querySelector('h1 > span')) {
      window.intro.frames++
      window.intro.cutOff = Math.max(window.intro.cutOff, window.cutOff())
    }
    requestAnimationFrame(sample)
  })
}

async function measure({ font = 'headline', textSize = 1, enlarge = false }) {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
  const page = (method, params) => send(method, params, sessionId)
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await page('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
    return result.value
  }
  // Chrome only honours text-size-adjust, used by `enlarge`, on mobile screens.
  const resize = (width) => page('Emulation.setDeviceMetricsOverride', { width, height: 800, deviceScaleFactor: 1, mobile: enlarge })

  await page('Page.enable')
  await page('Network.enable')
  // Background tabs get no animation frames, and the tabs in this test load side by side.
  await page('Emulation.setFocusEmulationEnabled', { enabled: true })
  if (font === 'fallback') await page('Network.setBlockedURLs', { urls: ['*akira-expanded*'] })
  await page('Page.setFontSizes', { fontSizes: { standard: 16 * textSize } })
  await page('Page.addScriptToEvaluateOnNewDocument', { source: `(${watchName})()` })
  await resize(WIDTHS[0])
  await page('Page.navigate', { url: site.resolvedUrls.local[0] })

  // The intro is over once the name has settled at its resting place.
  const settled = await evaluate(`new Promise((resolve) => {
    const started = performance.now()
    const check = () => {
      const name = document.querySelector('h1 > span > span')
      const done = window.intro?.frames > 1 && name && document.fonts.status === 'loaded' && ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(getComputedStyle(name).transform)
      if (done || performance.now() - started > 10000) resolve(Boolean(done))
      else setTimeout(check, 50)
    }
    check()
  })`)
  assert.ok(settled, 'the intro never finished')
  assert.equal(await evaluate('getComputedStyle(document.documentElement).fontSize'), `${16 * textSize}px`)
  const status = await evaluate(`[...document.fonts].find((face) => face.family.includes('Akira')).status`)
  assert.equal(status, font === 'fallback' ? 'error' : 'loaded')

  if (enlarge) {
    const grew = await evaluate(`(() => {
      const line = document.querySelector('h1 > span')
      const before = line.offsetHeight
      document.head.insertAdjacentHTML('beforeend', '<style>:root { text-size-adjust: 200% !important }</style>')
      return line.offsetHeight / before
    })()`)
    assert.ok(grew > 1.9, `Chrome did not enlarge the name (${grew}x)`)
  }

  const problems = []
  const intro = await evaluate('window.intro.cutOff')
  if (intro > 0.5) problems.push(`${WIDTHS[0]}px, during the intro: ${intro.toFixed(1)}px cut off`)
  for (const width of WIDTHS) {
    await resize(width)
    const { cutOff, sideways } = await evaluate(`({ cutOff: window.cutOff(), sideways: document.documentElement.scrollWidth - innerWidth })`)
    if (cutOff > 0.5) problems.push(`${width}px: ${cutOff.toFixed(1)}px cut off`)
    if (sideways > 0) problems.push(`${width}px: the page scrolls ${sideways}px sideways`)
  }
  await send('Target.closeTarget', { targetId })
  return problems
}

const CASES = {
  'the headline font': {},
  'the fallback font': { font: 'fallback' },
  'the headline font and a 200% browser font size': { textSize: 2 },
  'the fallback font and a 200% browser font size': { font: 'fallback', textSize: 2 },
  // Firefox's text-only zoom and iOS text size multiply every font size, even ones set from the layout width.
  'all text enlarged to 200% after layout': { enlarge: true },
}

for (const [name, options] of Object.entries(CASES)) {
  test(`the whole hero name is visible at every width, with ${name}`, { timeout: 30_000 }, async () => {
    assert.deepEqual(await measure(options), [])
  })
}
