const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const PRODUCT_DIR = 'Accounting';
let mainWindow;
function installedName() {
  try { return fsSync.readFileSync(path.join(process.resourcesPath, 'app-name.txt'), 'utf8').trim() || PRODUCT_DIR; }
  catch { return PRODUCT_DIR; }
}
function dataRoot() {
  const appDirectory = path.dirname(process.execPath);
  if (fsSync.existsSync(path.join(appDirectory, 'portable.mode'))) return path.join(appDirectory, 'Data');
  return path.join(process.env.ProgramData || 'C:\\ProgramData', installedName());
}
function safeChild(root, relative) {
  const base = path.resolve(root), target = path.resolve(base, relative);
  if (target !== base && !target.startsWith(base + path.sep)) throw new Error('Invalid path');
  return target;
}
async function ensureRoot() {
  const root = dataRoot();
  await fs.mkdir(path.join(root, 'Database'), { recursive: true });
  return root;
}
function registerIpc() {
  ipcMain.handle('app:choose-database', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { title: 'انتخاب پوشه امن برای پایگاه داده و پشتیبان', properties: ['openDirectory', 'createDirectory'] });
    if (result.canceled || !result.filePaths[0]) return null;
    await fs.writeFile(path.join(await ensureRoot(), 'database-location.txt'), result.filePaths[0], 'utf8');
    return result.filePaths[0];
  });
  ipcMain.handle('app:default-database', async () => {
    const value = path.join(await ensureRoot(), 'Database');
    await fs.writeFile(path.join(dataRoot(), 'database-location.txt'), value, 'utf8');
    return value;
  });
  ipcMain.handle('app:write-database-file', async (_e, directory, relative, contents) => {
    if (typeof directory !== 'string' || typeof relative !== 'string' || typeof contents !== 'string') throw new Error('Invalid request');
    const target = safeChild(directory, relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, contents, 'utf8'); return true;
  });
  ipcMain.handle('app:read-database-file', async (_e, directory, relative) => {
    if (typeof directory !== 'string' || typeof relative !== 'string') throw new Error('Invalid request');
    try { return await fs.readFile(safeChild(directory, relative), 'utf8'); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  });
  ipcMain.handle('app:remove-owned-data', async (_e, directory) => {
    if (typeof directory !== 'string' || !path.isAbsolute(directory)) throw new Error('Invalid directory');
    for (const name of ['Save', 'Backup']) await fs.rm(safeChild(directory, name), { recursive: true, force: true });
    await fs.rm(safeChild(directory, 'settings.json'), { force: true });
    return true;
  });
}
async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440, height: 900, minWidth: 980, minHeight: 650,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  await mainWindow.loadFile(path.join(__dirname, '..', 'App', 'index.html'));
}
app.setPath('userData', path.join(dataRoot(), 'Profile'));
app.whenReady().then(async () => {
  await ensureRoot(); registerIpc(); await createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
