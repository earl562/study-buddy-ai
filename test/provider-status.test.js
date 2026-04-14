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

test('getProviderStatus reports installed but unauthenticated elevenlabs distinctly', async () => {
  const originalOpenAIKey = process.env.OPENAI_API_KEY
  process.env.OPENAI_API_KEY = 'test-key'

  const calls = []

  const status = await getProviderStatus({
    runner: async (command, args, options) => {
      calls.push({ command, args, options })
      if (calls.length === 1) {
        return { stdout: '/usr/local/bin/elevenlabs' }
      }

      throw new Error('not authenticated')
    }
  })

  if (originalOpenAIKey === undefined) {
    delete process.env.OPENAI_API_KEY
  } else {
    process.env.OPENAI_API_KEY = originalOpenAIKey
  }

  assert.equal(status.openai.configured, true)
  assert.equal(status.elevenlabs.installed, true)
  assert.equal(status.elevenlabs.authenticated, false)
  assert.match(status.elevenlabs.message, /not authenticated/i)
  assert.deepEqual(
    calls.map((call) => [call.command, call.args]),
    [
      ['sh', ['-lc', 'command -v elevenlabs']],
      ['sh', ['-lc', 'elevenlabs auth whoami --no-ui']]
    ]
  )
  assert.equal(calls[1].options.maxBuffer, 4 * 1024 * 1024)
})

test('getProviderStatus reports authenticated elevenlabs and preserves whoami output', async () => {
  const responses = [
    { stdout: '/usr/local/bin/elevenlabs' },
    { stdout: '  Logged in as study-buddy@example.com  \n' }
  ]

  const status = await getProviderStatus({
    runner: async () => responses.shift()
  })

  assert.equal(status.elevenlabs.installed, true)
  assert.equal(status.elevenlabs.authenticated, true)
  assert.equal(status.elevenlabs.message, 'Logged in as study-buddy@example.com')
})
