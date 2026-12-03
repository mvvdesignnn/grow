const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('vectorStorage', {
  read: () => ipcRenderer.sendSync('workspace:read'),
  write: (raw) => ipcRenderer.sendSync('workspace:write', raw),
  export: (raw) => ipcRenderer.invoke('workspace:export', raw),
})
