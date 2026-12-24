// Expose named operations only. The renderer never chooses a filesystem path.
const { contextBridge, ipcRenderer } = require('electron')
const api = {}
for (const name of ['last', 'fresh', 'open', 'recover', 'save', 'history'])
  api[name] = (...args) => ipcRenderer.invoke(name, ...args)
api.draft = (ref, state) => ipcRenderer.sendSync('draft', ref, state)
contextBridge.exposeInMainWorld('studio', api)
