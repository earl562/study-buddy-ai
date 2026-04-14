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

function renderInspectableSection(section, checked) {
  return `
    <label class="section-picker">
      <input
        class="section-checkbox"
        type="checkbox"
        data-section-id="${escapeHtml(section.id)}"
        ${checked ? 'checked' : ''}
      />
      <div class="section-copy">
        <div class="section-heading">
          <h3>${escapeHtml(section.title)}</h3>
          <span class="chip">${escapeHtml(section.wordCount)} words</span>
        </div>
        <p>${escapeHtml(section.preview)}</p>
      </div>
    </label>
  `
}

function renderGeneratedSection(section, modeUsed) {
  return `
    <article class="result-card">
      <h3>${escapeHtml(section.title)}</h3>
      <p><strong>Summary:</strong> ${escapeHtml(section.summary)}</p>
      <p><strong>Sci-fi narration:</strong> ${escapeHtml(section.narrative)}</p>
      <div class="chip-row">
        ${renderChip('Words', section.wordCount)}
        ${renderChip('Writer', modeUsed)}
      </div>
    </article>
  `
}

export function renderInspectionMarkup(inspection, selectedSectionIds = []) {
  const selected = new Set(
    selectedSectionIds.length > 0
      ? selectedSectionIds
      : inspection.sections.map((section) => section.id)
  )

  const cards = inspection.sections
    .map((section) => renderInspectableSection(section, selected.has(section.id)))
    .join('')

  return `
    <article class="result-card">
      <h3>${escapeHtml(inspection.document.title)}</h3>
      <p>Detected chapters are ready for selection before study generation.</p>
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
    </article>
    ${sections}
  `
}
