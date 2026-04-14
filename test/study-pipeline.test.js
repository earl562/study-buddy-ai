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
  assert.equal(typeof inspection.sections[0].text, 'string')
  assert.equal(typeof inspection.sections[0].preview, 'string')
})

test('inspectStudySource falls back to a source-derived title when PDF metadata is missing', async () => {
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => ({
      info: {},
      text: '\u0000First meaningful line\nSecond line'
    })
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: 'https://example.com/research/session-paper.pdf',
    sectionLimit: 2
  })

  assert.equal(inspection.ok, true)
  assert.equal(inspection.document.title, 'First meaningful line')
  assert.equal(inspection.normalizedText.includes('\u0000'), false)
})

test('inspectStudySource reports local-file sourceKind for local PDFs', async () => {
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => ({
      info: { Title: 'Local PDF' },
      text: createSamplePaperText()
    })
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: '/tmp/local-paper.pdf',
    sectionLimit: 6
  })

  assert.equal(inspection.ok, true)
  assert.equal(inspection.extraction.sourceKind, 'local-file')
})

test('inspectStudySource rejects missing source and unsupported input kinds', async () => {
  const pipeline = createStudyPipeline()

  const missingSource = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: '   '
  })
  const unsupportedInput = await pipeline.inspectStudySource({
    inputKind: 'video',
    source: '/tmp/video.mp4'
  })

  assert.equal(missingSource.ok, false)
  assert.match(missingSource.error, /Provide a source URL or local file path/)
  assert.equal(unsupportedInput.ok, false)
  assert.match(unsupportedInput.error, /Input type must be either "pdf" or "audio"/)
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

test('generateStudyOutput uses all detected sections when selectedSectionIds is omitted', async () => {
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

  const result = await pipeline.generateStudyOutput({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6
  })

  assert.equal(result.ok, true)
  assert.equal(result.document.sectionCount, inspection.sections.length)
  assert.deepEqual(exportCalls[0], inspection.sections.map((section) => section.id))
})

test('generateStudyOutput rejects unknown selected section ids', async () => {
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => ({
      info: { Title: 'Selection Test PDF' },
      text: createSamplePaperText()
    })
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6
  })

  const result = await pipeline.generateStudyOutput({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6,
    selectedSectionIds: [inspection.sections[0].id, 'missing-section-id']
  })

  assert.equal(result.ok, false)
  assert.match(result.error, /Unknown selected section/)
})

test('getSectionForReading returns the requested section and reuses the keyed cache', async () => {
  let parseCount = 0
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => {
      parseCount += 1
      return {
        info: { Title: 'Selection Test PDF' },
        text: createSamplePaperText()
      }
    }
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6
  })

  const result = await pipeline.getSectionForReading({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6,
    sectionId: inspection.sections[1].id
  })

  assert.equal(result.title, 'Selection Test PDF')
  assert.equal(result.section.id, inspection.sections[1].id)
  assert.equal(parseCount, 1)
})

test('getSectionForReading errors on an unknown section id', async () => {
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => ({
      info: { Title: 'Selection Test PDF' },
      text: createSamplePaperText()
    })
  })

  await assert.rejects(
    () => pipeline.getSectionForReading({
      inputKind: 'pdf',
      source: 'https://arxiv.org/pdf/2604.08224',
      sectionLimit: 6,
      sectionId: 'missing'
    }),
    /Requested section was not found/
  )
})

test('getSectionForReading re-inspects when the section limit changes', async () => {
  let parseCount = 0
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => {
      parseCount += 1
      return {
        info: { Title: 'Selection Test PDF' },
        text: createSamplePaperText()
      }
    }
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 2
  })

  await pipeline.getSectionForReading({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 4,
    sectionId: inspection.sections[0].id
  })

  assert.equal(parseCount, 2)
})

test('clearInspectionCache forces a fresh inspection on the next read request', async () => {
  let parseCount = 0
  const pipeline = createStudyPipeline({
    loadPdfBuffer: async () => Buffer.from('pdf'),
    parsePdfBuffer: async () => {
      parseCount += 1
      return {
        info: { Title: 'Selection Test PDF' },
        text: createSamplePaperText()
      }
    }
  })

  const inspection = await pipeline.inspectStudySource({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6
  })

  pipeline.clearInspectionCache()

  await pipeline.getSectionForReading({
    inputKind: 'pdf',
    source: 'https://arxiv.org/pdf/2604.08224',
    sectionLimit: 6,
    sectionId: inspection.sections[0].id
  })

  assert.equal(parseCount, 2)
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
