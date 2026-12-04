const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  choose: (choice) => ipcRenderer.invoke('choose', choice),
  info: () => ipcRenderer.invoke('info'),
});
