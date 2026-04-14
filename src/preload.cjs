const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('studyForge', {
  pickSourceFile: (payload) => ipcRenderer.invoke('study:pick-source-file', payload),
  inspectSource: (payload) => ipcRenderer.invoke('study:inspect', payload),
  runStudy: (payload) => ipcRenderer.invoke('study:run', payload)
})
