export function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function renderChip(label, value) {
  return `<span class="chip">${escapeHtml(label)}: ${escapeHtml(value)}</span>`
}

export function renderSectionListMarkup(inspection, {
  activeSectionId,
  selectedSectionIds = [],
  notesById = {}
} = {}) {
  const selected = new Set(
    selectedSectionIds.length > 0
      ? selectedSectionIds
      : inspection.sections.map((section) => section.id)
  )

  return inspection.sections.map((section) => {
    const isActive = section.id === activeSectionId
    const note = notesById[section.id] || ''

    return `
      <article class="chapter-card ${isActive ? 'active' : ''}" data-section-card="${escapeHtml(section.id)}">
        <div class="chapter-topline">
          <label class="checkbox-row">
            <input
              class="section-checkbox"
              type="checkbox"
              data-section-id="${escapeHtml(section.id)}"
              ${selected.has(section.id) ? 'checked' : ''}
            />
            <span>${escapeHtml(section.title)}</span>
          </label>
          <span class="chip">${escapeHtml(section.wordCount)} words</span>
        </div>
        <p>${escapeHtml(section.preview)}</p>
        <div class="chapter-actions">
          <button class="section-action" type="button" data-open-section="${escapeHtml(section.id)}">Open</button>
          <button class="section-action" type="button" data-read-section="${escapeHtml(section.id)}">Read aloud</button>
        </div>
        ${note ? `<div class="micro-note">Notes saved: ${escapeHtml(note.slice(0, 72))}</div>` : ''}
      </article>
    `
  }).join('')
}

export function renderReaderPaneMarkup({
  documentTitle,
  extraction,
  section,
  note = ''
}) {
  if (!section) {
    return '<p class="empty-note">Choose a chapter from the left rail to start reading.</p>'
  }

  return `
    <article class="reader-card">
      <div class="eyebrow">Reader</div>
      <h3>${escapeHtml(section.title)}</h3>
      <div class="chip-row">
        ${renderChip('Document', documentTitle)}
        ${renderChip('Mode', extraction.strategy)}
        ${renderChip('Words', section.wordCount)}
      </div>
      <div class="reader-actions">
        <button class="section-action" type="button" data-read-section="${escapeHtml(section.id)}">Read aloud</button>
      </div>
      <div class="reader-copy">${escapeHtml(section.text).replaceAll('\n', '<br />')}</div>
      ${note ? `<div class="note-callout"><strong>Your note:</strong> ${escapeHtml(note)}</div>` : ''}
    </article>
  `
}

function renderGeneratedSection(section, modeUsed) {
  return `
    <article class="result-card">
      <h3>${escapeHtml(section.title)}</h3>
      ${section.listenerNotes ? `<p><strong>Reader notes:</strong> ${escapeHtml(section.listenerNotes)}</p>` : ''}
      <p><strong>Summary:</strong> ${escapeHtml(section.summary)}</p>
      <p><strong>Sci-fi narration:</strong> ${escapeHtml(section.narrative)}</p>
      <div class="chip-row">
        ${renderChip('Words', section.wordCount)}
        ${renderChip('Writer', modeUsed)}
      </div>
      <div class="action-row">
        <button class="section-action" type="button" data-read-generated="${escapeHtml(section.id)}">Read recap aloud</button>
      </div>
    </article>
  `
}

export function renderResultMarkup(result) {
  const docx = result.outputs?.docxPath || 'not created'
  const sections = (result.sections || [])
    .map((section) => renderGeneratedSection(section, result.modeUsed))
    .join('')

  return `
    <article class="result-card">
      <h3>${escapeHtml(result.document?.title || 'Study Forge Output')}</h3>
      <p>${escapeHtml(result.document?.sectionCount || 0)} selected sections were exported.</p>
      <div class="chip-row">
        ${renderChip('Selected', result.document?.sectionCount || 0)}
        ${renderChip('Detected', result.document?.detectedSectionCount || 0)}
        ${renderChip('Extraction', result.extraction?.strategy || 'unknown')}
      </div>
      <div class="action-row">
        <button class="section-action" type="button" data-open-docx="${escapeHtml(docx)}">Open DOCX</button>
        <button class="section-action" type="button" data-reveal-docx="${escapeHtml(docx)}">Reveal in Finder</button>
      </div>
    </article>
    ${sections}
  `
}
