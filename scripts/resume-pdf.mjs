// Prints the HTML résumé (dist/resume/index.html, generated from src/data/content.ts) to
// public/Suraj_Patel_Resume.pdf with local Chrome, and records which résumé content the PDF was made from.
// Run `npm run build && npm run resume:pdf` after changing résumé content, then commit both outputs;
// tests/resume-pdf.test.mjs fails while the PDF is older than the content.
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const run = promisify(execFile)

const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const pdf = fileURLToPath(new URL('../public/Suraj_Patel_Resume.pdf', import.meta.url))
export const STAMP = fileURLToPath(new URL('./resume-pdf.sha256', import.meta.url))
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

// The résumé content a PDF is made from: the page's <main> (everything printed).
export async function resumeSourceHash() {
  const html = await readFile(join(dist, 'resume/index.html'), 'utf8')
  const main = html.match(/<main\b[\s\S]*<\/main>/)?.[0]
  if (!main) throw new Error('dist/resume/index.html has no <main>; run `npm run build` first')
  return createHash('sha256').update(main).digest('hex')
}

function serveDist() {
  const types = { '.html': 'text/html', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
  const server = createServer((req, res) => {
    let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname))
    if (path.endsWith('/')) path += 'index.html'
    const file = join(dist, path)
    if (!file.startsWith(dist)) return void res.writeHead(403).end()
    res.setHeader('content-type', types[extname(file)] ?? 'application/octet-stream')
    createReadStream(file).on('error', () => res.writeHead(404).end()).pipe(res)
  })
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)))
}

async function main() {
  const hash = await resumeSourceHash()
  const server = await serveDist()
  try {
    await run(CHROME, ['--headless=new', '--no-sandbox', '--no-pdf-header-footer', '--virtual-time-budget=3000',
      `--print-to-pdf=${pdf}`, `http://127.0.0.1:${server.address().port}/resume/`], { timeout: 60_000 })
  } finally {
    server.close()
  }
  await writeFile(STAMP, `${hash}\n`)
  console.log(`resume: ${pdf} (source ${hash.slice(0, 12)})`)
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
