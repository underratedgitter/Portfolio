import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STAMP, resumeSourceHash } from '../scripts/resume-pdf.mjs'

test('the résumé PDF was printed from the current résumé content', async () => {
  const stamped = (await readFile(STAMP, 'utf8')).trim()
  assert.equal(
    await resumeSourceHash(),
    stamped,
    'résumé content changed since the PDF was made: run `npm run build && npm run resume:pdf` and commit the PDF and scripts/resume-pdf.sha256',
  )
})

test('the résumé PDF is a real PDF that does not carry an email address or mailto link', async () => {
  const pdf = await readFile(new URL('../public/Suraj_Patel_Resume.pdf', import.meta.url))
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
  assert.ok(pdf.length > 5_000)
  assert.doesNotMatch(pdf.toString('latin1'), /mailto:/i)
})
