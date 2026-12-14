// Draws the 1200×630 link-preview image for each page that has its own (public/og/<slug>.png).
// Run `npm run og` after changing a featured project's name or tagline, and commit the PNGs: the
// build does not need a browser. Uses a locally installed Chrome (CHROME_PATH, or the macOS default).
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { projects } from '../src/data/content.ts'

const fonts = fileURLToPath(new URL('../public/fonts/', import.meta.url))
const outDir = fileURLToPath(new URL('../public/og/', import.meta.url))
const CHROME = process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

export const ogPages = () => [
  { slug: 'resume', eyebrow: 'Résumé', title: 'Résumé', line: 'DevOps, cloud and site reliability.' },
  ...projects.filter((p) => p.featured).map((p) => ({ slug: p.id, eyebrow: `Case study · ${p.year}`, title: p.name, line: p.tagline })),
]

const escape = (text) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])

export function ogHtml({ eyebrow, title, line }) {
  // A long name gets a smaller size so it stays on the card.
  const size = title.length > 12 ? 92 : title.length > 8 ? 120 : 150
  return `<!doctype html><meta charset="utf-8"><style>
@font-face{font-family:Akira;src:url("file://${fonts}akira-expanded.woff2")}
@font-face{font-family:Serif;font-style:italic;src:url("file://${fonts}google/instrument-serif-italic-400-latin.woff2")}
@font-face{font-family:Mono;src:url("file://${fonts}google/geist-mono-normal-400-latin.woff2")}
*{box-sizing:border-box;margin:0}
body{width:1200px;height:630px;background:#000;color:#fff;padding:28px}
.frame{width:100%;height:100%;border:1px solid #fff;display:flex;flex-direction:column}
.bar{display:flex;justify-content:space-between;padding:0 40px;height:56px;align-items:center;border-bottom:1px solid #fff;font:400 16px Mono;letter-spacing:.12em;text-transform:uppercase}
.bar span:last-child{color:#aaa}
.title{flex:1;padding:0 40px;display:flex;align-items:center;font:400 ${size}px/1 Akira;text-transform:uppercase;overflow-wrap:anywhere}
.foot{display:flex;justify-content:space-between;align-items:baseline;margin:0 40px;padding:28px 0;border-top:1px solid #555;font:400 16px Mono;letter-spacing:.1em;color:#aaa;text-transform:uppercase}
.foot em{font:italic 400 34px Serif;color:#fff;text-transform:none;letter-spacing:0}
</style><div class="frame"><div class="bar"><span>${escape(eyebrow)}</span><span>Suraj Patel</span></div>
<div class="title">${escape(title)}</div><div class="foot"><em>${escape(line)}</em><span>thepatelsuraj.dev</span></div></div>`
}

async function main() {
  await mkdir(outDir, { recursive: true })
  const work = await mkdtemp(join(tmpdir(), 'og-'))
  try {
    for (const page of ogPages()) {
      const html = join(work, `${page.slug}.html`)
      await writeFile(html, ogHtml(page))
      execFileSync(CHROME, ['--headless=new', '--no-sandbox', '--hide-scrollbars', '--force-device-scale-factor=1',
        '--window-size=1200,630', '--virtual-time-budget=3000', `--screenshot=${join(outDir, `${page.slug}.png`)}`, `file://${html}`], { stdio: 'ignore' })
      console.log(`og: public/og/${page.slug}.png`)
    }
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}

if (import.meta.url === `file://${process.argv[1]}`) await main()
