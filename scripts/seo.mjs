import { education, experience, profile, projects, siteOrigin as ORIGIN } from '../src/data/content.ts'

// Pages the build emits: the homepage (prerender.mjs), the HTML résumé and one case study per featured project (static-pages.mjs).
export const PAGES = ['/', '/resume/', ...projects.filter((project) => project.featured).map((project) => `/work/${project.id}/`)]

export function personJsonLd() {
  const current = experience.find((item) => item.status === 'current')
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: 'Suraj Patel',
    jobTitle: 'DevOps, Cloud & Site Reliability Engineer',
    url: `${ORIGIN}/`,
    image: `${ORIGIN}/og-image.png`,
    email: profile.email,
    ...(current && { worksFor: { '@type': 'Organization', name: current.org } }),
    sameAs: [profile.github, profile.linkedin, profile.leetcode],
    alumniOf: { '@type': 'CollegeOrUniversity', name: education.school.split(',')[0] },
    address: {
      '@type': 'PostalAddress',
      addressLocality: profile.location.split(',')[0],
      addressCountry: 'IN',
    },
    knowsAbout: ['Kubernetes', 'Docker', 'Terraform', 'AWS', 'GitHub Actions', 'Prometheus', 'Grafana', 'Site Reliability Engineering'],
  }
}

// `<` is escaped so no string in the data can end the script element.
export function jsonLdScript(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`
}

export function sitemapXml(lastmod) {
  const urls = PAGES.map((page) => `  <url>\n    <loc>${ORIGIN}${page}</loc>\n    <lastmod>${lastmod}</lastmod>\n  </url>`)
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`
}
