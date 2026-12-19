'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', Object.freeze({
  isDesktop: true,
  getAppInfo: () => ipcRenderer.invoke('app:info'),
  getBackupDirectory: () => ipcRenderer.invoke('backup:get-directory'),
  chooseBackupDirectory: () => ipcRenderer.invoke('backup:choose-directory'),
  writeBackupFile: (relativePath, contents) => ipcRenderer.invoke('backup:write-file', relativePath, contents),
  readBackupFile: (relativePath) => ipcRenderer.invoke('backup:read-file', relativePath),
  listBackupFiles: (relativePath) => ipcRenderer.invoke('backup:list-files', relativePath),
  removeBackupEntry: (relativePath) => ipcRenderer.invoke('backup:remove-entry', relativePath),
  revealBackupDirectory: () => ipcRenderer.invoke('backup:reveal')
}));
