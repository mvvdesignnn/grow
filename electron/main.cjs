const { app, BrowserWindow, dialog, ipcMain, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')

const testData = process.env.VECTOR90_TEST_DATA
if (testData) app.setPath('userData', path.resolve(testData))
else app.setPath('userData', path.join(app.getPath('appData'), 'Vector90'))

let mainWindow
const statePath = () => path.join(app.getPath('userData'), 'workspace.json')
const maxBytes = 32 * 1024 * 1024

function assertWindow(event) {
  if (!mainWindow || event.sender !== mainWindow.webContents || event.senderFrame !== mainWindow.webContents.mainFrame) {
    throw new Error('Invalid sender')
  }
}

ipcMain.on('workspace:read', (event) => {
  try {
    assertWindow(event)
    const file = statePath()
    const raw = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null
    event.returnValue = { ok: true, raw }
  } catch {
    event.returnValue = { ok: false }
  }
})

ipcMain.on('workspace:write', (event, raw) => {
  try {
    assertWindow(event)
    if (typeof raw !== 'string' || Buffer.byteLength(raw, 'utf8') > maxBytes || JSON.parse(raw)?.version !== 1) {
      throw new Error('Invalid workspace')
    }
    const file = statePath()
    const pending = `${file}.tmp`
    fs.mkdirSync(path.dirname(file), { recursive: true })
    fs.writeFileSync(pending, raw, { encoding: 'utf8', flush: true })
    fs.renameSync(pending, file)
    event.returnValue = { ok: true }
  } catch {
    event.returnValue = { ok: false }
  }
})

ipcMain.handle('workspace:export', async (event, raw) => {
  try {
    assertWindow(event)
    if (typeof raw !== 'string' || Buffer.byteLength(raw, 'utf8') > maxBytes || JSON.parse(raw)?.version !== 1) {
      return 'error'
    }
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Сохранить резервную копию',
      defaultPath: path.join(app.getPath('documents'), 'Grow-backup.json'),
      filters: [{ name: 'Резервная копия JSON', extensions: ['json'] }],
    })
    if (result.canceled || !result.filePath) return 'cancelled'
    await fs.promises.writeFile(result.filePath, raw, 'utf8')
    return 'saved'
  } catch {
    return 'error'
  }
})

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1376,
    height: 930,
    minWidth: 700,
    minHeight: 560,
    title: 'Grow',
    autoHideMenuBar: true,
    backgroundColor: '#F2F0ED',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  })
  mainWindow.removeMenu()
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  mainWindow.webContents.on('will-navigate', (event) => event.preventDefault())
  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.on('closed', () => { mainWindow = null })
  void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (mainWindow?.isMinimized()) mainWindow.restore()
    mainWindow?.focus()
  })
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'ws://*/*', 'wss://*/*'] }, (_details, callback) => callback({ cancel: true }))
    createWindow()
  })
  app.on('window-all-closed', () => app.quit())
}
