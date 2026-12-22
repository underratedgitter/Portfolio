# Suraj Patel — Portfolio

Monochrome editorial portfolio: React + TypeScript + Vite, Tailwind CSS v4, Motion/anime.js. Static output in `dist/` (prerendered pages, HTML résumé at `/resume/`). Node 24 (pinned in CI).

## Commands
- `npm ci` / `npm install`
- `npm run dev` — Vite dev server on http://localhost:5173
- `npm run lint -- --deny-warnings` — oxlint, as CI runs it
- `npx tsc -b` — type-check
- `node --test tests/*.test.mjs` — prerender and static-pages tests
- `npm run build` — type-check, Vite build, prerender (`scripts/prerender.mjs`) and static pages (`scripts/static-pages.mjs`) into `dist/`
- `npm run preview` — serve the production build

CI (`.github/workflows/ci.yml`) runs: `npm ci` → lint with `--deny-warnings` → `npm run build` → `node --test tests/*.test.mjs` → `npm audit --omit=dev --audit-level=high` → `python3 -m unittest discover -s deploy -p 'test_*.py' -v`. Done means these pass.

## Layout
- `src/data/content.ts` — all site content (bio, experience, projects, skills, certifications, education). Content edits go here.
- `src/components/` — sections (`Hero`, `Projects`, `ProjectPlate` SVG architecture plates, `Experience`, …); `src/pages/`; `src/App.tsx`, `src/main.tsx`
- `scripts/` — prerender and static-page generation; `tests/` — node:test suites for them
- `public/` — static assets (fonts, icons, résumé PDF, sitemap, robots)
- `deploy/` — atomic VPS release (`portfolio-deploy`, `test_portfolio_deploy.py`, `atomic-deploy.md`, `nginx-portfolio.conf`)

## Conventions
- Keep the design system: black and white only, Instrument Serif for display, Geist / Geist Mono for text, hairline-framed grid. Respect `useReducedMotion`.
- Every bug fix ships with a regression test where the code is testable (scripts, prerender output).
- Conventional Commits.

## Boundaries
- Leave changes uncommitted unless told to commit. Never push; pushes to `main` trigger the VPS deploy workflow.
- Don't run anything in `deploy/` against the real VPS, and don't touch repository secrets.
- Never read `.env*`.
