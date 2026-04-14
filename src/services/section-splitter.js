function normalizeHeading(raw) {
  return raw
    .replace(/^\d+(\.\d+)*\s+/, '')
    .replace(/\s+\.{2,}\s*\d+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function isTocLikeLine(line) {
  return (
    /^contents$/i.test(line)
    || /\s\.{2,}\s*\d+\s*$/.test(line)
    || /^\d+(\.\d+)*\s+[A-Z].+\.{2,}\s*\d+\s*$/.test(line)
  )
}

function isMetadataNoise(line) {
  return (
    /^arxiv:/i.test(line)
    || /^date:\s/i.test(line)
    || /^\d+\s*$/.test(line)
  )
}

function wordCount(text) {
  return text.split(/\s+/).filter(Boolean).length
}

function slugifySectionTitle(title) {
  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  return slug || 'section'
}

function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function buildFallbackSections(text, {
  maxSections,
  minWordsPerSection,
  targetWordsPerSection
}) {
  const sentences = splitSentences(text)
  const chunks = []
  let bucket = []
  let bucketWords = 0

  for (const sentence of sentences) {
    bucket.push(sentence)
    bucketWords += wordCount(sentence)

    if (bucketWords >= targetWordsPerSection) {
      chunks.push(bucket.join(' '))
      bucket = []
      bucketWords = 0
    }
  }

  if (bucket.length > 0) {
    chunks.push(bucket.join(' '))
  }

  return chunks
    .map((chunk, index) => ({
      title: `Segment ${index + 1}`,
      text: chunk,
      wordCount: wordCount(chunk)
    }))
    .filter((section) => section.wordCount >= minWordsPerSection)
    .slice(0, maxSections)
}

export function splitIntoSections(text, {
  maxSections = 8,
  minWordsPerSection = 80,
  targetWordsPerSection = 220
} = {}) {
  const lines = text.split('\n')
  const sections = []
  let current = null
  let sawExplicitHeading = false

  const headingPattern = /^(abstract|introduction|conclusion|references|chapter\s+\d+|appendix|acknowledgements|related work|background|methods?|results?|discussion|future work|\d+(\.\d+)*\s+[A-Z].{2,})$/i

  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    if (isTocLikeLine(line) || isMetadataNoise(line)) continue

    if (headingPattern.test(line)) {
      sawExplicitHeading = true
      if (current && current.lines.length > 0) {
        sections.push(current)
      }

      current = {
        title: normalizeHeading(line) || 'Section',
        lines: []
      }
      continue
    }

    if (!current) {
      current = {
        title: 'Opening',
        lines: []
      }
    }

    current.lines.push(line)
  }

  if (current && current.lines.length > 0) {
    sections.push(current)
  }

  const headingSections = sections
    .map((section, index) => ({
      title: section.title || `Section ${index + 1}`,
      text: section.lines.join(' '),
      wordCount: wordCount(section.lines.join(' '))
    }))
    .filter((section) => section.wordCount >= minWordsPerSection)

  let finalized = sawExplicitHeading && headingSections.length > 0
    ? headingSections.slice(0, maxSections)
    : buildFallbackSections(text, {
        maxSections,
        minWordsPerSection,
        targetWordsPerSection
      })

  if (finalized.length === 0) {
    const collapsedText = text.replace(/\s+/g, ' ').trim()
    if (collapsedText) {
      finalized = [
        {
          title: sawExplicitHeading ? 'Section 1' : 'Segment 1',
          text: collapsedText,
          wordCount: wordCount(collapsedText)
        }
      ]
    }
  }

  return finalized.map((section, index) => ({
    ...section,
    id: `${slugifySectionTitle(section.title)}-${index + 1}`
  }))
}
