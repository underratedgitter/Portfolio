import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

// The one script element a static page may have is its JSON-LD, which is data: browsers never run it.
const assertNoJavaScript = (html) => {
  assert.deepEqual([...html.matchAll(/<script\b[^>]*>/gi)].map(([tag]) => tag), ['<script type="application/ld+json">']);
};

test('HTML résumé is readable without JavaScript and links to the PDF', async () => {
  const html = await readFile(new URL('../dist/resume/index.html', import.meta.url), 'utf8');
  assert.match(html, /<h1[^>]*>Suraj Patel<\/h1>/);
  assert.match(html, /D-Tech Solution Integrators/);
  assert.match(html, /P\.P\. Savani University/);
  assert.match(html, /href="\/Suraj_Patel_Resume\.pdf"/);
  assertNoJavaScript(html);
});

test('the current role is listed as scannable highlights on the résumé and homepage', async () => {
  for (const path of ['resume/index.html', 'index.html']) {
    const html = await readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');
    assert.match(html, /<li[^>]*>Implemented nightly AES-256 encrypted off-site backups with scripted restore\.<\/li>/, path);
  }
});

test('404 page offers a way home without JavaScript', async () => {
  const html = await readFile(new URL('../dist/404.html', import.meta.url), 'utf8');
  assert.match(html, /<h1[^>]*>Page not found<\/h1>/);
  assert.match(html, /href="\/"/);
  assert.doesNotMatch(html, /<script\b/i);
});

test('the résumé page has a description, canonical URL and Open Graph tags', async () => {
  const html = await readFile(new URL('../dist/resume/index.html', import.meta.url), 'utf8');
  assert.match(html, /<meta name="description" content="[^"]{50,}"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/thepatelsuraj\.dev\/resume\/"/);
  for (const property of ['og:type', 'og:site_name', 'og:url', 'og:title', 'og:description', 'og:image']) {
    assert.match(html, new RegExp(`<meta property="${property}" content="[^"]+"`), property);
  }
  assert.match(html, /<meta property="og:url" content="https:\/\/thepatelsuraj\.dev\/resume\/"/);
  assert.doesNotMatch(html, /noindex/);
});

test('the 404 page is not indexed and has no canonical URL', async () => {
  const html = await readFile(new URL('../dist/404.html', import.meta.url), 'utf8');
  assert.match(html, /<meta name="robots" content="noindex"/);
  assert.doesNotMatch(html, /rel="canonical"/);
});

for (const [id, name, repo] of [['societyos', 'SocietyOS', 'SocietyOS'], ['aegis', 'Aegis', 'Aegis'], ['mailroom', 'Mailroom', 'Mailroom-']]) {
  test(`the ${name} case study is a complete page without JavaScript`, async () => {
    const html = await readFile(new URL(`../dist/work/${id}/index.html`, import.meta.url), 'utf8');
    assert.match(html, new RegExp(`<h1[^>]*>${name}</h1>`));
    for (const heading of ['Overview', 'Problem', 'What I built', 'How it works', 'Stack']) {
      assert.match(html, new RegExp(`<h2[^>]*>${heading}</h2>`), `${heading} is missing`);
    }
    assert.match(html, /<ol>(<li>[^]*?<\/li>)+<\/ol>/);
    assert.ok(html.includes(`href="https://github.com/underratedgitter/${repo}"`));
    assert.ok(html.includes(`<link rel="canonical" href="https://thepatelsuraj.dev/work/${id}/"/>`));
    assert.match(html, /<meta name="description" content="[^"]{40,}"/);
    assertNoJavaScript(html);
  });
}

test('each featured project on the homepage links to its case study', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  for (const id of ['societyos', 'aegis', 'mailroom']) assert.ok(html.includes(`href="/work/${id}/"`), id);
  assert.doesNotMatch(html, /href="\/work\/(terraform|rag|drift)\//);
});

for (const [id, previous, next] of [['societyos', 'mailroom', 'aegis'], ['aegis', 'societyos', 'mailroom'], ['mailroom', 'aegis', 'societyos']]) {
  test(`the ${id} case study ends with links to contact, the résumé and its neighbouring case studies`, async () => {
    const html = await readFile(new URL(`../dist/work/${id}/index.html`, import.meta.url), 'utf8');
    const ending = html.match(/<section class="next-steps" aria-labelledby="next-steps">[^]*?<\/section><\/main>/)?.[0] ?? '';
    const hrefs = [...ending.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)].map(([, href]) => href);
    assert.deepEqual(hrefs, ['/#contact', '/resume/', `/work/${previous}/`, `/work/${next}/`]);
    assert.match(ending, new RegExp(`href="/work/${previous}/" rel="prev"`));
    assert.match(ending, new RegExp(`href="/work/${next}/" rel="next"`));
  });
}

const caseStudies = ['work/societyos/index.html', 'work/aegis/index.html', 'work/mailroom/index.html'];

test('shared pages carry a locale and Twitter tags that match their Open Graph tags', async () => {
  for (const path of [...caseStudies, 'resume/index.html']) {
    const html = await readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');
    const content = (key) => html.match(new RegExp(`<meta (?:name|property)="${key}" content="([^"]+)"`))?.[1];
    assert.equal(content('og:locale'), 'en_IN', path);
    for (const key of ['title', 'description']) {
      assert.ok(content(`og:${key}`), `${path}: og:${key}`);
      assert.equal(content(`twitter:${key}`), content(`og:${key}`), `${path}: twitter:${key}`);
    }
  }
});

test('case study titles say what the project is, in a length search results show in full', async () => {
  for (const path of caseStudies) {
    const html = await readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');
    const [, name] = html.match(/<h1>([^<]+)<\/h1>/) ?? [];
    const [, tagline] = html.match(/<h1>[^<]+<\/h1><p>([^<]+)<\/p>/) ?? [];
    const [, title] = html.match(/<title>([^<]+)<\/title>/) ?? [];
    assert.ok(name && tagline, path);
    assert.equal(title, `${name}: ${tagline} — Suraj Patel`, path);
    // Search engines cut titles by width; about 60 characters fit.
    assert.ok(title.length <= 60, `${path}: ${title.length} characters`);
    const { '@graph': graph } = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)</)[1]);
    assert.equal(graph.find((node) => node['@type'] === 'WebPage').name, title, path);
  }
});

test('the résumé and case studies start with a link that skips their navigation', async () => {
  for (const path of [...caseStudies, 'resume/index.html']) {
    const html = await readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');
    const body = html.slice(html.indexOf('<body>'));
    const [, id] = body.match(/^<body><a class="skip-link" href="#([^"]+)">Skip to content<\/a>/) ?? [];
    assert.ok(id, `${path}: the first element is not a skip link`);
    const target = body.indexOf(` id="${id}"`);
    // The navigation is inside <main>, so a link to <main> would skip nothing.
    assert.ok(target > body.indexOf('</nav>'), `${path}: #${id} is not after the navigation`);
    assert.ok(target < body.indexOf('<section', body.indexOf('<section') + 1), `${path}: #${id} skips content`);
  }
});

test('static pages declare their dark-only colours and preload exactly the fonts their stylesheet loads', async () => {
  const css = await readFile(new URL('../dist/static-pages.css', import.meta.url), 'utf8');
  const fonts = [...css.matchAll(/url\('([^']+\.woff2)'\)/g)].map(([, url]) => url).sort();
  assert.ok(fonts.length > 0);
  for (const path of [...caseStudies, 'resume/index.html', '404.html']) {
    const html = await readFile(new URL(`../dist/${path}`, import.meta.url), 'utf8');
    assert.match(html, /<meta name="color-scheme" content="dark"\/>/, path);
    assert.match(html, /<meta name="theme-color" content="#000000"\/>/, path);
    const preloads = [...html.matchAll(/<link rel="preload"[^>]*>/g)].map(([tag]) => tag);
    for (const tag of preloads) {
      // Fonts are always fetched in CORS mode, so a preload without crossorigin is downloaded twice.
      for (const attribute of ['as="font"', 'type="font/woff2"', 'crossorigin=']) assert.ok(tag.toLowerCase().includes(attribute), `${path}: ${tag}`);
    }
    assert.deepEqual(preloads.map((tag) => tag.match(/href="([^"]+)"/)?.[1]).sort(), fonts, path);
  }
});

// These two tests read the stylesheet, not a rendered page: the repository has no browser test setup. They cannot see a
// later rule that overrides these ones, a link no selector here covers, or the size that text and padding give a link.
test('the stylesheet gives text links a 44px box on small and touch screens', async () => {
  const css = await readFile(new URL('../dist/static-pages.css', import.meta.url), 'utf8');
  const touch = css.match(/@media screen and \(max-width: 48rem\), screen and \(pointer: coarse\) \{\n([^]*?)\n\}/)?.[1] ?? '';
  const [, selectors = '', declarations = ''] = touch.match(/^\s*([^{]+?) \{([^}]*min-height:[^}]*)\}/m) ?? [];
  for (const selector of ['.topnav a', '.contact-links a', '.meta a', 'h3 a']) assert.ok(selectors.split(', ').includes(selector), selector);
  assert.match(declarations, /min-width: 2\.75rem;/);
  assert.match(declarations, /min-height: 2\.75rem;/);
  // Inline boxes ignore min-width and min-height.
  assert.match(declarations, /display: inline-flex;/);
});

test('the focus outline does not take the black text colour of a hovered link onto the black page', async () => {
  const css = await readFile(new URL('../dist/static-pages.css', import.meta.url), 'utf8');
  assert.match(css, /^a:focus-visible \{ outline: 2px solid #fff; outline-offset: 4px; \}$/m);
  // The pager links touch, so theirs is drawn inside the link, in the colour that contrasts with its own background.
  assert.match(css, /^\.pager a:focus-visible \{ outline-color: currentColor; outline-offset: -8px; \}$/m);
});

test('the skip link is hidden until it has focus, and never printed', async () => {
  const css = await readFile(new URL('../dist/static-pages.css', import.meta.url), 'utf8');
  // Hidden by clipping: display: none or visibility: hidden would also take it out of the tab order.
  const [, hidden = ''] = css.match(/^\.skip-link:not\(:focus\) \{([^}]*)\}$/m) ?? [];
  assert.match(hidden, /clip-path: inset\(50%\);/);
  assert.doesNotMatch(hidden, /display:|visibility:/);
  const print = css.slice(css.indexOf('@media print'));
  const [, selectors = ''] = print.match(/^ {2}([^{\n]+) \{ display: none; \}$/m) ?? [];
  assert.ok(selectors.split(', ').includes('.skip-link'), selectors);
});
