# Suraj Patel — Portfolio

A monochrome editorial portfolio: black and white, Instrument Serif for display type with Geist and Geist Mono for text and labels, a hairline-framed grid layout, and hand-drawn SVG architecture plates for each featured project (`src/components/ProjectPlate.tsx`). Built with React, TypeScript, Tailwind CSS v4, and Motion.

Content (bio, experience, projects, skills, certifications, education) lives in one place: `src/data/content.ts`. Edit that file to update the site.

## Develop

Requires Node 24 (the version CI pins, in `.github/workflows/ci.yml`).

```bash
npm install
npm run dev    # Vite dev server on http://localhost:5173
```

## Repository status

`npm run build` first runs `scripts/repo-stats.mjs`, which asks GitHub for the latest CI state of the featured repositories and counts the test cases in their test files (GitHub publishes no test count, so this is a pattern count, close to but not exactly a runner's). The result goes to `src/data/generated/repo-stats.json` (git-ignored) and shows on the homepage and case-study pages with the date it was read. It uses `GITHUB_TOKEN` when set (CI sets it) and otherwise the anonymous rate limit; offline, the last figures stay and nothing is invented. The figures are fixed at build time, so they refresh with each deploy.

## Lint

```bash
npm run lint             # oxlint
npm run lint -- --deny-warnings   # how CI runs it
```

## Test

```bash
npm test        # build, then run the tests in tests/ (the hero name test needs Chrome; set `CHROME_PATH` if it is not the macOS default)
python3 -m unittest discover -s deploy -p 'test_*.py'   # the deploy script, against a sandbox release root
npm run lighthouse   # after a build: Lighthouse budgets on every page in dist/ (needs Chrome)
```

The budgets are in `lighthouserc.json`, checked on the median of three runs. CI fails when Largest Contentful Paint passes 3 s (the goal is 2.5 s, but the homepage already measures about that on the CI runner, so a 2.5 s limit would fail at random), Cumulative Layout Shift passes 0.1, or a page's JavaScript passes 140 kB compressed. Total Blocking Time over 200 ms only warns: it is the lab stand-in for Interaction to Next Paint, which needs real visitors, and it varies with the machine's load.

## Build

```bash
npm run build   # type-check, build and prerender → dist/
npm run preview # preview the production build locally
```

## Deploy

`dist/` is a static site. On pushes to `main`, GitHub Actions (`.github/workflows/ci.yml`) checks the build, packs `dist/` and a small `release.json` into one .tar.gz, and pipes it over SSH to the VPS. The deploy key may only run the root-owned forced command `/usr/local/sbin/portfolio-deploy` (source: [deploy/portfolio-deploy](deploy/portfolio-deploy)), which runs as the `portfolio-deploy` account, validates the bundle, stages a release and switches the `/var/www/portfolio/current` symlink that Nginx serves. **The one-time server setup in [deploy/atomic-deploy.md](deploy/atomic-deploy.md) (install the script, pin the key with `restrict,command=...`, root-owned `~/.ssh`) must be done before the workflow that uses it is merged**; until then, deployment fails safely. The deploy runs as its own job in the `production` GitHub environment, using the build artifact from the earlier job; add required reviewers to that environment in the repository settings to gate it. The workflow needs `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, `VPS_USER` (`portfolio-deploy`) and `VPS_HOST` secrets (repository or `production` environment).

Because the output is plain static files, any static host also works:

- **Vercel**: `npx vercel` (auto-detects Vite)
- **Netlify**: drag-and-drop the `dist/` folder, or connect the repo (build command `npm run build`, publish directory `dist`)
- **GitHub Pages**: push `dist/` to a `gh-pages` branch, or use the `gh-pages` npm package

The reference Nginx configuration in `deploy/nginx-portfolio.conf` mirrors the live vhost (CSP with per-page style hashes, cache headers, 404 handling). It is not deployed by CI; install changes on the VPS separately, and `tests/built-html.test.mjs` fails if an inline `<style>` or `<script>` in the build is not allowed by its CSP. The HTML résumé at `/resume/`, the JSON-LD on every indexed page and `sitemap.xml` are generated at build time from `src/data/content.ts` (`scripts/seo.mjs`), so there is no hand-edited sitemap.

`.github/workflows/uptime.yml` checks the public homepage hourly and can also be run manually. Failure notifications depend on GitHub Actions notification settings; scheduled runs are not a substitute for a dedicated uptime service. Update the expiry in `public/.well-known/security.txt` before 4 December 2027.

## Licence

All rights reserved. This repository has no open source licence: the code and content are public to read, but may not be reused without permission. The bundled fonts keep their own licences (see Notes).

## Notes

- Fonts are self-hosted in `public/fonts/` (no requests to Google): Instrument Serif, Geist and Geist Mono are from Google Fonts under the SIL Open Font License, loaded via `src/fonts.css`.
- The hero name uses **Akira Expanded** by Typologic (`public/fonts/akira-expanded.woff2`), downloaded from DaFont as the free demo. It is free for personal use only; commercial use requires the full license from https://creativemarket.com/typologic/4868098-Akira-Expanded.
- The link preview image is `public/og-image.png` (1200×630).

- The résumé is served from `public/Suraj_Patel_Resume.pdf` (path set once as `profile.resume` in `src/data/content.ts`) and linked from the nav bar, the hero and the about section — it is printed from the HTML résumé (so from `content.ts`) by `npm run build && npm run resume:pdf` (needs local Chrome; set `CHROME_PATH` if it is not the macOS default). Commit the PDF and `scripts/resume-pdf.sha256`; `tests/resume-pdf.test.mjs` fails when résumé content changes without a regenerated PDF.
- Update social links, location and bio text in `src/data/content.ts`. The email address is stored encoded in `src/data/contact.ts` (so it is not in the built HTML or the résumé page) and is decoded only when a contact button is used; `tests/contact.test.mjs` fails if it appears in `dist/`. This stops scrapers that read markup, not one that runs the page and clicks. The résumé PDF is a separate file and may still contain it. The hero's "Currently" field follows whichever experience entry has `status: "current"`.
