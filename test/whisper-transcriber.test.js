import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { transcribeAudioWithWhisper } from '../src/services/whisper-transcriber.js'

test('transcribeAudioWithWhisper shells out to the local whisper CLI and reads the transcript file', async () => {
  let capturedCommand = null
  let capturedArgs = null
  let capturedOptions = null

  const result = await transcribeAudioWithWhisper('/tmp/mission-log.mp3', {
    tempRoot: os.tmpdir(),
    runner: async (command, args, options) => {
      capturedCommand = command
      capturedArgs = args
      capturedOptions = options

      const outputDir = args[args.indexOf('--output_dir') + 1]
      await mkdir(outputDir, { recursive: true })
      await writeFile(path.join(outputDir, 'mission-log.txt'), 'transcribed mission log')
    }
  })

  assert.equal(capturedCommand, 'whisper')
  assert.equal(capturedArgs[0], '/tmp/mission-log.mp3')
  assert.equal(capturedArgs[capturedArgs.indexOf('--model') + 1], 'base')
  assert.equal(capturedArgs.includes('--output_format'), true)
  assert.equal(capturedArgs.includes('txt'), true)
  assert.equal(capturedArgs.includes('--task'), true)
  assert.equal(capturedArgs.includes('transcribe'), true)
  assert.equal(capturedArgs.includes('--verbose'), true)
  assert.equal(capturedArgs.includes('False'), true)
  assert.equal(capturedOptions.maxBuffer, 32 * 1024 * 1024)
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

test('transcribeAudioWithWhisper surfaces trimmed stderr details for runtime failures', async () => {
  await assert.rejects(
    () => transcribeAudioWithWhisper('/tmp/bad.mp3', {
      runner: async () => {
        const error = new Error('runner failed')
        error.stderr = '  decoder exploded  '
        throw error
      }
    }),
    /Whisper transcription failed: decoder exploded/
  )
})
