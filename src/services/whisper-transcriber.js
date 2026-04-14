import { execFile } from 'node:child_process'
import { mkdtemp, readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export async function transcribeAudioWithWhisper(audioPath, {
  command = process.env.STUDY_FORGE_WHISPER_COMMAND || 'whisper',
  model = process.env.STUDY_FORGE_WHISPER_MODEL || 'base',
  runner = execFileAsync,
  mkdtempImpl = mkdtemp,
  readFileImpl = readFile,
  tempRoot = os.tmpdir()
} = {}) {
  const outputDir = await mkdtempImpl(path.join(tempRoot, 'study-forge-whisper-'))
  const args = [
    audioPath,
    '--model', model,
    '--output_dir', outputDir,
    '--output_format', 'txt',
    '--task', 'transcribe',
    '--verbose', 'False',
    '--fp16', 'False'
  ]

  try {
    await runner(command, args, {
      maxBuffer: 32 * 1024 * 1024
    })
  } catch (error) {
    if (error?.code === 'ENOENT') {
      throw new Error('Local Whisper CLI not found. Install openai-whisper and ffmpeg, or set STUDY_FORGE_WHISPER_COMMAND.')
    }

    const detail = [error?.stderr, error?.stdout, error?.message].find(Boolean)
    throw new Error(`Whisper transcription failed: ${String(detail).trim()}`)
  }

  const transcriptPath = path.join(outputDir, `${path.parse(audioPath).name}.txt`)
  const text = await readFileImpl(transcriptPath, 'utf8')

  return {
    text: text.trim(),
    outputPath: transcriptPath,
    commandUsed: command,
    modelUsed: model
  }
}
