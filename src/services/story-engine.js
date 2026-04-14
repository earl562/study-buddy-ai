const STOP_WORDS = new Set([
  'about', 'after', 'again', 'along', 'also', 'among', 'around', 'because', 'before', 'being',
  'between', 'beyond', 'could', 'doing', 'done', 'each', 'every', 'first', 'found', 'from',
  'have', 'into', 'just', 'many', 'more', 'most', 'only', 'other', 'over', 'should', 'some',
  'such', 'than', 'that', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'under', 'using', 'very', 'were', 'what', 'when', 'where', 'which', 'while',
  'will', 'with', 'would', 'your', 'abstract', 'introduction', 'conclusion', 'results',
  'discussion', 'methods', 'method'
])

export function trimWords(text, count = 120) {
  const words = text.split(/\s+/).filter(Boolean)
  return words.slice(0, count).join(' ')
}

function splitSentences(text) {
  return text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function normalizeWord(word) {
  return word.toLowerCase().replace(/[^a-z0-9]+/g, '')
}

function getKeywordScores(title, text) {
  const scores = new Map()

  for (const word of `${title} ${text}`.split(/\s+/)) {
    const normalized = normalizeWord(word)
    if (normalized.length < 4 || STOP_WORDS.has(normalized)) continue

    const bonus = title.toLowerCase().includes(normalized) ? 3 : 1
    scores.set(normalized, (scores.get(normalized) || 0) + bonus)
  }

  return scores
}

function rankSentence(sentence, index, keywordScores) {
  const words = new Set(
    sentence
      .split(/\s+/)
      .map((word) => normalizeWord(word))
      .filter(Boolean)
  )

  let score = index === 0 ? 3 : 0
  const sentenceLength = sentence.split(/\s+/).filter(Boolean).length

  if (sentenceLength >= 10 && sentenceLength <= 40) {
    score += 2
  }

  for (const word of words) {
    score += keywordScores.get(word) || 0
  }

  return score
}

function pickTopKeywords(title, text, count = 3) {
  return [...getKeywordScores(title, text).entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, count)
    .map(([word]) => word)
}

function lowercaseFirst(value) {
  if (!value) return value
  return value[0].toLowerCase() + value.slice(1)
}

export function summarizeSection(section, {
  maxSentences = 2,
  maxWords = 65
} = {}) {
  const sentences = splitSentences(section.text)
  if (sentences.length === 0) {
    return trimWords(section.text, maxWords)
  }

  if (sentences.length <= maxSentences + 1) {
    return trimWords(sentences.slice(0, maxSentences).join(' '), maxWords)
  }

  const keywordScores = getKeywordScores(section.title, section.text)
  const rankedSentences = sentences
    .map((sentence, index) => ({
      sentence,
      index,
      score: rankSentence(sentence, index, keywordScores)
    }))
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .slice(0, maxSentences)
    .sort((a, b) => a.index - b.index)
    .map((entry) => entry.sentence)

  return trimWords(rankedSentences.join(' '), maxWords)
}

export function createSciFiNarrative(section, {
  summary = summarizeSection(section),
  protagonistName = 'You',
  listenerNotes = ''
} = {}) {
  const motifs = pickTopKeywords(section.title, section.text, 3)
  const motifText = motifs.length > 0 ? motifs.join(', ') : "the section's core ideas"
  const briefing = trimWords(lowercaseFirst(summary), 34)
  const sanitizedName = protagonistName?.trim() || 'You'
  const notesFragment = listenerNotes?.trim()
    ? ` Your field notes emphasize ${trimWords(lowercaseFirst(listenerNotes), 22)}.`
    : ''

  return [
    `In the archive lanes of a research cruiser, "${section.title}" becomes a mission briefing for ${sanitizedName}.`,
    `${sanitizedName} tracks ${motifText} while the shipboard log records ${briefing}.${notesFragment}`,
    `What began as study notes turns into a sci-fi chronicle where ${sanitizedName} learns systems, tradeoffs, and survival at the edge of machine intelligence.`
  ].join(' ')
}

export async function generateSectionOutputs(section, {
  protagonistName = 'You',
  listenerNotes = ''
} = {}) {
  const summary = summarizeSection(section)

  return {
    summary,
    narrative: createSciFiNarrative(section, {
      summary,
      protagonistName,
      listenerNotes
    }),
    modeUsed: 'local-template'
  }
}
