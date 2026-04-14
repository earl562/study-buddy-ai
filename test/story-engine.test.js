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

test('createSciFiNarrative rewrites the section into a stable sci-fi voice', () => {
  const narrative = createSciFiNarrative(section)

  assert.equal(narrative.includes('research cruiser'), true)
  assert.equal(narrative.includes('mission briefing'), true)
})

test('generateSectionOutputs uses the local deterministic writer', async () => {
  const result = await generateSectionOutputs(section)

  assert.equal(result.modeUsed, 'local-template')
  assert.equal(typeof result.summary, 'string')
  assert.equal(typeof result.narrative, 'string')
})
