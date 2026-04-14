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

test('splitIntoSections ignores appendix and references boilerplate as study chapters', () => {
  const text = `
1 Introduction
${'The introduction builds context for the work and explains why it matters. '.repeat(20)}
2 Methods
${'The methods section explains the procedure in detail for study. '.repeat(20)}
Appendix
${'Supplementary implementation notes live here. '.repeat(8)}
References
[1] A citation entry.
[2] Another citation entry.
`

  const sections = splitIntoSections(text, { maxSections: 10 })

  assert.equal(sections.some((section) => section.title === 'Introduction'), true)
  assert.equal(sections.some((section) => section.title === 'Methods'), true)
  assert.equal(sections.some((section) => section.title === 'Appendix'), false)
  assert.equal(sections.some((section) => section.title === 'References'), false)
})

test('splitIntoSections normalizes numbered headings into clean titles', () => {
  const text = `
1.2 Introduction
${'The introduction builds context for the work and explains why it matters. '.repeat(20)}
2.4 Related Work
${'The related work section positions the paper against prior systems. '.repeat(20)}
`

  const sections = splitIntoSections(text, { maxSections: 10 })

  assert.equal(sections[0].title, 'Introduction')
  assert.equal(sections[1].title, 'Related Work')
})

test('splitIntoSections groups table-of-contents subsections under their top-level chapters', () => {
  const text = `
Contents
1 Introduction . . . . 4
1.1 Motivation . . . . 5
2 Methods . . . . 6
2.1 Setup . . . . 7
3 Conclusion . . . . 8
2

1 Introduction
${'Intro text sentence. '.repeat(18)}
1.1 Motivation
${'Motivation text sentence. '.repeat(12)}
2 Methods
${'Methods text sentence. '.repeat(18)}
2.1 Setup
${'Setup text sentence. '.repeat(12)}
3 Conclusion
${'Conclusion text sentence. '.repeat(14)}
`

  const sections = splitIntoSections(text, { maxSections: 10, minWordsPerSection: 10 })

  assert.equal(sections.length, 3)
  assert.equal(sections[0].title, 'Introduction')
  assert.equal(sections[1].title, 'Methods')
  assert.equal(sections[2].title, 'Conclusion')
  assert.equal(sections[0].text.includes('Motivation text sentence.'), true)
  assert.equal(sections[0].text.includes('Methods text sentence.'), false)
})

test('splitIntoSections follows contents entries all the way to the conclusion chapter', () => {
  const contents = Array.from({ length: 9 }, (_, index) => `${index + 1} Chapter ${index + 1} . . . . ${index + 4}`).join('\n')
  const body = Array.from({ length: 9 }, (_, index) => `${index + 1} Chapter ${index + 1}\n${`Chapter ${index + 1} body sentence. `.repeat(10)}`).join('\n')

  const sections = splitIntoSections(`Contents\n${contents}\n2\n${body}`, {
    maxSections: 20,
    minWordsPerSection: 10
  })

  assert.equal(sections.length, 9)
  assert.equal(sections[8].title, 'Chapter 9')
  assert.equal(sections[8].outlineNumber, '9')
})
