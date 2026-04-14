import { mkdtemp, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

import { isRemoteSource } from './pdf-source.js'

const AUDIO_CONTENT_TYPE_TO_EXTENSION = new Map([
  ['audio/aac', '.aac'],
  ['audio/flac', '.flac'],
  ['audio/m4a', '.m4a'],
  ['audio/mp3', '.mp3'],
  ['audio/mp4', '.mp4'],
  ['audio/mpeg', '.mp3'],
  ['audio/mpga', '.mpga'],
  ['audio/ogg', '.ogg'],
  ['audio/wav', '.wav'],
  ['audio/webm', '.webm']
])

export function inferAudioExtension(source, contentType = '') {
  if (isRemoteSource(source)) {
    try {
      const url = new URL(source)
      const extension = path.extname(url.pathname)
      if (extension) return extension.toLowerCase()
    } catch {
      // fall through to content-type inference
    }
  }

  const normalizedContentType = contentType.toLowerCase().split(';')[0].trim()
  return AUDIO_CONTENT_TYPE_TO_EXTENSION.get(normalizedContentType) || '.mp3'
}

export async function prepareAudioSource(source, {
  fetchImpl = fetch,
  mkdtempImpl = mkdtemp,
  writeFileImpl = writeFile,
  tempRoot = os.tmpdir()
} = {}) {
  if (!isRemoteSource(source)) {
    return {
      localPath: source,
      sourceKind: 'local-file'
    }
  }

  const response = await fetchImpl(source)
  if (!response.ok) {
    throw new Error(`Failed to fetch audio: ${response.status} ${response.statusText}`)
  }

  const extension = inferAudioExtension(source, response.headers.get('content-type') || '')
  const directory = await mkdtempImpl(path.join(tempRoot, 'study-forge-audio-'))
  const localPath = path.join(directory, `source${extension}`)

  await writeFileImpl(localPath, Buffer.from(await response.arrayBuffer()))

  return {
    localPath,
    sourceKind: 'remote-url'
  }
}
