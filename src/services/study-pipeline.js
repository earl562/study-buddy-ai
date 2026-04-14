import pdf from 'pdf-parse/lib/pdf-parse.js'

import { prepareAudioSource } from './audio-source.js'
import { exportDocx } from './docx-export.js'
import { loadPdfBuffer, isRemoteSource } from './pdf-source.js'
import { splitIntoSections } from './section-splitter.js'
import { generateSectionOutputs, trimWords } from './story-engine.js'
import { transcribeAudioWithWhisper } from './whisper-transcriber.js'

function inferTitle(source, text) {
  const firstNonEmptyLine = text.split('\n').map((line) => line.trim()).find(Boolean)
  if (firstNonEmptyLine) return firstNonEmptyLine.slice(0, 120)
  return source.split('/').pop() || 'study-forge-document'
}

function normalizeText(text) {
  return String(text || '')
    .replace(/\u0000/g, ' ')
    .replace(/\r\n/g, '\n')
    .trim()
}

function buildInspectionKey({ inputKind, source, sectionLimit }) {
  return JSON.stringify([inputKind, source, sectionLimit])
}

function assertSupportedInputKind(inputKind) {
  if (inputKind !== 'pdf' && inputKind !== 'audio') {
    throw new Error('Input type must be either "pdf" or "audio".')
  }
}

function toInspectableSection(section) {
  return {
    id: section.id,
    title: section.title,
    text: section.text,
    wordCount: section.wordCount,
    preview: trimWords(section.text, 28)
  }
}

function toGeneratedSection(section) {
  const { text, ...rest } = section
  return rest
}

export function createStudyPipeline(overrides = {}) {
  const inspectionCache = new Map()
  const dependencies = {
    loadPdfBuffer,
    parsePdfBuffer: async (buffer) => await pdf(buffer),
    prepareAudioSource,
    transcribeAudioSource: transcribeAudioWithWhisper,
    splitSections: splitIntoSections,
    generateSectionOutputs,
    exportDocx,
    ...overrides
  }

  async function inspectSourceInternal({
    inputKind,
    source,
    sectionLimit = 20
  }) {
    const normalizedSource = source?.trim()
    if (!normalizedSource) {
      throw new Error('Provide a source URL or local file path before inspecting.')
    }

    assertSupportedInputKind(inputKind)

    if (inputKind === 'pdf') {
      const buffer = await dependencies.loadPdfBuffer(normalizedSource)
      const parsed = await dependencies.parsePdfBuffer(buffer)
      const normalizedText = normalizeText(parsed.text)

      if (!normalizedText) {
        throw new Error('No extractable text was found in the PDF.')
      }

      const sections = dependencies.splitSections(normalizedText, {
        maxSections: sectionLimit
      })

      if (sections.length === 0) {
        throw new Error('No chapter-like sections could be extracted from the PDF.')
      }

      return {
        inputKind,
        source: normalizedSource,
        document: {
          title: parsed.info?.Title?.trim() || inferTitle(normalizedSource, normalizedText)
        },
        normalizedText,
        extraction: {
          strategy: 'pdf-text-with-heading-split',
          sourceKind: isRemoteSource(normalizedSource) ? 'remote-url' : 'local-file'
        },
        sections
      }
    }

    const preparedAudio = await dependencies.prepareAudioSource(normalizedSource)
    const transcription = await dependencies.transcribeAudioSource(preparedAudio.localPath)
    const normalizedText = normalizeText(transcription.text)

    if (!normalizedText) {
      throw new Error('Whisper returned an empty transcript.')
    }

    const sections = dependencies.splitSections(normalizedText, {
      maxSections: sectionLimit
    })

    if (sections.length === 0) {
      throw new Error('No study segments could be extracted from the transcript.')
    }

    return {
      inputKind,
      source: normalizedSource,
      document: {
        title: inferTitle(normalizedSource, normalizedText)
      },
      normalizedText,
      extraction: {
        strategy: 'local-whisper-transcript',
        sourceKind: preparedAudio.sourceKind,
        whisperCommand: transcription.commandUsed,
        whisperModel: transcription.modelUsed
      },
      sections
    }
  }

  async function inspectStudySource(payload) {
    try {
      const inspection = await inspectSourceInternal(payload)
      inspectionCache.set(buildInspectionKey(payload), inspection)

      return {
        ok: true,
        inputKind: inspection.inputKind,
        source: inspection.source,
        document: {
          ...inspection.document,
          sectionCount: inspection.sections.length
        },
        normalizedText: inspection.normalizedText,
        extraction: inspection.extraction,
        sections: inspection.sections.map(toInspectableSection)
      }
    } catch (error) {
      return {
        ok: false,
        error: error.message
      }
    }
  }

  async function generateStudyOutput({
    inputKind,
    source,
    selectedSectionIds,
    sectionNotesById = {},
    protagonistName = 'You',
    sectionLimit = 20
  }) {
    try {
      const cacheKey = buildInspectionKey({
        inputKind,
        source,
        sectionLimit
      })

      const inspection = inspectionCache.get(cacheKey) || await inspectSourceInternal({
        inputKind,
        source,
        sectionLimit
      })

      inspectionCache.set(cacheKey, inspection)

      if (Array.isArray(selectedSectionIds) && selectedSectionIds.length === 0) {
        throw new Error('Select at least one section before generating study output.')
      }

      if (Array.isArray(selectedSectionIds)) {
        const knownIds = new Set(inspection.sections.map((section) => section.id))
        const unknownIds = selectedSectionIds.filter((sectionId) => !knownIds.has(sectionId))
        if (unknownIds.length > 0) {
          throw new Error(`Unknown selected section ids: ${unknownIds.join(', ')}`)
        }
      }

      const selectedIds = new Set(
        selectedSectionIds?.length
          ? selectedSectionIds
          : inspection.sections.map((section) => section.id)
      )

      const selectedSections = inspection.sections.filter((section) => selectedIds.has(section.id))
      if (selectedSections.length === 0) {
        throw new Error('Select at least one section before generating study output.')
      }

      const enrichedSections = []
      for (const section of selectedSections) {
        const listenerNotes = sectionNotesById[section.id] || ''
        const outputs = await dependencies.generateSectionOutputs(section, {
          protagonistName,
          listenerNotes
        })
        enrichedSections.push({
          ...section,
          listenerNotes,
          summary: outputs.summary,
          narrative: outputs.narrative,
          modeUsed: outputs.modeUsed
        })
      }

      const docxPath = await dependencies.exportDocx({
        title: inspection.document.title,
        source: inspection.source,
        sections: enrichedSections
      })

      return {
        ok: true,
        modeUsed: enrichedSections[0]?.modeUsed || 'local-template',
        document: {
          title: inspection.document.title,
          sectionCount: enrichedSections.length,
          detectedSectionCount: inspection.sections.length
        },
        extraction: inspection.extraction,
        sections: enrichedSections.map(toGeneratedSection),
        outputs: {
          docxPath
        }
      }
    } catch (error) {
      return {
        ok: false,
        error: error.message
      }
    }
  }

  async function getSectionForReading({
    inputKind,
    source,
    sectionId,
    sectionLimit = 20
  }) {
    const cacheKey = buildInspectionKey({
      inputKind,
      source,
      sectionLimit
    })
    const inspection = inspectionCache.get(cacheKey) || await inspectSourceInternal({
      inputKind,
      source,
      sectionLimit
    })

    inspectionCache.set(cacheKey, inspection)
    const section = inspection.sections.find((entry) => entry.id === sectionId)
    if (!section) {
      throw new Error('Requested section was not found in the current inspection.')
    }

    return {
      title: inspection.document.title,
      section
    }
  }

  function clearInspectionCache() {
    inspectionCache.clear()
  }

  return {
    inspectStudySource,
    generateStudyOutput,
    getSectionForReading,
    clearInspectionCache
  }
}

const defaultStudyPipeline = createStudyPipeline()

export const inspectStudySource = defaultStudyPipeline.inspectStudySource
export const generateStudyOutput = defaultStudyPipeline.generateStudyOutput
export const getStudySectionForReading = defaultStudyPipeline.getSectionForReading
export const clearStudyInspectionCache = defaultStudyPipeline.clearInspectionCache
