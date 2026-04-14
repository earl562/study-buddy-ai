import { renderInspectionMarkup, renderResultMarkup } from './render-result.js'

const inputKind = document.querySelector('#inputKind')
const sourceInput = document.querySelector('#sourceInput')
const pickButton = document.querySelector('#pickButton')
const inspectButton = document.querySelector('#inspectButton')
const runButton = document.querySelector('#runButton')
const sectionLimit = document.querySelector('#sectionLimit')
const sectionBox = document.querySelector('#sectionBox')
const selectionSummary = document.querySelector('#selectionSummary')
const statusBox = document.querySelector('#statusBox')
const resultsBox = document.querySelector('#resultsBox')

const DEFAULT_SOURCE = 'https://arxiv.org/pdf/2604.08224'
const state = {
  inspection: null
}

function setStatus(text) {
  statusBox.textContent = text
}

function resetResults(message = 'No study output yet.') {
  resultsBox.innerHTML = `<p class="empty-note">${message}</p>`
}

function clearInspection(message = 'No source inspected yet.') {
  state.inspection = null
  selectionSummary.textContent = message
  sectionBox.innerHTML = `<p class="empty-note">${message}</p>`
  runButton.disabled = true
}

function invalidateInspection(message = 'Source changed. Inspect again to refresh chapters.') {
  clearInspection(message)
  resetResults()
}

function getBasePayload() {
  return {
    inputKind: inputKind.value,
    source: sourceInput.value.trim(),
    sectionLimit: Number(sectionLimit.value)
  }
}

function getSelectedSectionIds() {
  return [...sectionBox.querySelectorAll('.section-checkbox:checked')]
    .map((checkbox) => checkbox.getAttribute('data-section-id'))
    .filter(Boolean)
}

function updateSelectionSummary() {
  if (!state.inspection) {
    selectionSummary.textContent = 'No source inspected yet.'
    runButton.disabled = true
    return
  }

  const selectedCount = getSelectedSectionIds().length
  selectionSummary.textContent = `${selectedCount} of ${state.inspection.sections.length} sections selected.`
  runButton.disabled = selectedCount === 0
}

function renderInspection(inspection) {
  state.inspection = inspection
  const selectedIds = inspection.sections.map((section) => section.id)
  sectionBox.innerHTML = renderInspectionMarkup(inspection, selectedIds)
  updateSelectionSummary()
}

function getInspectStatusMessage(kind) {
  if (kind === 'audio') {
    return [
      'Inspecting audio source...',
      '- opening or downloading audio',
      '- transcribing with local Whisper',
      '- splitting transcript into study segments'
    ].join('\n')
  }

  return [
    'Inspecting PDF source...',
    '- opening or downloading PDF',
    '- extracting text',
    '- splitting text into chapter-like sections'
  ].join('\n')
}

function getRunStatusMessage(selectedCount) {
  return [
    'Generating study output...',
    `- selected sections: ${selectedCount}`,
    '- creating deterministic summaries',
    '- writing sci-fi narration',
    '- exporting local DOCX'
  ].join('\n')
}

function syncSourcePlaceholder() {
  sourceInput.placeholder = inputKind.value === 'audio'
    ? 'https://example.com/chapter-01.mp3 or /path/to/audio.wav'
    : DEFAULT_SOURCE
}

sectionBox.addEventListener('change', (event) => {
  if (event.target instanceof HTMLInputElement && event.target.classList.contains('section-checkbox')) {
    updateSelectionSummary()
  }
})

sourceInput.addEventListener('input', () => {
  if (state.inspection) {
    invalidateInspection('Source changed. Inspect again to refresh chapters.')
  }
})

sectionLimit.addEventListener('input', () => {
  if (state.inspection) {
    invalidateInspection('Section limit changed. Inspect again to refresh chapters.')
  }
})

inputKind.addEventListener('change', () => {
  syncSourcePlaceholder()
  if (sourceInput.value.trim() === DEFAULT_SOURCE && inputKind.value === 'audio') {
    sourceInput.value = ''
  }
  invalidateInspection('Input type changed. Inspect again to refresh chapters.')
})

pickButton.addEventListener('click', async () => {
  const result = await window.studyForge.pickSourceFile({
    inputKind: inputKind.value
  })

  if (!result.canceled) {
    sourceInput.value = result.path
    invalidateInspection('File selected. Inspect the source to detect chapters.')
  }
})

inspectButton.addEventListener('click', async () => {
  const payload = getBasePayload()
  if (!payload.source) {
    setStatus('Please enter a source URL or choose a local file first.')
    return
  }

  setStatus(getInspectStatusMessage(payload.inputKind))
  clearInspection('Inspecting source...')
  resetResults()

  try {
    const result = await window.studyForge.inspectSource(payload)
    if (!result.ok) {
      setStatus(`Failed.\n${result.error}`)
      clearInspection('Inspection failed.')
      return
    }

    renderInspection(result)
    setStatus(
      `Inspection complete.\nInput: ${result.inputKind}\nExtraction: ${result.extraction.strategy}\nDetected sections: ${result.document.sectionCount}`
    )
    resetResults('Generate study output to see summaries and narration.')
  } catch (error) {
    clearInspection('Inspection failed.')
    resetResults()
    setStatus(`Unexpected error.\n${error.message}`)
  }
})

runButton.addEventListener('click', async () => {
  if (!state.inspection) {
    setStatus('Inspect a source before generating study output.')
    return
  }

  const selectedSectionIds = getSelectedSectionIds()
  if (selectedSectionIds.length === 0) {
    setStatus('Select at least one section before generating study output.')
    return
  }

  const payload = {
    ...getBasePayload(),
    selectedSectionIds
  }

  setStatus(getRunStatusMessage(selectedSectionIds.length))

  try {
    const result = await window.studyForge.runStudy(payload)
    if (!result.ok) {
      setStatus(`Failed.\n${result.error}`)
      resetResults()
      return
    }

    resultsBox.innerHTML = renderResultMarkup(result)
    setStatus(
      `Completed.\nSelected sections: ${result.document.sectionCount}\nDetected sections: ${result.document.detectedSectionCount}\nExtraction: ${result.extraction.strategy}\nDOCX: ${result.outputs.docxPath}`
    )
  } catch (error) {
    resetResults()
    setStatus(`Unexpected error.\n${error.message}`)
  }
})

syncSourcePlaceholder()
resetResults()
