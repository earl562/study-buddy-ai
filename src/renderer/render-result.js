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

function renderInspectableSection(section, checked, existingNote = '') {
  return `
    <article class="section-picker">
      <div class="section-controls">
        <input
          class="section-checkbox"
          type="checkbox"
          data-section-id="${escapeHtml(section.id)}"
          ${checked ? 'checked' : ''}
        />
      </div>
      <div class="section-copy">
        <div class="section-heading">
          <h3>${escapeHtml(section.title)}</h3>
          <div class="chip-row">
            <span class="chip">${escapeHtml(section.wordCount)} words</span>
            <button class="section-action" type="button" data-read-section="${escapeHtml(section.id)}">Read aloud</button>
          </div>
        </div>
        <p>${escapeHtml(section.preview)}</p>
        <label class="field-row note-field">
          <span>Reader notes</span>
          <textarea
            class="section-note"
            data-note-section-id="${escapeHtml(section.id)}"
            placeholder="What stood out while you listened?"
          >${escapeHtml(existingNote)}</textarea>
        </label>
      </div>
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

export function renderInspectionMarkup(inspection, selectedSectionIds = [], notesById = {}) {
  const selected = new Set(
    selectedSectionIds.length > 0
      ? selectedSectionIds
      : inspection.sections.map((section) => section.id)
  )

  const cards = inspection.sections
    .map((section) => renderInspectableSection(section, selected.has(section.id), notesById[section.id] || ''))
    .join('')

  return `
    <article class="result-card">
      <h3>${escapeHtml(inspection.document.title)}</h3>
      <p>Detected chapters are ready for listening, notes, and study generation.</p>
      <div class="chip-row">
        ${renderChip('Input', inspection.inputKind)}
        ${renderChip('Extraction', inspection.extraction.strategy)}
        ${renderChip('Detected', inspection.document.sectionCount)}
      </div>
    </article>
    ${cards}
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
        ${renderChip('DOCX', docx)}
      </div>
      <div class="action-row">
        <button class="section-action" type="button" data-open-docx="${escapeHtml(docx)}">Open DOCX</button>
        <button class="section-action" type="button" data-reveal-docx="${escapeHtml(docx)}">Reveal in Finder</button>
      </div>
    </article>
    ${sections}
  `
}
