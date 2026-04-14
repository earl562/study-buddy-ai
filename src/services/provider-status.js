import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export async function getProviderStatus({
  runner = execFileAsync
} = {}) {
  const openaiConfigured = Boolean(process.env.OPENAI_API_KEY)
  let elevenlabs = {
    installed: false,
    authenticated: false,
    message: 'ElevenLabs CLI not installed.'
  }

  try {
    await runner('sh', ['-lc', 'command -v elevenlabs'])
    elevenlabs.installed = true

    try {
      const { stdout } = await runner('sh', ['-lc', 'elevenlabs auth whoami --no-ui'], {
        maxBuffer: 4 * 1024 * 1024
      })
      elevenlabs.authenticated = true
      elevenlabs.message = stdout.trim() || 'ElevenLabs CLI authenticated.'
    } catch {
      elevenlabs.message = 'ElevenLabs CLI installed, but not authenticated.'
    }
  } catch {
    // leave default not-installed state
  }

  return {
    openai: {
      configured: openaiConfigured,
      message: openaiConfigured
        ? 'OpenAI SDK ready for Study Buddy actions.'
        : 'Add OPENAI_API_KEY to unlock Study Buddy actions.'
    },
    elevenlabs
  }
}
