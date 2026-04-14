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

test('inspects the arxiv PDF and generates a DOCX for selected sections', async () => {
  test.setTimeout(180000)

  const electronApp = await launchApp()

  try {
    const page = await electronApp.firstWindow()

    await expect(page.getByRole('heading', { level: 1, name: 'Study Forge' })).toBeVisible()
    await expect(page.locator('#sourceInput')).toHaveValue(SOURCE_URL)
    await page.locator('#protagonistName').fill('Earl')

    await page.getByRole('button', { name: 'Inspect Source' }).click()

    await expect(page.locator('#statusBox')).toContainText('Inspection complete.', {
      timeout: 120000
    })
    await expect(page.locator('#selectionSummary')).toContainText('sections selected', {
      timeout: 120000
    })
    await expect(page.locator('#selectionDetails')).toContainText('Main character: Earl')

    const checkboxes = page.locator('.section-checkbox')
    await expect(checkboxes).toHaveCount(6, {
      timeout: 120000
    })

    for (let index = 2; index < 6; index += 1) {
      await checkboxes.nth(index).uncheck()
    }

    await page.locator('.section-note').nth(0).fill('Focus on memory and externalization.')
    await page.locator('.section-note').nth(1).fill('Tie the framing back to how I study with agents.')
    await page.getByRole('button', { name: 'Read aloud' }).first().click()
    await expect(page.locator('#statusBox')).toContainText('Reading aloud.')
    await expect(page.locator('#readingTitle')).toContainText('Opening')
    await page.getByRole('button', { name: 'Stop Reading' }).click()
    await expect(page.locator('#statusBox')).toContainText('Read-aloud stopped.')

    await expect(page.locator('#selectionSummary')).toContainText('2 of 6 sections selected.')

    await page.getByRole('button', { name: 'Generate Study Output' }).click()

    await expect(page.locator('#statusBox')).toContainText('Study packet ready.', {
      timeout: 120000
    })
    await expect(page.locator('#statusBox')).toContainText('2 sections turned into a recap')
    await expect(page.locator('#resultsBox')).toContainText('DOCX:', {
      timeout: 120000
    })
    await expect(page.locator('#resultsBox')).toContainText('Externalization in LLM Agents')
    await expect(page.locator('#resultsBox')).toContainText('Earl')
    await expect(page.locator('#resultsBox')).toContainText('Focus on memory and externalization.')
  } finally {
    await electronApp.close()
  }
})

test('inspects remote audio, reads a segment aloud, and generates a personalized study packet', async () => {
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
    await expect(page.locator('#selectionSummary')).toContainText('1 of 1 sections selected.')
    await expect(page.locator('.section-checkbox')).toHaveCount(1, {
      timeout: 120000
    })

    await page.locator('.section-note').first().fill('The speech should sound like a briefing I can revisit later.')
    await page.getByRole('button', { name: 'Read aloud' }).first().click()
    await expect(page.locator('#statusBox')).toContainText('Reading aloud.')
    await page.getByRole('button', { name: 'Stop Reading' }).click()
    await expect(page.locator('#statusBox')).toContainText('Read-aloud stopped.')

    await page.getByRole('button', { name: 'Generate Study Output' }).click()

    await expect(page.locator('#statusBox')).toContainText('Study packet ready.', {
      timeout: 120000
    })
    await expect(page.locator('#statusBox')).toContainText('1 sections turned into a recap')
    await expect(page.locator('#resultsBox')).toContainText('Commander Earl')
    await expect(page.locator('#resultsBox')).toContainText('The speech should sound like a briefing I can revisit later.')
    await expect(page.locator('#resultsBox')).toContainText('DOCX:')
  } finally {
    await electronApp.close()
  }
})
