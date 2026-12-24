import { readFile, writeFile } from 'node:fs/promises'
import { createElement, StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { createServer } from 'vite'
import { addJsonLd, pageJsonLd, sitemapXml } from './seo.mjs'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
try {
  const { default: App } = await server.ssrLoadModule('/src/App.tsx')
  const markup = renderToString(createElement(StrictMode, null, createElement(App)))
  const path = new URL('../dist/index.html', import.meta.url)
  const html = await readFile(path, 'utf8')
  const marker = '<div id="root"></div>'
  if (!html.includes(marker)) throw new Error('Built homepage has no empty root element')
  await writeFile(
    path,
    addJsonLd(html, pageJsonLd('/')).replace(marker, () => `<div id="root">${markup}</div>`),
  )
  await writeFile(new URL('../dist/sitemap.xml', import.meta.url), sitemapXml())
} finally {
  await server.close()
}
