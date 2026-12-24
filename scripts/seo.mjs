import { experience, profile, projects, siteOrigin as ORIGIN } from '../src/data/content.ts'

// Pages the build emits: the homepage (prerender.mjs), the HTML résumé and one case study per featured project (static-pages.mjs).
const featured = projects.filter((project) => project.featured)
export const PAGES = ['/', '/resume/', ...featured.map((project) => `/work/${project.id}/`)]

// Every page names the person and the website by these same ids, which is what links the pages' data together.
const PERSON = `${ORIGIN}/#person`
const WEBSITE = `${ORIGIN}/#website`
const ref = (id) => ({ '@id': id })

const website = { '@type': 'WebSite', '@id': WEBSITE, url: `${ORIGIN}/`, name: 'Suraj Patel', inLanguage: 'en', author: ref(PERSON) }
const personName = { '@type': 'Person', '@id': PERSON, name: 'Suraj Patel', url: `${ORIGIN}/` }

// The facts both the homepage and the résumé show.
function person() {
  const current = experience.find((item) => item.status === 'current')
  return {
    ...personName,
    ...(current && { jobTitle: current.role, worksFor: { '@type': 'Organization', name: current.org } }),
    sameAs: [profile.github, profile.linkedin],
    address: {
      '@type': 'PostalAddress',
      addressLocality: profile.location.split(',')[0],
      addressCountry: 'IN',
    },
    knowsAbout: ['Kubernetes', 'Docker', 'Terraform', 'AWS', 'GitHub Actions', 'Prometheus', 'Grafana', 'Identity and Access Management', 'SSO', 'Okta'],
  }
}

export function personJsonLd() {
  return { ...person(), image: `${ORIGIN}/og-image.png`, sameAs: [profile.github, profile.linkedin, profile.leetcode] }
}

const webPage = (type, path, name, about) => ({
  '@type': type,
  '@id': `${ORIGIN}${path}#webpage`,
  url: `${ORIGIN}${path}`,
  name,
  inLanguage: 'en',
  isPartOf: ref(WEBSITE),
  mainEntity: ref(about),
})

const resumePage = webPage('ProfilePage', '/resume/', 'Résumé — Suraj Patel', PERSON)

function caseStudy(project) {
  const path = `/work/${project.id}/`
  const id = `${ORIGIN}${path}#project`
  return [
    webPage('WebPage', path, `${project.name}: ${project.tagline} — Suraj Patel`, id),
    {
      '@type': 'SoftwareSourceCode',
      '@id': id,
      name: project.name,
      description: project.description,
      url: `${ORIGIN}${path}`,
      keywords: project.stack,
      codeRepository: project.href,
      author: ref(PERSON),
    },
  ]
}

// Only on the case study's own page: search engines read every breadcrumb list as a trail to the page that carries it.
function breadcrumb(project) {
  const path = `/work/${project.id}/`
  const trail = [['Portfolio', '/'], [project.name, path]]
  return {
    '@type': 'BreadcrumbList',
    '@id': `${ORIGIN}${path}#breadcrumb`,
    itemListElement: trail.map(([name, to], index) => ({ '@type': 'ListItem', position: index + 1, name, item: `${ORIGIN}${to}` })),
  }
}

// Search engines read one page at a time, so each graph also holds a node for everything it refers to.
function pageNodes(page) {
  if (page === '/') {
    return [personJsonLd(), webPage('ProfilePage', '/', 'Suraj Patel', PERSON), resumePage, ...featured.flatMap(caseStudy)]
  }
  if (page === '/resume/') return [person(), resumePage]
  const project = featured.find(({ id }) => page === `/work/${id}/`)
  if (!project) throw new Error(`No structured data for ${page}`)
  return [personName, ...caseStudy(project), breadcrumb(project)]
}

/** The JSON-LD graph of one of PAGES. State only what that page shows. */
export function pageJsonLd(page) {
  return { '@context': 'https://schema.org', '@graph': [website, ...pageNodes(page)] }
}

// `<` is escaped so no string in the data can end the script element.
export function jsonLdScript(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`
}

export function addJsonLd(html, data) {
  if (!html.includes('</head>')) throw new Error('The page has no head element for its JSON-LD')
  return html.replace('</head>', () => `${jsonLdScript(data)}</head>`)
}

export function sitemapXml(lastmod) {
  const date = lastmod ? `    <lastmod>${lastmod}</lastmod>\n` : ''
  const urls = PAGES.map((page) => `  <url>\n    <loc>${ORIGIN}${page}</loc>\n${date}  </url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
