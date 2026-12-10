# Suraj Patel — Portfolio

A monochrome editorial portfolio: black and white, Instrument Serif for display type with Geist and Geist Mono for text and labels, a hairline-framed grid layout, and hand-drawn SVG architecture plates for each featured project (`src/components/ProjectPlate.tsx`). Built with React, TypeScript, Tailwind CSS v4, and Motion.

Content (bio, experience, projects, skills, certifications, education) lives in one place: `src/data/content.ts`. Edit that file to update the site.

## Develop

Requires Node 24 (the version CI pins, in `.github/workflows/ci.yml`).

```bash
npm install
npm run dev    # Vite dev server on http://localhost:5173
```

## Lint

```bash
npm run lint             # oxlint
npm run lint -- --deny-warnings   # how CI runs it
```

## Test

```bash
npm test        # build, then run the prerender and static-page tests in tests/
```

## Build

```bash
npm run build   # type-check, build and prerender → dist/
npm run preview # preview the production build locally
```

## Deploy

`dist/` is a static site. On pushes to `main`, GitHub Actions (`.github/workflows/ci.yml`) checks the build and stages a release on the VPS before switching the `/var/www/portfolio/current` symlink that Nginx serves. **The one-time migration in [deploy/atomic-deploy.md](deploy/atomic-deploy.md) must be completed before enabling this workflow**; until then, deployment fails safely. The deploy runs as its own job in the `production` GitHub environment, using the build artifact from the earlier job; add required reviewers to that environment in the repository settings to gate it. The workflow needs `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS`, `VPS_USER` and `VPS_HOST` secrets (repository or `production` environment).

Because the output is plain static files, any static host also works:

- **Vercel**: `npx vercel` (auto-detects Vite)
- **Netlify**: drag-and-drop the `dist/` folder, or connect the repo (build command `npm run build`, publish directory `dist`)
- **GitHub Pages**: push `dist/` to a `gh-pages` branch, or use the `gh-pages` npm package

The reference Nginx configuration in `deploy/nginx-portfolio.conf` serves the generated 404 page with a 404 status. It must be reviewed and installed separately on the VPS. The HTML résumé at `/resume/`, the homepage JSON-LD and `sitemap.xml` are generated at build time from `src/data/content.ts` (`scripts/seo.mjs`), so there is no hand-edited sitemap.

`.github/workflows/uptime.yml` checks the public homepage hourly and can also be run manually. Failure notifications depend on GitHub Actions notification settings; scheduled runs are not a substitute for a dedicated uptime service. Update the expiry in `public/.well-known/security.txt` before 4 December 2027.

## Notes

- Fonts are self-hosted in `public/fonts/` (no requests to Google): Instrument Serif, Geist and Geist Mono are from Google Fonts under the SIL Open Font License, loaded via `src/fonts.css`.
- The hero name uses **Akira Expanded** by Typologic (`public/fonts/akira-expanded.woff2`), downloaded from DaFont as the free demo. It is free for personal use only; commercial use requires the full license from https://creativemarket.com/typologic/4868098-Akira-Expanded.
- The link preview image is `public/og-image.png` (1200×630).

- The résumé is served from `public/Suraj_Patel_Resume.pdf` (path set once as `profile.resume` in `src/data/content.ts`) and linked from the nav bar, the hero and the about section — replace that file to update it.
- Update social links, email, location and bio text in `src/data/content.ts`. The hero's "Currently" field follows whichever experience entry has `status: "current"`.
