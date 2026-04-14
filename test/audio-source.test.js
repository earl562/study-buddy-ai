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

test('inferAudioExtension prefers the remote file extension and normalizes its casing', () => {
  assert.equal(
    inferAudioExtension('https://example.com/audio/BRIEFING.FLAC', 'audio/mpeg'),
    '.flac'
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
  const requestedHeaders = []
  const prepared = await prepareAudioSource('https://example.com/clip', {
    tempRoot: os.tmpdir(),
    fetchImpl: async () => ({
      ok: true,
      headers: {
        get: (name) => {
          requestedHeaders.push(name)
          return 'audio/mpeg; charset=utf-8'
        }
      },
      arrayBuffer: async () => payload.buffer
    })
  })

  const written = await readFile(prepared.localPath, 'utf8')

  assert.equal(prepared.sourceKind, 'remote-url')
  assert.equal(prepared.localPath.endsWith('.mp3'), true)
  assert.equal(written, 'audio-bytes')
  assert.deepEqual(requestedHeaders, ['content-type'])
})

test('prepareAudioSource surfaces remote fetch failures with status details', async () => {
  await assert.rejects(
    () => prepareAudioSource('https://example.com/clip', {
      fetchImpl: async () => ({
        ok: false,
        status: 403,
        statusText: 'Forbidden'
      })
    }),
    /Failed to fetch audio: 403 Forbidden/
  )
})
