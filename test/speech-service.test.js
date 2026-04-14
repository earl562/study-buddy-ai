import test from 'node:test'
import assert from 'node:assert/strict'

import { createSpeechService } from '../src/services/speech-service.js'

test('speech service prefers say on macOS and starts playback', async () => {
  let spawned = null
  const service = createSpeechService({
    platform: 'darwin',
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
})

test('speech service can stop an active playback process', async () => {
  let killed = false
  const service = createSpeechService({
    platform: 'darwin',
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
    commandOverride: '/definitely/not/a/real/binary'
  })

  await assert.rejects(
    () => service.speakText('Read this aloud'),
    /ENOENT|no such file|not found/i
  )
})
