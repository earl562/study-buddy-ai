import { renderInspectionMarkup, renderResultMarkup } from './render-result.js'

const inputKind = document.querySelector('#inputKind')
const protagonistName = document.querySelector('#protagonistName')
const sourceInput = document.querySelector('#sourceInput')
const pickButton = document.querySelector('#pickButton')
const inspectButton = document.querySelector('#inspectButton')
const runButton = document.querySelector('#runButton')
const stopSpeakingButton = document.querySelector('#stopSpeakingButton')
const sectionLimit = document.querySelector('#sectionLimit')
const sourceSummary = document.querySelector('#sourceSummary')
const selectionDetails = document.querySelector('#selectionDetails')
const readingTitle = document.querySelector('#readingTitle')
const readingHint = document.querySelector('#readingHint')
const readingMeta = document.querySelector('#readingMeta')
const sectionBox = document.querySelector('#sectionBox')
const selectionSummary = document.querySelector('#selectionSummary')
const statusBox = document.querySelector('#statusBox')
const resultsBox = document.querySelector('#resultsBox')

const DEFAULT_SOURCE = 'https://arxiv.org/pdf/2604.08224'
const state = {
  inspection: null,
  notesById: {},
  currentReadingLabel: null,
  latestResult: null
}

function setStatus(title, lines = []) {
  statusBox.textContent = [title, ...lines].filter(Boolean).join('\n')
}

function resetResults(message = 'No study output yet.') {
  state.latestResult = null
  resultsBox.innerHTML = `<p class="empty-note">${message}</p>`
}

function setReadingState(title, hint, meta = '', isSpeaking = false) {
  state.currentReadingLabel = isSpeaking ? title : null
  readingTitle.textContent = title
  readingHint.textContent = hint
  readingMeta.textContent = meta || (isSpeaking ? 'Reading aloud now.' : 'No section is playing yet.')
  stopSpeakingButton.disabled = !isSpeaking
}

function clearInspection(message = 'No source inspected yet.') {
  state.inspection = null
  state.notesById = {}
  selectionSummary.textContent = message
  selectionDetails.textContent = message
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
    selectionDetails.textContent = 'Inspect a source to start a listening session.'
    runButton.disabled = true
    return
  }

  const selectedCount = getSelectedSectionIds().length
  const noteCount = Object.values(getSectionNotesById()).filter(Boolean).length
  selectionSummary.textContent = `${selectedCount} of ${state.inspection.sections.length} sections selected.`
  selectionDetails.textContent = `${noteCount} sections have notes. Main character: ${protagonistName.value.trim() || 'You'}.`
  runButton.disabled = selectedCount === 0
}

function renderInspection(inspection) {
  state.inspection = inspection
  const selectedIds = inspection.sections.map((section) => section.id)
  sectionBox.innerHTML = renderInspectionMarkup(inspection, selectedIds, state.notesById)
  updateSelectionSummary()
}

function getSectionNotesById() {
  return [...sectionBox.querySelectorAll('.section-note')]
    .reduce((notes, textarea) => {
      const sectionId = textarea.getAttribute('data-note-section-id')
      if (sectionId) {
        notes[sectionId] = textarea.value.trim()
      }
      return notes
    }, {})
}

function getInspectStatusMessage(kind) {
  if (kind === 'audio') {
    return {
      title: 'Listening pass in progress...',
      lines: [
        'Opening audio source',
        'Transcribing with local Whisper',
        'Finding study-sized segments'
      ]
    }
  }

  return {
    title: 'Reading paper structure...',
    lines: [
      'Opening PDF source',
      'Extracting text',
      'Finding chapter-like sections'
    ]
  }
}

function getRunStatusMessage(selectedCount) {
  return {
    title: 'Turning your session into a study packet...',
    lines: [
      `${selectedCount} sections selected`,
      'Writing summaries',
      'Building your sci-fi recap',
      'Exporting a DOCX'
    ]
  }
}

function syncSourcePlaceholder() {
  sourceInput.placeholder = inputKind.value === 'audio'
    ? 'https://example.com/chapter-01.mp3 or /path/to/audio.wav'
    : DEFAULT_SOURCE
  sourceSummary.textContent = inputKind.value === 'audio'
    ? 'Paste an audio URL or choose a local audio file. Whisper handles the transcript.'
    : 'Paste a paper/book PDF URL or choose a local PDF. Study Forge extracts the text directly.'
}

sectionBox.addEventListener('change', (event) => {
  if (event.target instanceof HTMLInputElement && event.target.classList.contains('section-checkbox')) {
    updateSelectionSummary()
  }
})

sectionBox.addEventListener('input', (event) => {
  if (event.target instanceof HTMLTextAreaElement && event.target.classList.contains('section-note')) {
    state.notesById = getSectionNotesById()
  }
})

sectionBox.addEventListener('click', async (event) => {
  const target = event.target
  if (!(target instanceof HTMLButtonElement) || !target.hasAttribute('data-read-section')) {
    return
  }

  if (!state.inspection) {
    setStatus('Inspect a source before reading a section aloud.')
    return
  }

  const sectionId = target.getAttribute('data-read-section')
  if (!sectionId) return

  setStatus('Starting read-aloud...', [
    `Section: ${sectionId}`,
    'Use Stop Reading any time'
  ])

  const result = await window.studyForge.speakSection({
    ...getBasePayload(),
    sectionId
  })

  if (!result.ok) {
    setReadingState('Ready to read aloud', 'Use Read aloud on a section or generated recap.')
    setStatus('Read-aloud failed.', [result.error])
    return
  }

  const section = state.inspection.sections.find((entry) => entry.id === sectionId)
  setReadingState(section?.title || 'Reading section', 'The source section is being read aloud now.', 'Source playback active.', true)
  setStatus('Reading aloud.', [
    section?.title || sectionId
  ])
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

stopSpeakingButton.addEventListener('click', async () => {
  const result = await window.studyForge.stopSpeaking()
  if (result.ok) {
    setReadingState('Ready to read aloud', 'Use Read aloud on a section or generated recap.')
    setStatus('Read-aloud stopped.')
  }
})

inspectButton.addEventListener('click', async () => {
  const payload = getBasePayload()
  if (!payload.source) {
    setStatus('Please enter a source URL or choose a local file first.')
    return
  }

  const inspectStatus = getInspectStatusMessage(payload.inputKind)
  setStatus(inspectStatus.title, inspectStatus.lines)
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
    setStatus('Inspection complete.', [
      `${result.document.sectionCount} sections are ready to study`,
      result.inputKind === 'audio' ? 'You can listen and take notes now.' : 'You can listen, trim selections, and take notes now.'
    ])
    resetResults('Generate study output to see summaries and narration.')
  } catch (error) {
    clearInspection('Inspection failed.')
    resetResults()
    setStatus('Unexpected error.', [error.message])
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
    protagonistName: protagonistName.value.trim() || 'You',
    selectedSectionIds,
    sectionNotesById: getSectionNotesById()
  }

  const runStatus = getRunStatusMessage(selectedSectionIds.length)
  setStatus(runStatus.title, runStatus.lines)

  try {
    const result = await window.studyForge.runStudy(payload)
    if (!result.ok) {
      setStatus('Generation failed.', [result.error])
      resetResults()
      return
    }

    state.latestResult = result
    resultsBox.innerHTML = renderResultMarkup(result)
    setStatus('Study packet ready.', [
      `${result.document.sectionCount} sections turned into a recap`,
      'Use Open DOCX or Reveal in Finder to keep going'
    ])
  } catch (error) {
    resetResults()
    setStatus('Unexpected error.', [error.message])
  }
})

resultsBox.addEventListener('click', async (event) => {
  const target = event.target
  if (!(target instanceof HTMLButtonElement)) {
    return
  }

  if (target.hasAttribute('data-open-docx')) {
    const result = await window.studyForge.openDocx({
      path: target.getAttribute('data-open-docx')
    })
    setStatus(result.ok ? 'Opened DOCX.' : 'Could not open DOCX.', result.ok ? [] : [result.error])
    return
  }

  if (target.hasAttribute('data-reveal-docx')) {
    const result = await window.studyForge.revealDocx({
      path: target.getAttribute('data-reveal-docx')
    })
    setStatus(result.ok ? 'Revealed DOCX in Finder.' : 'Could not reveal DOCX.', result.ok ? [] : [result.error])
    return
  }

  if (target.hasAttribute('data-read-generated')) {
    const sectionId = target.getAttribute('data-read-generated')
    const section = state.latestResult?.sections?.find((entry) => entry.id === sectionId)
    if (!section) {
      setStatus('Could not find the generated recap for that section.')
      return
    }

    const result = await window.studyForge.speakText({
      text: `${section.title}. ${section.narrative}`
    })

    if (!result.ok) {
      setReadingState('Ready to read aloud', 'Use Read aloud on a section or generated recap.')
      setStatus('Recap playback failed.', [result.error])
      return
    }

    setReadingState(section.title, 'The generated sci-fi recap is being read aloud now.', 'Recap playback active.', true)
    setStatus('Reading recap aloud.', [section.title])
  }
})

syncSourcePlaceholder()
setReadingState('Ready to read aloud', 'Use Read aloud on a section or generated recap.')
resetResults()
