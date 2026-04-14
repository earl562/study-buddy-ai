import test from 'node:test'
import assert from 'node:assert/strict'

import { getProviderStatus } from '../src/services/provider-status.js'

test('getProviderStatus reports missing local providers clearly', async () => {
  const status = await getProviderStatus({
    runner: async () => {
      throw new Error('missing')
    }
  })

  assert.equal(status.openai.configured, false)
  assert.equal(status.elevenlabs.installed, false)
  assert.match(status.openai.message, /OPENAI_API_KEY/)
  assert.match(status.elevenlabs.message, /not installed/i)
})
