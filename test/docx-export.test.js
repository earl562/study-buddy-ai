import test from 'node:test'
import assert from 'node:assert/strict'
import { access } from 'node:fs/promises'

import { exportDocx } from '../src/services/docx-export.js'

test('exportDocx writes a docx file for processed sections', async () => {
  const filePath = await exportDocx({
    title: 'Study Forge Export Test',
    source: 'unit-test',
    sections: [
      {
        title: 'Introduction',
        summary: 'A concise summary.',
        narrative: 'A sci-fi retelling.',
        text: 'Original text',
        wordCount: 42
      }
    ]
  })

  await access(filePath)
  assert.equal(filePath.endsWith('.docx'), true)
})
