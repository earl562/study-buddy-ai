import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import { _electron as electron } from 'playwright'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PACKAGE_ROOT = path.resolve(__dirname, '../..')
const SOURCE_URL = 'https://arxiv.org/pdf/2604.08224'
const AUDIO_SOURCE_URL = 'https://raw.githubusercontent.com/openai/whisper/main/tests/jfk.flac'

async function launchApp() {
  return await electron.launch({
    cwd: PACKAGE_ROOT,
    args: ['.'],
    env: {
      ...process.env,
      STUDY_FORGE_SPEAK_COMMAND: '/bin/echo',
      STUDY_FORGE_WHISPER_MODEL: process.env.STUDY_FORGE_WHISPER_MODEL || 'tiny.en'
    }
  })
}

test('renders the premium PDF reading workspace and generates a recap', async () => {
  test.setTimeout(180000)
  const electronApp = await launchApp()

  try {
    const page = await electronApp.firstWindow()

    await expect(page.getByRole('heading', { level: 1, name: 'Study Buddy' })).toBeVisible()
    await expect(page.locator('#sourceInput')).toHaveValue(SOURCE_URL)
    await page.locator('#protagonistName').fill('Earl')

    await page.getByRole('button', { name: 'Inspect Source' }).click()

    await expect(page.locator('#statusBox')).toContainText('Inspection complete.', {
      timeout: 120000
    })
    await expect(page.locator('#selectionSummary')).toContainText('9 of 9 selected')
    await expect(page.locator('#selectionDetails')).toContainText('Main character: Earl.')
    await expect(page.locator('#openaiStatus')).toContainText('OpenAI locked')
    await page.getByRole('button', { name: 'Summarize' }).click()
    await expect(page.locator('#buddyOutput')).toContainText('Study Buddy unavailable')
    await expect(page.locator('#buddyOutput')).toContainText('OPENAI_API_KEY')

    const checkboxes = page.locator('.section-checkbox')
    await expect(checkboxes).toHaveCount(9, { timeout: 120000 })

    await page.getByRole('button', { name: 'Open' }).nth(0).click()
    await expect(page.locator('#readerPane')).toContainText('Introduction')

    for (let index = 2; index < 9; index += 1) {
      await checkboxes.nth(index).uncheck()
    }

    await page.locator('#notesEditor').fill('Tie the framing back to how I study with agents.')
    await expect(page.locator('#selectionSummary')).toContainText('2 of 9 selected')

    await page.locator('#readerPane').getByRole('button', { name: 'Read aloud' }).click()
    await expect(page.locator('#statusBox')).toContainText('Starting read-aloud...')
    await expect(page.locator('#statusBox')).toContainText('Introduction')
    await expect(page.locator('#readingTitle')).toContainText('Introduction')
    await page.getByRole('button', { name: 'Stop Reading' }).click()
    await expect(page.locator('#statusBox')).toContainText('Read-aloud stopped.')

    await page.getByRole('button', { name: 'Generate Study Output' }).click()

    await expect(page.locator('#statusBox')).toContainText('Study packet ready.', {
      timeout: 120000
    })
    await expect(page.locator('#resultsBox')).toContainText('Open DOCX')
    await expect(page.locator('#resultsBox')).toContainText('Externalization in LLM Agents')
    await expect(page.locator('#resultsBox')).toContainText('Earl')
    await expect(page.locator('#resultsBox')).toContainText('Tie the framing back to how I study with agents.')
  } finally {
    await electronApp.close()
  }
})

test('renders the audio workspace and generates a personalized study packet', async () => {
  test.setTimeout(180000)
  const electronApp = await launchApp()

  try {
    const page = await electronApp.firstWindow()

    await page.locator('#inputKind').selectOption('audio')
    await page.locator('#sourceInput').fill(AUDIO_SOURCE_URL)
    await page.locator('#protagonistName').fill('Commander Earl')

    await page.getByRole('button', { name: 'Inspect Source' }).click()

    await expect(page.locator('#statusBox')).toContainText('Inspection complete.', {
      timeout: 120000
    })
    await expect(page.locator('#selectionSummary')).toContainText('1 of 1 selected')
    await expect(page.locator('.section-checkbox')).toHaveCount(1, {
      timeout: 120000
    })

    await page.getByRole('button', { name: 'Open' }).first().click()
    await page.locator('#notesEditor').fill('The speech should sound like a briefing I can revisit later.')
    await page.getByRole('button', { name: 'Read aloud' }).first().click()
    await expect(page.locator('#statusBox')).toContainText('Starting read-aloud...')
    await page.getByRole('button', { name: 'Stop Reading' }).click()
    await expect(page.locator('#statusBox')).toContainText('Read-aloud stopped.')

    await page.getByRole('button', { name: 'Generate Study Output' }).click()

    await expect(page.locator('#statusBox')).toContainText('Study packet ready.', {
      timeout: 120000
    })
    await expect(page.locator('#resultsBox')).toContainText('Commander Earl')
    await expect(page.locator('#resultsBox')).toContainText('The speech should sound like a briefing I can revisit later.')
    await expect(page.locator('#resultsBox')).toContainText('Open DOCX')
  } finally {
    await electronApp.close()
  }
})
