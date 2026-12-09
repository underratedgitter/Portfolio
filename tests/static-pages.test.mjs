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
