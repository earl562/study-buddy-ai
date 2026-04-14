import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import os from 'node:os'

import { inferAudioExtension, prepareAudioSource } from '../src/services/audio-source.js'

test('inferAudioExtension falls back to content type when the URL path has no extension', () => {
  assert.equal(
    inferAudioExtension('https://example.com/audio-stream', 'audio/wav'),
    '.wav'
  )
})

test('prepareAudioSource keeps local files untouched', async () => {
  const prepared = await prepareAudioSource('/tmp/chapter-one.wav')

  assert.deepEqual(prepared, {
    localPath: '/tmp/chapter-one.wav',
    sourceKind: 'local-file'
  })
})

test('prepareAudioSource downloads remote audio into a temp file', async () => {
  const payload = new TextEncoder().encode('audio-bytes')
  const prepared = await prepareAudioSource('https://example.com/clip', {
    tempRoot: os.tmpdir(),
    fetchImpl: async () => ({
      ok: true,
      headers: {
        get: () => 'audio/mpeg'
      },
      arrayBuffer: async () => payload.buffer
    })
  })

  const written = await readFile(prepared.localPath, 'utf8')

  assert.equal(prepared.sourceKind, 'remote-url')
  assert.equal(prepared.localPath.endsWith('.mp3'), true)
  assert.equal(written, 'audio-bytes')
})
