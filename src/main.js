import { app, BrowserWindow, ipcMain, dialog, shell } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { inspectStudySource, generateStudyOutput, getStudySectionForReading } from './services/study-pipeline.js'
import { getProviderStatus } from './services/provider-status.js'
import { createSpeechService } from './services/speech-service.js'
import {
  answerQuestionWithOpenAI,
  createMemoryAidWithOpenAI,
  extractConceptsWithOpenAI,
  summarizeWithOpenAI
} from './services/study-buddy-service.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const AUDIO_EXTENSIONS = ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'webm', 'mp4', 'mpeg', 'mpga']
const speechService = createSpeechService()

function createWindow() {
  const win = new BrowserWindow({
    width: 1120,
    height: 860,
    title: 'Study Forge',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  win.loadFile(path.join(__dirname, 'renderer', 'index.html'))
}

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})

ipcMain.handle('study:pick-source-file', async (_event, payload = {}) => {
  const inputKind = payload?.inputKind === 'audio' ? 'audio' : 'pdf'
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      inputKind === 'audio'
        ? { name: 'Audio', extensions: AUDIO_EXTENSIONS }
        : { name: 'PDF', extensions: ['pdf'] }
    ]
  })

  if (result.canceled) {
    return { canceled: true }
  }

  return {
    canceled: false,
    path: result.filePaths[0]
  }
})

ipcMain.handle('study:inspect', async (_event, payload) => {
  return await inspectStudySource(payload)
})

ipcMain.handle('study:provider-status', async () => {
  return await getProviderStatus()
})

ipcMain.handle('study:run', async (_event, payload) => {
  return await generateStudyOutput(payload)
})

ipcMain.handle('study:speak', async (_event, payload) => {
  try {
    const reading = await getStudySectionForReading(payload)
    const speechText = `${reading.section.title}. ${reading.section.text}`
    return await speechService.speakText(speechText)
  } catch (error) {
    return {
      ok: false,
      error: error.message
    }
  }
})

ipcMain.handle('study:stop-speaking', async () => {
  return speechService.stopSpeaking()
})

ipcMain.handle('study:speak-text', async (_event, payload) => {
  try {
    return await speechService.speakText(payload?.text || '')
  } catch (error) {
    return {
      ok: false,
      error: error.message
    }
  }
})

ipcMain.handle('study:open-docx', async (_event, payload) => {
  const filePath = payload?.path
  if (!filePath) {
    return {
      ok: false,
      error: 'No DOCX path was provided.'
    }
  }

  const error = await shell.openPath(filePath)
  return error
    ? { ok: false, error }
    : { ok: true }
})

ipcMain.handle('study:reveal-docx', async (_event, payload) => {
  const filePath = payload?.path
  if (!filePath) {
    return {
      ok: false,
      error: 'No DOCX path was provided.'
    }
  }

  shell.showItemInFolder(filePath)
  return { ok: true }
})

ipcMain.handle('study:buddy', async (_event, payload) => {
  try {
    switch (payload?.action) {
      case 'summary':
        return { ok: true, content: await summarizeWithOpenAI(payload) }
      case 'concepts':
        return { ok: true, content: await extractConceptsWithOpenAI(payload) }
      case 'question':
        return { ok: true, content: await answerQuestionWithOpenAI(payload) }
      case 'memory-aid':
        return { ok: true, content: await createMemoryAidWithOpenAI(payload) }
      default:
        return { ok: false, error: 'Unknown Study Buddy action.' }
    }
  } catch (error) {
    return {
      ok: false,
      error: error.message
    }
  }
})
