import {
  renderReaderPaneMarkup,
  renderResultMarkup,
  renderSectionListMarkup
} from './render-result.js'

const inputKind = document.querySelector('#inputKind')
const protagonistName = document.querySelector('#protagonistName')
const sourceInput = document.querySelector('#sourceInput')
const pickButton = document.querySelector('#pickButton')
const inspectButton = document.querySelector('#inspectButton')
const runButton = document.querySelector('#runButton')
const stopSpeakingButton = document.querySelector('#stopSpeakingButton')
const sectionLimit = document.querySelector('#sectionLimit')
const sourceSummary = document.querySelector('#sourceSummary')
const providerBadge = document.querySelector('#providerBadge')
const openaiStatus = document.querySelector('#openaiStatus')
const providerDetails = document.querySelector('#providerDetails')
const selectionDetails = document.querySelector('#selectionDetails')
const readingTitle = document.querySelector('#readingTitle')
const readingHint = document.querySelector('#readingHint')
const readingMeta = document.querySelector('#readingMeta')
const activeSectionLabel = document.querySelector('#activeSectionLabel')
const notesState = document.querySelector('#notesState')
const notesEditor = document.querySelector('#notesEditor')
const outputMeta = document.querySelector('#outputMeta')
const sectionBox = document.querySelector('#sectionBox')
const selectionSummary = document.querySelector('#selectionSummary')
const statusBox = document.querySelector('#statusBox')
const resultsBox = document.querySelector('#resultsBox')
const readerPane = document.querySelector('#readerPane')
const buddyOutput = document.querySelector('#buddyOutput')
const buddyQuestion = document.querySelector('#buddyQuestion')
const buddySummaryButton = document.querySelector('#buddySummaryButton')
const buddyConceptsButton = document.querySelector('#buddyConceptsButton')
const buddyMemoryAidButton = document.querySelector('#buddyMemoryAidButton')
const buddyQuestionButton = document.querySelector('#buddyQuestionButton')
const coverTitle = document.querySelector('#coverTitle')
const coverSubtitle = document.querySelector('#coverSubtitle')
const documentTitle = document.querySelector('#documentTitle')
const documentSubtitle = document.querySelector('#documentSubtitle')
const documentMeta = document.querySelector('#documentMeta')

const DEFAULT_SOURCE = 'https://arxiv.org/pdf/2604.08224'
const state = {
  inspection: null,
  notesById: {},
  currentReadingLabel: null,
  latestResult: null,
  browserSpeechActive: false,
  activeSectionId: null,
  providerStatus: null
}

function setStatus(title, lines = []) {
  statusBox.textContent = [title, ...lines].filter(Boolean).join('\n')
}

function setBuddyOutput(title, body, kind = 'default') {
  buddyOutput.innerHTML = `
    <article class="result-card ${kind === 'error' ? 'error-card' : ''}">
      <h3>${title}</h3>
      <p>${body}</p>
    </article>
  `
}

function resetResults(message = 'Generate a study output to see summaries, narration, and export actions.') {
  state.latestResult = null
  outputMeta.textContent = 'No recap yet'
  resultsBox.innerHTML = `<p class="empty-note">${message}</p>`
}

function setReadingState(title, hint, meta = '', isSpeaking = false) {
  state.currentReadingLabel = isSpeaking ? title : null
  readingTitle.textContent = title
  readingHint.textContent = hint
  readingMeta.textContent = meta || (isSpeaking ? 'Reading aloud now.' : 'No section is playing yet.')
  stopSpeakingButton.disabled = !isSpeaking
}

function getActiveSection() {
  return state.inspection?.sections?.find((section) => section.id === state.activeSectionId) || null
}

function canUseBrowserSpeech() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

function stopBrowserSpeech() {
  if (!canUseBrowserSpeech()) return
  window.speechSynthesis.cancel()
  state.browserSpeechActive = false
}

function speakWithBrowser(text, { title, hint }) {
  if (!canUseBrowserSpeech()) return false

  stopBrowserSpeech()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.onend = () => {
    state.browserSpeechActive = false
    setReadingState('Ready to read aloud', 'Use Read aloud on a chapter or generated recap.')
    setStatus('Read-aloud finished.')
  }
  utterance.onerror = () => {
    state.browserSpeechActive = false
    setReadingState('Ready to read aloud', 'Use Read aloud on a chapter or generated recap.')
    setStatus('Read-aloud failed.', ['Browser speech synthesis could not play this section.'])
  }

  state.browserSpeechActive = true
  window.speechSynthesis.speak(utterance)
  setReadingState(title, `${hint} Browser voice fallback is active.`, 'Browser playback active.', true)
  setStatus('Reading aloud.', [title, 'Using browser voice fallback'])
  return true
}

async function beginReading({ title, hint, fallbackText, startNative }) {
  setStatus('Starting read-aloud...', [title, 'Use Stop Reading any time'])
  const result = await startNative()

  if (result.ok) {
    const playbackMeta = result.provider === 'elevenlabs'
      ? 'ElevenLabs playback active.'
      : 'Local playback active.'
    setReadingState(title, hint, playbackMeta, true)
    setStatus('Reading aloud.', result.fallbackReason
      ? [title, `Fallback reason: ${result.fallbackReason}`]
      : [title])
    return
  }

  if (speakWithBrowser(fallbackText, { title, hint })) {
    return
  }

  setReadingState('Ready to read aloud', 'Use Read aloud on a chapter or generated recap.')
  setStatus('Read-aloud failed.', [result.error || 'No speech backend was available.'])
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

function getSectionNotesById() {
  return { ...state.notesById }
}

function syncSourcePlaceholder() {
  sourceInput.placeholder = inputKind.value === 'audio'
    ? 'https://example.com/chapter-01.mp3 or /path/to/audio.wav'
    : DEFAULT_SOURCE
  sourceSummary.textContent = inputKind.value === 'audio'
    ? 'Paste an audio URL or choose a local audio file. Whisper handles the transcript.'
    : 'Paste a paper or book PDF URL or choose a local PDF. Study Forge extracts the text directly.'
}

function renderSectionList() {
  if (!state.inspection) {
    sectionBox.innerHTML = '<p class="empty-note">Inspect a source to build your reading list.</p>'
    return
  }

  sectionBox.innerHTML = renderSectionListMarkup(state.inspection, {
    activeSectionId: state.activeSectionId,
    selectedSectionIds: getSelectedSectionIds(),
    notesById: state.notesById
  })
}

function renderReaderPane() {
  if (!state.inspection) {
    readerPane.innerHTML = '<p class="empty-note">Your active reading view will appear here after inspection.</p>'
    activeSectionLabel.textContent = 'Choose a chapter to start taking notes.'
    notesState.textContent = 'No active section'
    notesEditor.value = ''
    notesEditor.disabled = true
    return
  }

  const section = getActiveSection()
  readerPane.innerHTML = renderReaderPaneMarkup({
    documentTitle: state.inspection.document.title,
    extraction: state.inspection.extraction,
    section,
    note: section ? state.notesById[section.id] || '' : ''
  })

  if (!section) {
    activeSectionLabel.textContent = 'Choose a chapter to start taking notes.'
    notesState.textContent = 'No active section'
    notesEditor.value = ''
    notesEditor.disabled = true
    return
  }

  activeSectionLabel.textContent = section.title
  notesState.textContent = state.notesById[section.id]?.trim() ? 'Saved locally' : 'Ready for notes'
  notesEditor.disabled = false
  notesEditor.value = state.notesById[section.id] || ''
}

function renderDocumentHero() {
  if (!state.inspection) {
    coverTitle.textContent = 'Study Forge'
    coverSubtitle.textContent = 'Load a paper to begin'
    documentTitle.textContent = 'Ready for a new study session'
    documentSubtitle.textContent = 'Inspect a source to create a chapter map, then listen, annotate, and generate your recap.'
    documentMeta.innerHTML = '<span class="chip">Waiting for source</span>'
    return
  }

  const active = getActiveSection()
  coverTitle.textContent = state.inspection.document.title
  coverSubtitle.textContent = active?.title || 'Study session ready'
  documentTitle.textContent = state.inspection.document.title
  documentSubtitle.textContent = active
    ? `Focus on ${active.title} while you listen, annotate, and ask Study Buddy for help.`
    : 'Choose a chapter from the library rail to begin reading.'
  documentMeta.innerHTML = [
    `<span class="chip">Input: ${state.inspection.inputKind}</span>`,
    `<span class="chip">Detected: ${state.inspection.document.sectionCount}</span>`,
    `<span class="chip">Mode: ${state.inspection.extraction.strategy}</span>`
  ].join('')
}

function updateSelectionSummary() {
  if (!state.inspection) {
    selectionSummary.textContent = 'No source yet'
    selectionDetails.textContent = 'Inspect a source to start a listening session.'
    runButton.disabled = true
    return
  }

  const selectedCount = getSelectedSectionIds().length
  const noteCount = Object.values(state.notesById).filter(Boolean).length
  selectionSummary.textContent = `${selectedCount} of ${state.inspection.sections.length} selected`
  selectionDetails.textContent = `${noteCount} chapter notes saved. Main character: ${protagonistName.value.trim() || 'You'}.`
  runButton.disabled = selectedCount === 0
}

function renderWorkspace() {
  renderDocumentHero()
  renderSectionList()
  renderReaderPane()
  updateSelectionSummary()
}

async function refreshProviderStatus() {
  const status = await window.studyForge.getProviderStatus()
  state.providerStatus = status

  providerBadge.textContent = status.elevenlabs.installed ? 'Voice provider ready' : 'Local voice fallback'
  openaiStatus.textContent = status.openai.configured ? 'OpenAI ready' : 'OpenAI locked'
  providerDetails.textContent = [
    status.openai.message,
    status.elevenlabs.message
  ].join(' ')
}

async function runStudyBuddyAction(action) {
  const section = getActiveSection()
  if (!state.inspection || !section) {
    setBuddyOutput('Choose a chapter first', 'Inspect a source and open a chapter before asking Study Buddy.', 'error')
    return
  }

  setBuddyOutput('Study Buddy is thinking...', 'Grounding the response in the current section and your notes.')

  const result = await window.studyForge.runStudyBuddy({
    action,
    documentTitle: state.inspection.document.title,
    sectionTitle: section.title,
    sectionText: section.text,
    listenerNotes: state.notesById[section.id] || '',
    question: buddyQuestion.value.trim()
  })

  if (!result.ok) {
    setBuddyOutput('Study Buddy unavailable', result.error, 'error')
    return
  }

  setBuddyOutput('Study Buddy', result.content)
}

function clearInspection(message = 'No source yet.') {
  state.inspection = null
  state.notesById = {}
  state.activeSectionId = null
  selectionSummary.textContent = message
  selectionDetails.textContent = message
  runButton.disabled = true
  renderWorkspace()
}

function invalidateInspection(message = 'Source changed. Inspect again to refresh chapters.') {
  clearInspection(message)
  resetResults()
  setBuddyOutput('Study Buddy', 'Inspect a source and open a chapter to start asking questions.')
}

sectionBox.addEventListener('change', (event) => {
  if (event.target instanceof HTMLInputElement && event.target.classList.contains('section-checkbox')) {
    updateSelectionSummary()
  }
})

sectionBox.addEventListener('click', async (event) => {
  const target = event.target
  if (!(target instanceof HTMLElement)) return

  const openButton = target.closest('[data-open-section]')
  if (openButton instanceof HTMLButtonElement) {
    state.activeSectionId = openButton.getAttribute('data-open-section')
    renderWorkspace()
    return
  }

  const readButton = target.closest('[data-read-section]')
  if (readButton instanceof HTMLButtonElement) {
    if (!state.inspection) {
      setStatus('Inspect a source before reading a chapter aloud.')
      return
    }

    const sectionId = readButton.getAttribute('data-read-section')
    const section = state.inspection.sections.find((entry) => entry.id === sectionId)
    if (!section) return

    state.activeSectionId = section.id
    renderWorkspace()

    await beginReading({
      title: section.title,
      hint: 'The source chapter is being read aloud now.',
      fallbackText: `${section.title}. ${section.preview}`,
      startNative: async () => await window.studyForge.speakSection({
        ...getBasePayload(),
        sectionId
      })
    })
  }
})

readerPane.addEventListener('click', async (event) => {
  const target = event.target
  if (!(target instanceof HTMLElement)) return

  const readButton = target.closest('[data-read-section]')
  if (!(readButton instanceof HTMLButtonElement)) return

  const sectionId = readButton.getAttribute('data-read-section')
  const section = state.inspection?.sections?.find((entry) => entry.id === sectionId)
  if (!section) return

  await beginReading({
    title: section.title,
    hint: 'The source chapter is being read aloud now.',
    fallbackText: `${section.title}. ${section.preview}`,
    startNative: async () => await window.studyForge.speakSection({
      ...getBasePayload(),
      sectionId
    })
  })
})

notesEditor.addEventListener('input', () => {
  const section = getActiveSection()
  if (!section) return
  state.notesById[section.id] = notesEditor.value
  renderSectionList()
  updateSelectionSummary()
  notesState.textContent = notesEditor.value.trim() ? 'Saved locally' : 'Ready for notes'
})

sourceInput.addEventListener('input', () => {
  if (state.inspection) invalidateInspection('Source changed. Inspect again to refresh chapters.')
})

sectionLimit.addEventListener('input', () => {
  if (state.inspection) invalidateInspection('Section limit changed. Inspect again to refresh chapters.')
})

inputKind.addEventListener('change', () => {
  syncSourcePlaceholder()
  if (sourceInput.value.trim() === DEFAULT_SOURCE && inputKind.value === 'audio') {
    sourceInput.value = ''
  }
  invalidateInspection('Input type changed. Inspect again to refresh chapters.')
})

protagonistName.addEventListener('input', () => {
  updateSelectionSummary()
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
  stopBrowserSpeech()
  const result = await window.studyForge.stopSpeaking()
  if (result.ok) {
    setReadingState('Ready to read aloud', 'Use Read aloud on a chapter or generated recap.')
    setStatus('Read-aloud stopped.')
  }
})

inspectButton.addEventListener('click', async () => {
  const payload = getBasePayload()
  if (!payload.source) {
    setStatus('Please enter a source URL or choose a local file first.')
    return
  }

  setStatus('Preparing your reading workspace...', [
    inputKind.value === 'audio' ? 'Transcribing and mapping audio sections' : 'Extracting text and mapping chapters'
  ])

  clearInspection('Inspecting source...')
  resetResults()
  setBuddyOutput('Study Buddy', 'Inspecting the source so I can ground future answers in the right chapter.')

  try {
    const result = await window.studyForge.inspectSource(payload)
    if (!result.ok) {
      clearInspection('Inspection failed.')
      setStatus('Inspection failed.', [result.error])
      setBuddyOutput('Study Buddy', result.error, 'error')
      return
    }

    state.inspection = result
    state.activeSectionId = result.sections[0]?.id || null
    renderWorkspace()
    setStatus('Inspection complete.', [
      `${result.document.sectionCount} chapters are ready`,
      'Open one from the library rail to start reading'
    ])
    resetResults()
    setBuddyOutput('Study Buddy', 'Choose a chapter, then ask for summaries, concepts, or memory aids.')
  } catch (error) {
    clearInspection('Inspection failed.')
    resetResults()
    setStatus('Unexpected error.', [error.message])
    setBuddyOutput('Study Buddy', error.message, 'error')
  }
})

runButton.addEventListener('click', async () => {
  if (!state.inspection) {
    setStatus('Inspect a source before generating study output.')
    return
  }

  const selectedSectionIds = getSelectedSectionIds()
  if (selectedSectionIds.length === 0) {
    setStatus('Select at least one chapter before generating study output.')
    return
  }

  const payload = {
    ...getBasePayload(),
    protagonistName: protagonistName.value.trim() || 'You',
    selectedSectionIds,
    sectionNotesById: getSectionNotesById()
  }

  setStatus('Building your Study Buddy packet...', [
    `${selectedSectionIds.length} chapters selected`,
    'Writing summaries and personalized recap'
  ])

  try {
    const result = await window.studyForge.runStudy(payload)
    if (!result.ok) {
      resetResults()
      setStatus('Generation failed.', [result.error])
      return
    }

    state.latestResult = result
    outputMeta.textContent = `${result.document.sectionCount} recap sections ready`
    resultsBox.innerHTML = renderResultMarkup(result)
    setStatus('Study packet ready.', [
      `${result.document.sectionCount} chapters turned into a recap`,
      'Open the DOCX or listen to the generated recap below'
    ])
  } catch (error) {
    resetResults()
    setStatus('Unexpected error.', [error.message])
  }
})

resultsBox.addEventListener('click', async (event) => {
  const target = event.target
  if (!(target instanceof HTMLElement)) return

  const openDocx = target.closest('[data-open-docx]')
  if (openDocx instanceof HTMLButtonElement) {
    const result = await window.studyForge.openDocx({ path: openDocx.getAttribute('data-open-docx') })
    setStatus(result.ok ? 'Opened DOCX.' : 'Could not open DOCX.', result.ok ? [] : [result.error])
    return
  }

  const revealDocx = target.closest('[data-reveal-docx]')
  if (revealDocx instanceof HTMLButtonElement) {
    const result = await window.studyForge.revealDocx({ path: revealDocx.getAttribute('data-reveal-docx') })
    setStatus(result.ok ? 'Revealed DOCX in Finder.' : 'Could not reveal DOCX.', result.ok ? [] : [result.error])
    return
  }

  const readGenerated = target.closest('[data-read-generated]')
  if (readGenerated instanceof HTMLButtonElement) {
    const sectionId = readGenerated.getAttribute('data-read-generated')
    const section = state.latestResult?.sections?.find((entry) => entry.id === sectionId)
    if (!section) {
      setStatus('Could not find the generated recap for that chapter.')
      return
    }

    await beginReading({
      title: section.title,
      hint: 'The generated sci-fi recap is being read aloud now.',
      fallbackText: `${section.title}. ${section.narrative}`,
      startNative: async () => await window.studyForge.speakText({
        text: `${section.title}. ${section.narrative}`
      })
    })
  }
})

buddySummaryButton.addEventListener('click', async () => await runStudyBuddyAction('summary'))
buddyConceptsButton.addEventListener('click', async () => await runStudyBuddyAction('concepts'))
buddyMemoryAidButton.addEventListener('click', async () => await runStudyBuddyAction('memory-aid'))
buddyQuestionButton.addEventListener('click', async () => await runStudyBuddyAction('question'))

syncSourcePlaceholder()
setReadingState('Ready to read aloud', 'Use Read aloud on a chapter or generated recap.')
renderWorkspace()
resetResults()
setBuddyOutput('Study Buddy', 'Inspect a source and open a chapter to start asking questions.')
await refreshProviderStatus()
