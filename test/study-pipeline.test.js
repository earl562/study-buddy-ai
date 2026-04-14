import test from 'node:test'
import assert from 'node:assert/strict'

import { createStudyPipeline } from '../src/services/study-pipeline.js'

function createSamplePaperText() {
  return `
Abstract
${'This abstract frames the main goal of the study and explains the evaluation context. '.repeat(12)}
1 Introduction
${'The introduction defines the harness problem, the practical constraints, and the design tradeoffs. '.repeat(18)}
2 Methods
${'The methods section explains the data flow, the tool boundaries, and the verification strategy in detail. '.repeat(18)}
`
}

test('inspectStudySource returns repo-friendly metadata for PDFs', async () => {
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => ({
      info: { Title: 'Externalization in LLM Agents' },
      text: createSamplePaperText()
    })
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6
  })

  assert.equal(inspection.ok, true)
  assert.equal(inspection.document.title, 'Externalization in LLM Agents')
  assert.equal(inspection.extraction.strategy, 'pdf-text-with-heading-split')
  assert.equal(inspection.document.sectionCount >= 2, true)
  assert.equal(Object.hasOwn(inspection.sections[0], 'text'), false)
  assert.equal(typeof inspection.sections[0].preview, 'string')
})

test('generateStudyOutput only exports the selected sections', async () => {
  const exportCalls = []
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => ({
      info: { Title: 'Selection Test PDF' },
      text: createSamplePaperText()
    }),
    generateSectionOutputs: async (section) => ({
      summary: `Summary for ${section.id}`,
      narrative: `Narrative for ${section.id}`,
      modeUsed: 'local-template'
    }),
    exportDocx: async ({ sections }) => {
      exportCalls.push(sections.map((section) => section.id))
      return '/tmp/study-forge-selection.docx'
    }
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6
  })

  const selectedId = inspection.sections[0].id
  const result = await pipeline.generateStudyOutput({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6,
    selectedSectionIds: [selectedId],
    protagonistName: 'Earl',
    sectionNotesById: {
      [selectedId]: 'tool routing is the core concept'
    }
  })

  assert.equal(result.ok, true)
  assert.equal(result.document.sectionCount, 1)
  assert.deepEqual(exportCalls[0], [selectedId])
  assert.equal(result.sections[0].id, selectedId)
  assert.equal(result.sections[0].listenerNotes, 'tool routing is the core concept')
  assert.equal(result.modeUsed, 'local-template')
})

test('generateStudyOutput rejects an explicitly empty selection', async () => {
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => ({
      info: { Title: 'Selection Test PDF' },
      text: createSamplePaperText()
    })
  })

  const result = await pipeline.generateStudyOutput({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6,
    selectedSectionIds: []
  })

  assert.equal(result.ok, false)
  assert.match(result.error, /Select at least one section/)
})

test('inspectStudySource reports local whisper metadata for audio inputs', async () => {
  const pipeline = createStudyPipeline({
    prepareAudioSource: async () => ({
      localPath: '/tmp/chapter.wav',
      sourceKind: 'remote-url'
    }),
    transcribeAudioSource: async () => ({
      text: 'This transcript explains the mission architecture. It then expands on the fallback planning loop. Finally it covers evaluation details.',
      commandUsed: 'whisper',
      modelUsed: 'base'
    })
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'audio',
    source: 'https://example.com/chapter.wav',
    sectionLimit: 4
  })

  assert.equal(inspection.ok, true)
  assert.equal(inspection.extraction.strategy, 'local-whisper-transcript')
  assert.equal(inspection.extraction.whisperCommand, 'whisper')
  assert.equal(inspection.extraction.whisperModel, 'base')
})
