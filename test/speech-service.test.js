import test from 'node:test'
import assert from 'node:assert/strict'

import { createSpeechService } from '../src/services/speech-service.js'

test('speech service prefers say on macOS and starts playback', async () => {
  let spawned = null
  const service = createSpeechService({
    platform: 'darwin',
    readFileImpl: async () => {
      throw new Error('missing auth')
    },
    spawnImpl: (command, args) => {
      spawned = { command, args }
      return {
        once: (event, handler) => {
          if (event === 'exit') handler()
        },
        kill: () => {}
      }
    }
  })

  const result = await service.speakText('Mission log')

  assert.equal(result.ok, true)
  assert.equal(spawned.command, 'say')
  assert.equal(spawned.args[0], 'Mission log')
  assert.equal(result.provider, 'local')
})

test('speech service can stop an active playback process', async () => {
  let killed = false
  const service = createSpeechService({
    platform: 'darwin',
    readFileImpl: async () => {
      throw new Error('missing auth')
    },
    spawnImpl: () => ({
      once: () => {},
      kill: () => {
        killed = true
      }
    })
  })

  await service.speakText('Read this aloud')
  const result = service.stopSpeaking()

  assert.equal(result.ok, true)
  assert.equal(killed, true)
})

test('speech service rejects an invalid command override before playback starts', async () => {
  const service = createSpeechService({
    commandOverride: '/definitely/not/a/real/binary',
    readFileImpl: async () => {
      throw new Error('missing auth')
    }
  })

  await assert.rejects(
    () => service.speakText('Read this aloud'),
    /ENOENT|no such file|not found/i
  )
})

test('speech service prefers spd-say before espeak on non-darwin platforms', async () => {
  const lookups = []
  let spawned = null
  const service = createSpeechService({
    platform: 'linux',
    readFileImpl: async () => {
      throw new Error('missing auth')
    },
    lookupRunner: async (_command, args) => {
      lookups.push(args.at(-1))
    },
    spawnImpl: (command, args) => {
      spawned = { command, args }
      return {
        once: () => {},
        kill: () => {}
      }
    }
  })

  await service.speakText('Mission log')

  assert.deepEqual(lookups, ['command -v spd-say'])
  assert.equal(spawned.command, 'spd-say')
})

test('speech service clips oversized text before spawning', async () => {
  let spawned = null
  const service = createSpeechService({
    platform: 'darwin',
    readFileImpl: async () => {
      throw new Error('missing auth')
    },
    spawnImpl: (command, args) => {
      spawned = { command, args }
      return {
        once: () => {},
        kill: () => {}
      }
    }
  })

  await service.speakText('a'.repeat(6000))

  assert.equal(spawned.command, 'say')
  assert.equal(spawned.args[0].length, 5000)
})

test('speech service uses ElevenLabs when a CLI-auth key is available', async () => {
  let spawned = null
  const service = createSpeechService({
    platform: 'darwin',
    readFileImpl: async () => 'test-elevenlabs-key',
    fetchImpl: async () => ({
      ok: true,
      arrayBuffer: async () => new TextEncoder().encode('audio-bytes').buffer
    }),
    lookupRunner: async () => {},
    spawnImpl: (command, args) => {
      spawned = { command, args }
      return {
        once: () => {},
        kill: () => {}
      }
    }
  })

  const result = await service.speakText('Mission log')

  assert.equal(result.ok, true)
  assert.equal(result.provider, 'elevenlabs')
  assert.equal(spawned.command, 'afplay')
  assert.equal(spawned.args[0].endsWith('.mp3'), true)
})

test('speech service falls back to local speech when ElevenLabs request fails', async () => {
  const spawned = []
  const service = createSpeechService({
    platform: 'darwin',
    readFileImpl: async () => 'test-elevenlabs-key',
    fetchImpl: async () => ({
      ok: false,
      status: 401,
      text: async () => 'unauthorized'
    }),
    spawnImpl: (command, args) => {
      spawned.push({ command, args })
      return {
        once: () => {},
        kill: () => {}
      }
    }
  })

  const result = await service.speakText('Mission log')

  assert.equal(result.ok, true)
  assert.equal(result.provider, 'local')
  assert.match(result.fallbackReason, /ElevenLabs request failed: 401/)
  assert.equal(spawned.at(-1).command, 'say')
})

test('speech service falls back to espeak when spd-say is unavailable', async () => {
  const lookups = []
  let spawned = null
  const service = createSpeechService({
    platform: 'linux',
    readFileImpl: async () => {
      throw new Error('missing auth')
    },
    lookupRunner: async (_command, args) => {
      const lookup = args.at(-1)
      lookups.push(lookup)

      if (lookup.includes('spd-say')) {
        throw new Error('missing')
      }
    },
    spawnImpl: (command, args) => {
      spawned = { command, args }
      return {
        once: () => {},
        kill: () => {}
      }
    }
  })

  await service.speakText('Fallback command')

  assert.deepEqual(lookups, ['command -v spd-say', 'command -v espeak'])
  assert.equal(spawned.command, 'espeak')
  assert.equal(spawned.args[0], 'Fallback command')
})

test('speech service rejects blank or whitespace-only text', async () => {
  const service = createSpeechService({
    platform: 'darwin'
  })

  await assert.rejects(
    () => service.speakText('   \n\t '),
    /Nothing to read aloud/
  )
})
