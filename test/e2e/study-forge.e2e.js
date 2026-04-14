import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { expect, test } from '@playwright/test'
import { _electron as electron } from 'playwright'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const PACKAGE_ROOT = path.resolve(__dirname, '../..')
const SOURCE_URL = 'https://arxiv.org/pdf/2604.08224'

test('inspects the arxiv PDF and generates a DOCX for selected sections', async () => {
  test.setTimeout(180000)

  const electronApp = await electron.launch({
    cwd: PACKAGE_ROOT,
    args: ['.']
  })

  try {
    const page = await electronApp.firstWindow()

    await expect(page.getByRole('heading', { level: 1, name: 'Study Forge' })).toBeVisible()
    await expect(page.locator('#sourceInput')).toHaveValue(SOURCE_URL)

    await page.getByRole('button', { name: 'Inspect Source' }).click()

    await expect(page.locator('#statusBox')).toContainText('Inspection complete.', {
      timeout: 120000
    })
    await expect(page.locator('#selectionSummary')).toContainText('sections selected', {
      timeout: 120000
    })

    const checkboxes = page.locator('.section-checkbox')
    await expect(checkboxes).toHaveCount(6, {
      timeout: 120000
    })

    for (let index = 2; index < 6; index += 1) {
      await checkboxes.nth(index).uncheck()
    }

    await expect(page.locator('#selectionSummary')).toContainText('2 of 6 sections selected.')

    await page.getByRole('button', { name: 'Generate Study Output' }).click()

    await expect(page.locator('#statusBox')).toContainText('Completed.', {
      timeout: 120000
    })
    await expect(page.locator('#statusBox')).toContainText('Selected sections: 2')
    await expect(page.locator('#resultsBox')).toContainText('DOCX:', {
      timeout: 120000
    })
    await expect(page.locator('#resultsBox')).toContainText('Externalization in LLM Agents')
  } finally {
    await electronApp.close()
  }
})
