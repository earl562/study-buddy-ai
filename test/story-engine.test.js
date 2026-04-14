import test from 'node:test'
import assert from 'node:assert/strict'

import { createSciFiNarrative, generateSectionOutputs, summarizeSection } from '../src/services/story-engine.js'

const section = {
  title: 'Introduction',
  text: [
    'Study Forge turns long research documents into smaller study packets for faster review.',
    'It keeps PDF extraction separate from audio transcription so the pipeline stays honest.',
    'The app also exports each selected section as a sci-fi flavored study note.'
  ].join(' ')
}

test('summarizeSection extracts a concise deterministic summary', () => {
  const summary = summarizeSection(section)

  assert.equal(summary.includes('Study Forge turns long research documents into smaller study packets for faster review.'), true)
  assert.equal(summary.includes('the pipeline stays honest'), true)
})

test('summarizeSection returns the first two sentences when the section is short', () => {
  const summary = summarizeSection(section)

  assert.equal(
    summary,
    [
      'Study Forge turns long research documents into smaller study packets for faster review.',
      'It keeps PDF extraction separate from audio transcription so the pipeline stays honest.'
    ].join(' ')
  )
})

test('summarizeSection falls back to trimmed raw text when no sentence punctuation exists', () => {
  const summary = summarizeSection({
    title: 'Methods',
    text: 'dense section text without punctuation markers but still full of words for trimming logic to handle correctly'
  }, {
    maxWords: 8
  })

  assert.equal(summary, 'dense section text without punctuation markers but still')
})

test('createSciFiNarrative rewrites the section into a stable sci-fi voice', () => {
  const narrative = createSciFiNarrative(section, {
    protagonistName: 'Earl',
    listenerNotes: 'sandbox boundaries matter the most'
  })

  assert.equal(narrative.includes('research cruiser'), true)
  assert.equal(narrative.includes('mission briefing'), true)
  assert.equal(narrative.includes('Earl'), true)
  assert.equal(narrative.includes('sandbox boundaries matter the most'), true)
})

test('createSciFiNarrative falls back to You and omits note sentence when notes are blank', () => {
  const narrative = createSciFiNarrative(section, {
    protagonistName: '   ',
    listenerNotes: '   '
  })

  assert.equal(narrative.includes('mission briefing for You'), true)
  assert.equal(narrative.includes('Your field notes emphasize'), false)
  assert.equal(narrative.endsWith('machine intelligence.'), true)
})

test('generateSectionOutputs uses the local deterministic writer', async () => {
  const result = await generateSectionOutputs(section, {
    protagonistName: 'Earl',
    listenerNotes: 'context windows are part of the challenge'
  })

  assert.equal(result.modeUsed, 'local-template')
  assert.equal(typeof result.summary, 'string')
  assert.equal(typeof result.narrative, 'string')
  assert.equal(result.narrative.includes('Earl'), true)
  assert.equal(result.narrative.includes('context windows are part of the challenge'), true)
})

test('summarizeSection ranks content-bearing sentences ahead of short noise in longer sections', () => {
  const rankedSection = {
    title: 'Methods',
    text: [
      'Noise sentence.',
      'The reactor lattice stabilizes the engine feedback loop during evaluation and keeps the mission aligned with observable data.',
      'A secondary control sentence describes fallback handling for parser drift and section scoring.',
      'Tiny note.'
    ].join(' ')
  }

  const summary = summarizeSection(rankedSection)

  assert.equal(
    summary,
    'The reactor lattice stabilizes the engine feedback loop during evaluation and keeps the mission aligned with observable data. A secondary control sentence describes fallback handling for parser drift and section scoring.'
  )
})

test('createSciFiNarrative uses deterministic keyword ordering and lowercases the summary lead-in', () => {
  const rankedSection = {
    title: 'Methods',
    text: [
      'Noise sentence.',
      'The reactor lattice stabilizes the engine feedback loop during evaluation and keeps the mission aligned with observable data.',
      'A secondary control sentence describes fallback handling for parser drift and section scoring.',
      'Tiny note.'
    ].join(' ')
  }

  const narrative = createSciFiNarrative(rankedSection, {
    protagonistName: 'Earl',
    listenerNotes: 'reactor stability matters most'
  })

  assert.equal(
    narrative,
    'In the archive lanes of a research cruiser, "Methods" becomes a mission briefing for Earl. Earl tracks sentence, aligned, control while the shipboard log records the reactor lattice stabilizes the engine feedback loop during evaluation and keeps the mission aligned with observable data. A secondary control sentence describes fallback handling for parser drift and section scoring.. Your field notes emphasize reactor stability matters most. What began as study notes turns into a sci-fi chronicle where Earl learns systems, tradeoffs, and survival at the edge of machine intelligence.'
  )
})
