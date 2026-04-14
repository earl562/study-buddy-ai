import OpenAI from 'openai'

function requireOpenAI() {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is missing. Study Buddy actions require OpenAI auth.')
  }

  return new OpenAI({ apiKey })
}

function buildSectionContext({ documentTitle, sectionTitle, sectionText, listenerNotes = '' }) {
  return [
    `Document: ${documentTitle}`,
    `Section: ${sectionTitle}`,
    '',
    'Section text:',
    sectionText,
    '',
    listenerNotes ? `Reader notes:\n${listenerNotes}\n` : '',
    'Stay grounded in this material and do not invent missing facts.'
  ].join('\n')
}

async function runStudyBuddyPrompt({ systemPrompt, userPrompt }) {
  const client = requireOpenAI()
  const response = await client.responses.create({
    model: 'gpt-5.2',
    input: [
      {
        role: 'system',
        content: systemPrompt
      },
      {
        role: 'user',
        content: userPrompt
      }
    ]
  })

  return response.output_text?.trim() || 'No response returned.'
}

export async function summarizeWithOpenAI(payload) {
  const context = buildSectionContext(payload)

  return await runStudyBuddyPrompt({
    systemPrompt: 'You are Study Buddy, a precise and warm research companion. Produce concise, high-value study help grounded in the provided section only.',
    userPrompt: `${context}\n\nCreate a concise study summary in 4-6 sentences. Focus on what the reader should remember.`
  })
}

export async function extractConceptsWithOpenAI(payload) {
  const context = buildSectionContext(payload)

  return await runStudyBuddyPrompt({
    systemPrompt: 'You are Study Buddy, a precise and warm research companion. Return grounded study concepts only.',
    userPrompt: `${context}\n\nList the key concepts from this section as short bullets with one sentence each.`
  })
}

export async function answerQuestionWithOpenAI(payload) {
  const context = buildSectionContext(payload)

  return await runStudyBuddyPrompt({
    systemPrompt: 'You are Study Buddy. Answer the user question using only the provided section and notes. If the material is insufficient, say so clearly.',
    userPrompt: `${context}\n\nQuestion: ${payload.question}`
  })
}

export async function createMemoryAidWithOpenAI(payload) {
  const context = buildSectionContext(payload)

  return await runStudyBuddyPrompt({
    systemPrompt: 'You are Study Buddy. Turn research into memorable study aids without introducing unsupported claims.',
    userPrompt: `${context}\n\nCreate a memorable study aid that includes:\n1. a one-line hook\n2. three takeaways\n3. a quick self-quiz question`
  })
}
