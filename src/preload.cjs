const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('studyForge', {
  pickSourceFile: (payload) => ipcRenderer.invoke('study:pick-source-file', payload),
  inspectSource: (payload) => ipcRenderer.invoke('study:inspect', payload),
  getProviderStatus: () => ipcRenderer.invoke('study:provider-status'),
  runStudy: (payload) => ipcRenderer.invoke('study:run', payload),
  speakSection: (payload) => ipcRenderer.invoke('study:speak', payload),
  stopSpeaking: () => ipcRenderer.invoke('study:stop-speaking'),
  speakText: (payload) => ipcRenderer.invoke('study:speak-text', payload),
  openDocx: (payload) => ipcRenderer.invoke('study:open-docx', payload),
  revealDocx: (payload) => ipcRenderer.invoke('study:reveal-docx', payload),
  runStudyBuddy: (payload) => ipcRenderer.invoke('study:buddy', payload)
})
