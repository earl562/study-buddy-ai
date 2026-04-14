import { app, BrowserWindow, ipcMain, dialog } from 'electron'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { inspectStudySource, generateStudyOutput } from './services/study-pipeline.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const AUDIO_EXTENSIONS = ['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'webm', 'mp4', 'mpeg', 'mpga']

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

ipcMain.handle('study:run', async (_event, payload) => {
  return await generateStudyOutput(payload)
})
