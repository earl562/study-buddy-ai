import test from 'node:test'
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import { exportDocx } from '../src/services/docx-export.js'

const execFileAsync = promisify(execFile)

test('exportDocx writes a docx file containing selected sections and reader notes', async () => {
  const filePath = await exportDocx({
    title: 'Study Forge Export Test',
    source: 'unit-test',
    sections: [
      {
        title: 'Introduction',
        listenerNotes: 'Focus on tool routing.',
        summary: 'A concise summary.',
        narrative: 'A sci-fi retelling.',
        text: 'Original text',
        wordCount: 42
      }
    ]
  })

  await access(filePath)
  assert.equal(filePath.endsWith('.docx'), true)

  const { stdout } = await execFileAsync('unzip', ['-p', filePath, 'word/document.xml'])

  assert.equal(stdout.includes('Study Forge Export Test'), true)
  assert.equal(stdout.includes('Introduction'), true)
  assert.equal(stdout.includes('Reader notes: Focus on tool routing.'), true)
  assert.equal(stdout.includes('Summary: A concise summary.'), true)
  assert.equal(stdout.includes('Sci-fi narration: A sci-fi retelling.'), true)
})

test('exportDocx preserves multi-section order and omits empty notes blocks', async () => {
  const filePath = await exportDocx({
    title: 'Study Forge Multi Section Export',
    source: 'unit-test',
    sections: [
      {
        title: 'Opening',
        listenerNotes: '',
        summary: 'First summary.',
        narrative: 'First narrative.',
        text: 'Opening text',
        wordCount: 40
      },
      {
        title: 'Methods',
        listenerNotes: 'Remember the evaluation setup.',
        summary: 'Second summary.',
        narrative: 'Second narrative.',
        text: 'Methods text',
        wordCount: 50
      }
    ]
  })

  const { stdout } = await execFileAsync('unzip', ['-p', filePath, 'word/document.xml'])

  assert.equal(stdout.indexOf('Opening') < stdout.indexOf('Methods'), true)
  assert.equal(stdout.includes('Reader notes: Remember the evaluation setup.'), true)
  assert.equal(stdout.includes('Reader notes: </w:t>'), false)
  assert.equal(stdout.includes('Reader notes: Remember the evaluation setup.</w:t>'), true)
  assert.equal(stdout.includes('Summary: First summary.'), true)
  assert.equal(stdout.includes('Summary: Second summary.'), true)
  assert.equal(stdout.includes('Sci-fi narration: First narrative.'), true)
  assert.equal(stdout.includes('Sci-fi narration: Second narrative.'), true)
})
