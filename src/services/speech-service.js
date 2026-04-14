import { execFile } from 'node:child_process'
import { access, constants, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

const DEFAULT_ELEVENLABS_VOICE_ID = process.env.STUDY_FORGE_ELEVENLABS_VOICE_ID || 'pNInz6obpgDQGcFmaJgB'
const DEFAULT_ELEVENLABS_MODEL_ID = process.env.STUDY_FORGE_ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2'

function clipSpeechText(text, maxChars = 5000) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, maxChars)
}

export function createSpeechService({
  platform = process.platform,
  commandOverride = process.env.STUDY_FORGE_SPEAK_COMMAND || '',
  accessImpl = access,
  lookupRunner = execFileAsync,
  spawnImpl = execFile,
  fetchImpl = fetch,
  readFileImpl = readFile,
  writeFileImpl = writeFile,
  mkdtempImpl = mkdtemp,
  tempRoot = os.tmpdir()
} = {}) {
  let activeProcess = null
  let activeTempFile = null

  async function resolveCommand() {
    if (commandOverride) {
      if (commandOverride.includes('/')) {
        await accessImpl(commandOverride, constants.X_OK)
        return commandOverride
      }

      await lookupRunner('sh', ['-lc', `command -v ${commandOverride}`])
      return commandOverride
    }

    if (platform === 'darwin') {
      await lookupRunner('sh', ['-lc', 'command -v say'])
      return 'say'
    }

    for (const candidate of ['spd-say', 'espeak']) {
      try {
        await lookupRunner('sh', ['-lc', `command -v ${candidate}`])
        return candidate
      } catch {
        // keep searching
      }
    }

    throw new Error('No local speech command found. Install "say", "spd-say", or "espeak", or set STUDY_FORGE_SPEAK_COMMAND.')
  }

  async function resolvePlayerCommand() {
    if (platform === 'darwin') {
      await lookupRunner('sh', ['-lc', 'command -v afplay'])
      return 'afplay'
    }

    for (const candidate of ['ffplay', 'mpv']) {
      try {
        await lookupRunner('sh', ['-lc', `command -v ${candidate}`])
        return candidate
      } catch {
        // keep searching
      }
    }

    throw new Error('No audio playback command found for ElevenLabs output.')
  }

  async function resolveElevenLabsApiKey() {
    if (process.env.ELEVENLABS_API_KEY) {
      return process.env.ELEVENLABS_API_KEY.trim()
    }

    try {
      const stored = await readFileImpl(path.join(os.homedir(), '.elevenlabs', 'api_key'), 'utf8')
      const key = stored.trim()
      return key || null
    } catch {
      return null
    }
  }

  function clearActiveProcess() {
    activeProcess = null
    activeTempFile = null
  }

  function stopSpeaking() {
    if (activeProcess) {
      activeProcess.kill('SIGTERM')
      clearActiveProcess()
    }

    return {
      ok: true,
      speaking: false
    }
  }

  async function speakWithElevenLabs(text) {
    const apiKey = await resolveElevenLabsApiKey()
    if (!apiKey) {
      throw new Error('ElevenLabs is not configured. Log in with the CLI or set ELEVENLABS_API_KEY.')
    }

    const response = await fetchImpl(`https://api.elevenlabs.io/v1/text-to-speech/${DEFAULT_ELEVENLABS_VOICE_ID}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'audio/mpeg',
        'xi-api-key': apiKey
      },
      body: JSON.stringify({
        text,
        model_id: DEFAULT_ELEVENLABS_MODEL_ID
      })
    })

    if (!response.ok) {
      const detail = await response.text()
      throw new Error(`ElevenLabs request failed: ${response.status} ${detail}`.trim())
    }

    const playerCommand = await resolvePlayerCommand()
    const outputDir = await mkdtempImpl(path.join(tempRoot, 'study-forge-elevenlabs-'))
    const outputPath = path.join(outputDir, 'speech.mp3')
    const audioBuffer = Buffer.from(await response.arrayBuffer())
    await writeFileImpl(outputPath, audioBuffer)

    activeTempFile = outputPath

    const args = playerCommand === 'ffplay'
      ? ['-nodisp', '-autoexit', outputPath]
      : playerCommand === 'mpv'
        ? ['--really-quiet', outputPath]
        : [outputPath]

    activeProcess = spawnImpl(playerCommand, args)
    activeProcess.once('error', () => {
      clearActiveProcess()
    })
    activeProcess.once('exit', () => {
      clearActiveProcess()
    })

    return {
      ok: true,
      speaking: true,
      commandUsed: playerCommand,
      provider: 'elevenlabs'
    }
  }

  async function speakWithLocalCommand(text) {
    const command = await resolveCommand()

    const args = command.endsWith('say')
      ? [text]
      : command.endsWith('spd-say')
        ? [text]
        : [text]

    activeProcess = spawnImpl(command, args)
    activeProcess.once('error', () => {
      clearActiveProcess()
    })
    activeProcess.once('exit', () => {
      clearActiveProcess()
    })

    return {
      ok: true,
      speaking: true,
      commandUsed: command,
      provider: 'local'
    }
  }

  async function speakText(text) {
    const clipped = clipSpeechText(text)

    if (!clipped) {
      throw new Error('Nothing to read aloud for this section.')
    }

    stopSpeaking()

    try {
      return await speakWithElevenLabs(clipped)
    } catch (error) {
      const fallback = await speakWithLocalCommand(clipped)
      return {
        ...fallback,
        fallbackReason: error.message
      }
    }
  }

  return {
    speakText,
    stopSpeaking
  }
}
