import { execFile } from 'node:child_process'
import { access, constants } from 'node:fs/promises'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

function clipSpeechText(text, maxChars = 5000) {
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, maxChars)
}

export function createSpeechService({
  platform = process.platform,
  commandOverride = process.env.STUDY_FORGE_SPEAK_COMMAND || '',
  accessImpl = access,
  lookupRunner = execFileAsync,
  spawnImpl = execFile
} = {}) {
  let activeProcess = null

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

  function stopSpeaking() {
    if (activeProcess) {
      activeProcess.kill('SIGTERM')
      activeProcess = null
    }

    return {
      ok: true,
      speaking: false
    }
  }

  async function speakText(text) {
    const command = await resolveCommand()
    const clipped = clipSpeechText(text)

    if (!clipped) {
      throw new Error('Nothing to read aloud for this section.')
    }

    stopSpeaking()

    const args = command.endsWith('say')
      ? [clipped]
      : command.endsWith('spd-say')
        ? [clipped]
        : [clipped]

    activeProcess = spawnImpl(command, args)
    activeProcess.once('error', () => {
      activeProcess = null
    })
    activeProcess.once('exit', () => {
      activeProcess = null
    })

    return {
      ok: true,
      speaking: true,
      commandUsed: command
    }
  }

  return {
    speakText,
    stopSpeaking
  }
}
