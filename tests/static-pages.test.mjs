import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('HTML résumé is readable without JavaScript and links to the PDF', async () => {
  const html = await readFile('dist/resume/index.html', 'utf8');
  assert.match(html, /<h1[^>]*>Suraj Patel<\/h1>/);
  assert.match(html, /D-Tech Solution Integrators/);
  assert.match(html, /P\.P\. Savani University/);
  assert.match(html, /href="\/Suraj_Patel_Resume\.pdf"/);
  assert.doesNotMatch(html, /<script\b/i);
});

test('404 page offers a way home without JavaScript', async () => {
  const html = await readFile('dist/404.html', 'utf8');
  assert.match(html, /<h1[^>]*>Page not found<\/h1>/);
  assert.match(html, /href="\/"/);
  assert.doesNotMatch(html, /<script\b/i);
});
