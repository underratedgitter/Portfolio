# Portfolio
Monochrome editorial site: React + TypeScript + Vite, Tailwind CSS v4, Motion. Static `dist/` (prerendered pages, HTML résumé at `/resume/`). Node 24.

## Commands
- `npm ci`; `npm run dev` (http://localhost:5173); `npm run preview`
- Fast check: `npm run lint -- --deny-warnings && npx tsc -b && node --test tests/*.test.mjs`. Some tests read `dist/`, so run `npm run build` first if it is missing or the site changed.
- Done = CI: `npm ci` → `npm run lint -- --deny-warnings` → `npm run build` (`scripts/repo-stats.mjs`, which calls the GitHub API; tsc, Vite, `scripts/prerender.mjs`, `scripts/static-pages.mjs`) → `node --test tests/*.test.mjs` → `npm run lighthouse` → `npm audit --omit=dev --audit-level=high` → `python3 -m unittest discover -s deploy -p 'test_*.py' -v`

## Layout
- `src/data/content.ts`: site content; content edits go here, except the contact enquiry text in `src/data/contact.ts`
- `src/components/` sections (`Hero`, `Projects`, `ProjectPlate` SVG plates, `Experience`, …), `src/pages/`, `src/App.tsx`
- `scripts/` prerender (also writes `dist/sitemap.xml`) + static pages, tested in `tests/`; `public/` assets (fonts, résumé PDF); `deploy/` atomic VPS release

## Rules
- Design system: black and white only; Akira Expanded for the hero name and footer wordmark, Instrument Serif for other display text, Geist / Geist Mono text; hairline-framed grid; respect `useReducedMotion`.
- Bug fixes get a regression test where testable (scripts, prerender output).
- Merging to `main` deploys to the VPS: open PRs, but never merge or push to `main` yourself.
- Never run `deploy/` against the real VPS or touch repository secrets.
