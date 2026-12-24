import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { setTimeout as sleep } from 'node:timers/promises'
import { preview } from 'vite'

// Opens the built site in a real Chrome (CHROME_PATH, or the local install Lighthouse also uses) and drives it with
// real key presses and taps over the DevTools protocol.
const CHROME = process.env.CHROME_PATH ?? (process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome')
const MODIFIERS = { ctrl: 2, meta: 4, shift: 8 }
const KEYS = { Tab: 9, Enter: 13, Escape: 27, ArrowUp: 38, ArrowDown: 40, k: 75 }

/** Starts the site and the browser; `close` stops both, so call it in an `after` hook. */
export async function startBrowser() {
  const site = await preview({ logLevel: 'silent', preview: { host: '127.0.0.1', port: 4329, open: false } })
  const profile = await mkdtemp(join(tmpdir(), 'site-browser-'))
  const chrome = spawn(CHROME, ['--headless=new', '--no-sandbox', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] })
  const replies = new Map()
  // Settles once however Chrome ends, and fails whatever was still waiting for it.
  const ended = new Promise((resolve) => {
    chrome.once('error', resolve)
    chrome.once('exit', (code, signal) => resolve(new Error(`Chrome ended with ${signal ?? `code ${code}`}`)))
  }).then((error) => {
    for (const { reject } of replies.values()) reject(error)
    replies.clear()
    return error
  })

  async function close() {
    chrome.kill()
    const force = setTimeout(() => chrome.kill('SIGKILL'), 5_000)
    await ended
    clearTimeout(force)
    await site.close()
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }

  let socket
  try {
    const endpoint = await new Promise((resolve, reject) => {
      ended.then((cause) => reject(new Error('These tests need Chrome; set CHROME_PATH to its location', { cause })))
      createInterface({ input: chrome.stderr }).on('line', (line) => {
        const url = line.match(/DevTools listening on (ws:\S+)/)?.[1]
        if (url) resolve(url)
      })
    })
    socket = new WebSocket(endpoint)
    await once(socket, 'open')
  } catch (error) {
    await close()
    throw error
  }

  socket.addEventListener('message', ({ data }) => {
    const { id, result, error } = JSON.parse(data)
    if (error) replies.get(id)?.reject(new Error(error.message))
    else replies.get(id)?.resolve(result)
    replies.delete(id)
  })
  let lastId = 0
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      if (socket.readyState !== WebSocket.OPEN) return reject(new Error('Chrome is not connected'))
      replies.set(++lastId, { resolve, reject })
      socket.send(JSON.stringify({ id: lastId, method, params, sessionId }))
    })

  /** Opens the homepage in its own tab. Reduced motion makes scrolling instant, so positions can be read at once. */
  async function open({ width, height, touch = false, javascript = true }) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const command = (method, params) => send(method, params, sessionId)

    async function evaluate(expression) {
      const { result, exceptionDetails } = await command('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text)
      return result.value
    }
    // Polls from here, not in the page, because a page without JavaScript runs no timers.
    async function until(condition) {
      const deadline = Date.now() + 10_000
      while (!(await evaluate(condition))) {
        if (Date.now() > deadline) throw new Error(`Timed out at ${width}x${height} waiting for: ${condition}`)
        await sleep(25)
      }
    }
    async function press(key, ...modifiers) {
      const event = { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key, windowsVirtualKeyCode: KEYS[key], modifiers: modifiers.reduce((sum, name) => sum + MODIFIERS[name], 0) }
      await command('Input.dispatchKeyEvent', { ...event, type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', text: key === 'Enter' ? '\r' : undefined })
      await command('Input.dispatchKeyEvent', { ...event, type: 'keyUp' })
    }
    /** Clicks, or taps on a touch screen, the middle of an element, which must be there and not covered. */
    async function click(selector) {
      const point = await evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)})
        element?.scrollIntoView({ block: 'nearest' })
        const box = element?.getBoundingClientRect()
        const at = box && { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        return at && element.contains(document.elementFromPoint(at.x, at.y)) ? at : null
      })()`)
      if (!point) throw new Error(`${selector} cannot be clicked at ${width}x${height}`)
      if (touch) {
        await command('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] })
        await command('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        return
      }
      await command('Input.dispatchMouseEvent', { type: 'mouseMoved', ...point })
      for (const type of ['mousePressed', 'mouseReleased']) await command('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 })
    }

    await command('Emulation.setFocusEmulationEnabled', { enabled: true })
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch })
    await command('Emulation.setTouchEmulationEnabled', { enabled: touch })
    await command('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
    await command('Emulation.setScriptExecutionDisabled', { value: !javascript })
    await command('Page.navigate', { url: site.resolvedUrls.local[0] })
    await until(`document.readyState === 'complete' && !!document.querySelector('#work')`)
    // The palette button only becomes visible once React has taken over the prerendered page.
    if (javascript) await until(`!document.querySelector('[aria-label="Open command palette"]').classList.contains('invisible')`)

    return { evaluate, until, press, click, type: (text) => command('Input.insertText', { text }), close: () => send('Target.closeTarget', { targetId }) }
  }

  return { open, close }
}
