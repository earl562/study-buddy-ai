import { readFile } from 'node:fs/promises'

export function isRemoteSource(source) {
  return /^https?:\/\//i.test(source)
}

export async function loadPdfBuffer(source, {
  fetchImpl = fetch
} = {}) {
  if (isRemoteSource(source)) {
    const response = await fetchImpl(source)
    if (!response.ok) {
      throw new Error(`Failed to fetch PDF: ${response.status} ${response.statusText}`)
    }
    return Buffer.from(await response.arrayBuffer())
  }

  return await readFile(source)
}
