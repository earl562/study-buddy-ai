import test from 'node:test'
import assert from 'node:assert/strict'

import { splitIntoSections } from '../src/services/section-splitter.js'

test('splitIntoSections recognizes numbered academic sections as chapter-like blocks', () => {
  const text = `
Abstract
${'This abstract introduces the core research question. '.repeat(15)}
1 Introduction
${'The introduction builds context for the work and explains why it matters. '.repeat(20)}
2 Methods
${'The methods section explains the procedure in detail for study. '.repeat(20)}
3 Results
${'The results section explains what happened and how to interpret it. '.repeat(20)}
`

  const sections = splitIntoSections(text, { maxSections: 10 })

  assert.equal(sections.length >= 3, true)
  assert.equal(sections[0].title, 'Abstract')
  assert.equal(sections.some((section) => section.title === 'Introduction'), true)
  assert.equal(sections.some((section) => section.title === 'Methods'), true)
  assert.equal(sections.some((section) => section.title === 'Results'), true)
})

test('splitIntoSections drops table-of-contents style lines', () => {
  const text = `
Contents
1 Introduction .................................. 4
2 Methods ....................................... 8
1 Introduction
${'The introduction builds context for the work and explains why it matters. '.repeat(20)}
2 Methods
${'The methods section explains the procedure in detail for study. '.repeat(20)}
`

  const sections = splitIntoSections(text, { maxSections: 10 })

  assert.equal(sections.some((section) => /\.\.\./.test(section.title)), false)
  assert.equal(sections[0].title, 'Introduction')
})

test('splitIntoSections falls back to transcript-sized segments when headings are absent', () => {
  const text = `${'The transcript describes the research vessel, its planning systems, and the way the crew validates each result. '.repeat(18)}`

  const sections = splitIntoSections(text, {
    maxSections: 4,
    minWordsPerSection: 20,
    targetWordsPerSection: 45
  })

  assert.equal(sections.length >= 2, true)
  assert.equal(sections[0].title, 'Segment 1')
  assert.equal(sections.every((section) => section.id.length > 0), true)
})
