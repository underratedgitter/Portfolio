import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('HTML résumé is readable without JavaScript and links to the PDF', async () => {
  const html = await readFile(new URL('../dist/resume/index.html', import.meta.url), 'utf8');
  assert.match(html, /<h1[^>]*>Suraj Patel<\/h1>/);
  assert.match(html, /D-Tech Solution Integrators/);
  assert.match(html, /P\.P\. Savani University/);
  assert.match(html, /href="\/Suraj_Patel_Resume\.pdf"/);
  assert.doesNotMatch(html, /<script\b/i);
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
    assert.doesNotMatch(html, /<script\b/i);
  });
}

test('each featured project on the homepage links to its case study', async () => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url), 'utf8');
  for (const id of ['societyos', 'aegis', 'mailroom']) assert.ok(html.includes(`href="/work/${id}/"`), id);
  assert.doesNotMatch(html, /href="\/work\/(terraform|rag|drift)\//);
});
