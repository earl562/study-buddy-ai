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

function normalizeTitleForMatch(title) {
  return normalizeHeading(title)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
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

function parseNumberedHeading(line) {
  const match = /^(?<number>\d+(?:\.\d+)*)\s+(?<title>.+)$/.exec(line.trim())
  if (!match?.groups) return null

  return {
    number: match.groups.number,
    title: normalizeHeading(match.groups.title)
  }
}

function parseTocEntry(line) {
  const match = /^(?<number>\d+(?:\.\d+)*)\s+(?<title>.+?)\s+(?:\.\s*){2,}(?<page>\d+)\s*$/.exec(line.trim())
  if (!match?.groups) return null

  return {
    number: match.groups.number,
    title: normalizeHeading(match.groups.title),
    page: Number(match.groups.page)
  }
}

function titlesMatch(left, right) {
  const a = normalizeTitleForMatch(left)
  const b = normalizeTitleForMatch(right)
  return a === b || a.startsWith(b) || b.startsWith(a)
}

function extractTocEntries(lines) {
  const contentsIndex = lines.findIndex((line) => /^contents$/i.test(line.trim()))
  if (contentsIndex === -1) {
    return {
      entries: [],
      endIndex: -1
    }
  }

  const entries = []
  let endIndex = contentsIndex

  for (let index = contentsIndex + 1; index < lines.length; index += 1) {
    const line = lines[index].trim()
    if (!line) continue
    if (/^\d+\s*$/.test(line)) {
      endIndex = index
      continue
    }

    const tocEntry = parseTocEntry(line)
    if (tocEntry) {
      entries.push(tocEntry)
      endIndex = index
      continue
    }

    if (entries.length > 0 && parseNumberedHeading(line)) {
      break
    }
  }

  return {
    entries,
    endIndex
  }
}

function buildSectionsFromContents(lines, { maxSections }) {
  const { entries: tocEntries, endIndex } = extractTocEntries(lines)
  const rootEntries = tocEntries.filter((entry) => !entry.number.includes('.'))

  if (rootEntries.length === 0) {
    return []
  }

  const matchedRoots = []
  let searchStart = endIndex

  for (const rootEntry of rootEntries) {
    const matchedIndex = lines.findIndex((line, index) => {
      if (index <= searchStart) return false
      const heading = parseNumberedHeading(line)
      return heading
        && heading.number === rootEntry.number
        && titlesMatch(rootEntry.title, heading.title)
    })

    if (matchedIndex === -1) {
      continue
    }

    matchedRoots.push({
      ...rootEntry,
      startIndex: matchedIndex
    })
    searchStart = matchedIndex
  }

  return matchedRoots
    .map((rootEntry, index) => {
      const nextRoot = matchedRoots[index + 1]
      const bodyLines = lines
        .slice(rootEntry.startIndex + 1, nextRoot ? nextRoot.startIndex : lines.length)
        .map((line) => line.trim())
        .filter(Boolean)
      const text = bodyLines.join(' ')

      return {
        id: `${rootEntry.number.replace(/\./g, '-')}-${slugifySectionTitle(rootEntry.title)}`,
        outlineNumber: rootEntry.number,
        title: rootEntry.title,
        text,
        wordCount: wordCount(text)
      }
    })
    .filter((section) => section.wordCount > 0)
    .slice(0, maxSections)
}

export function splitIntoSections(text, {
  maxSections = 20,
  minWordsPerSection = 80,
  targetWordsPerSection = 220
} = {}) {
  const lines = text.split('\n')
  const tocSections = buildSectionsFromContents(lines, { maxSections })
  if (tocSections.length > 0) {
    return tocSections
  }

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
