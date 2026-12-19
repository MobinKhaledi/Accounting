const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktopBridge', Object.freeze({
  chooseDatabaseDirectory: () => ipcRenderer.invoke('app:choose-database'),
  getDefaultDatabaseDirectory: () => ipcRenderer.invoke('app:default-database'),
  writeDatabaseFile: (directory, relative, contents) =>
    ipcRenderer.invoke('app:write-database-file', directory, relative, contents),
  readDatabaseFile: (directory, relative) =>
    ipcRenderer.invoke('app:read-database-file', directory, relative),
  removeOwnedData: directory => ipcRenderer.invoke('app:remove-owned-data', directory)
}));
