'use strict';
const { app, BrowserWindow, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');

let mainWindow;
const safeSegment = (s) => typeof s === 'string' && s.length > 0 && s !== '.' && s !== '..' && !/[\\/\\0]/.test(s);
const appLabel = async () => {
  try {
    const raw = (await fs.readFile(path.join(path.dirname(process.execPath), 'app-name.txt'), 'utf8')).trim();
    return raw || 'Accounting';
  } catch { return 'Accounting'; }
};
let dataRoot, backupRoot, backupWarning = '';
const defaultDatabaseRoot = () => path.join(dataRoot, 'Database');
const databaseRoot = () => backupRoot || defaultDatabaseRoot();
const persistBackupRoot = async () => {
  const profile = path.join(dataRoot, 'Profile');
  await fs.mkdir(profile, { recursive: true });
  await fs.writeFile(path.join(profile, 'backup-path.txt'), databaseRoot(), 'utf8');
};
const resolveInsideDatabase = (relative) => {
  if (typeof relative !== 'string' || path.isAbsolute(relative)) throw new Error('مسیر فایل نامعتبر است.');
  const parts = relative.split(/[\\/]+/);
  if (!parts.length || parts.some((p) => !safeSegment(p))) throw new Error('مسیر فایل نامعتبر است.');
  const target = path.resolve(databaseRoot(), ...parts);
  if (!target.startsWith(databaseRoot() + path.sep)) throw new Error('مسیر خارج از پوشه مجاز است.');
  return target;
};

function registerIpc() {
  ipcMain.handle('app:info', async () => ({ name: await appLabel(), databasePath: databaseRoot(), warning: backupWarning }));
  ipcMain.handle('backup:get-directory', async () => databaseRoot());
  ipcMain.handle('backup:choose-directory', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { title: 'انتخاب پوشه امن پایگاه داده و پشتیبان', properties: ['openDirectory', 'createDirectory'] });
    if (result.canceled || !result.filePaths[0]) return null;
    const selected = path.resolve(result.filePaths[0]);
    backupRoot = path.basename(selected).toLowerCase() === 'database' ? selected : path.join(selected, 'Database');
    await fs.mkdir(path.join(backupRoot, 'Save'), { recursive: true });
    await fs.mkdir(path.join(backupRoot, 'Backup'), { recursive: true });
    await persistBackupRoot();
    return backupRoot;
  });
  ipcMain.handle('backup:write-file', async (_event, relative, contents) => {
    if (typeof contents !== 'string' || contents.length > 100 * 1024 * 1024) throw new Error('محتوای فایل نامعتبر یا بیش از حد بزرگ است.');
    const target = resolveInsideDatabase(relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, contents, 'utf8');
    return true;
  });
  ipcMain.handle('backup:read-file', async (_event, relative) => {
    try { return await fs.readFile(resolveInsideDatabase(relative), 'utf8'); }
    catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  });
  ipcMain.handle('backup:list-files', async (_event, relative) => {
    const target = relative ? resolveInsideDatabase(relative + '/_') .replace(/[\\/]_$/, '') : databaseRoot();
    try { return await fs.readdir(target, { withFileTypes: true }).then(xs => xs.map(x => ({ name: x.name, directory: x.isDirectory() }))); }
    catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  });
  ipcMain.handle('backup:remove-entry', async (_event, relative) => {
    const target = resolveInsideDatabase(relative);
    await fs.rm(target, { recursive: true, force: true });
    return true;
  });
  ipcMain.handle('backup:reveal', async () => { await fs.mkdir(databaseRoot(), { recursive: true }); return shell.openPath(databaseRoot()); });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 920, minWidth: 960, minHeight: 640,
    title: await appLabel(),
    icon: path.join(__dirname, '..', 'icon', 'icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  mainWindow.removeMenu();
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) event.preventDefault();
  });
  await mainWindow.loadFile(path.join(__dirname, '..', 'index.html'));
}
app.whenReady().then(async () => {
  const label = await appLabel();
  const commonData = process.env.ProgramData || 'C:\\ProgramData';
  dataRoot = path.join(commonData, label);
  await fs.mkdir(path.join(dataRoot, 'Profile'), { recursive: true });
  try {
    const saved = (await fs.readFile(path.join(dataRoot, 'Profile', 'backup-path.txt'), 'utf8')).trim();
    if (saved && path.isAbsolute(saved)) backupRoot = saved;
  } catch { /* first run: use ProgramData default */ }
  try { await fs.mkdir(databaseRoot(), { recursive: true }); }
  catch (e) {
    backupWarning = 'پوشه پشتیبان انتخاب‌شده در دسترس نیست؛ مسیر پیش‌فرض ProgramData استفاده می‌شود. ' + e.message;
    backupRoot = null;
    await fs.mkdir(defaultDatabaseRoot(), { recursive: true });
    await persistBackupRoot();
  }
  app.setPath('userData', path.join(dataRoot, 'Profile'));
  registerIpc();
  await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
