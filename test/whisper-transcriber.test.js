import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { transcribeAudioWithWhisper } from '../src/services/whisper-transcriber.js'

test('transcribeAudioWithWhisper shells out to the local whisper CLI and reads the transcript file', async () => {
  let capturedCommand = null
  let capturedArgs = null

  const result = await transcribeAudioWithWhisper('/tmp/mission-log.mp3', {
    tempRoot: os.tmpdir(),
    runner: async (command, args) => {
      capturedCommand = command
      capturedArgs = args

      const outputDir = args[args.indexOf('--output_dir') + 1]
      await mkdir(outputDir, { recursive: true })
      await writeFile(path.join(outputDir, 'mission-log.txt'), 'transcribed mission log')
    }
  })

  assert.equal(capturedCommand, 'whisper')
  assert.equal(capturedArgs.includes('--output_format'), true)
  assert.equal(capturedArgs.includes('txt'), true)
  assert.equal(result.text, 'transcribed mission log')
  assert.equal(result.modelUsed, 'base')
})

test('transcribeAudioWithWhisper surfaces a missing CLI with a direct error', async () => {
  await assert.rejects(
    () => transcribeAudioWithWhisper('/tmp/missing.mp3', {
      runner: async () => {
        const error = new Error('missing whisper')
        error.code = 'ENOENT'
        throw error
      }
    }),
    /Local Whisper CLI not found/
  )
})
