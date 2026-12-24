// Only this process has file access. https://www.electronjs.org/docs/latest/tutorial/security
const { app, BrowserWindow, dialog, ipcMain, protocol, session } = require('electron')
const path = require('node:path'),
  fs = require('node:fs')
const { Sessions } = require('./sessions.cjs')
if (!app.isPackaged && fs.existsSync('.env')) process.loadEnvFile('.env')
if (process.env.STUDIO_PROFILE) app.setPath('userData', path.resolve(process.env.STUDIO_PROFILE))
const home = app.getPath('userData')
const logs = path.join(home, 'logs')
fs.mkdirSync(logs, { recursive: true })
function log(event) {
  try {
    fs.appendFileSync(path.join(logs, 'app.log'), new Date().toISOString() + ' ' + event + '\n')
  } catch {}
}
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'studio',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  },
])
const origin = 'studio://local/'
let win
const ext = [{ name: 'MIDI', extensions: ['mid', 'midi'] }]
function files() {
  const sessions = new Sessions(home)
  const start = process.argv
    .slice(app.isPackaged ? 1 : 2)
    .find((a) => /\.midi?$/i.test(a) && fs.existsSync(a))
  const actions = {
    last: () => (start ? sessions.open(path.resolve(start)) : sessions.last()),
    fresh: () => sessions.token(),
    open: async (_, cs) => {
      const choice = await dialog.showOpenDialog(win, {
        title: cs ? 'Otevřít MIDI' : 'Open MIDI',
        properties: ['openFile'],
        filters: ext,
      })
      return choice.canceled ? null : sessions.open(choice.filePaths[0])
    },
    history: () => sessions.history(),
    recover: (_, key) => sessions.recover(key),
    save: async (_, ref, data, as, cs) => {
      const info = sessions.refs.get(ref)
      if (!info) throw Error('invalid')
      let file = info.file
      if (as || !info.owned) {
        const base = path.parse(file)
        const result = await dialog.showSaveDialog(win, {
          title: cs ? 'Uložit MIDI jako' : 'Save MIDI as',
          defaultPath: path.join(
            base.dir || app.getPath('music'),
            (base.name ? base.name + (cs ? ' - kopie' : ' - copy') : cs ? 'Skladba' : 'Song') + '.mid',
          ),
          filters: ext,
        })
        if (result.canceled) return null
        file = result.filePath
      }
      return sessions.save(ref, file, data)
    },
  }
  for (const [name, fn] of Object.entries(actions))
    ipcMain.handle(name, async (event, ...args) => {
      if (event.senderFrame?.url !== origin + 'index.html') return
      try {
        const response = await fn(event, ...args)
        log(name)
        return response
      } catch (error) {
        log(name + ' failed')
        return {
          error: ['protect', 'invalid', 'changed'].includes(error.message) ? error.message : 'file',
        }
      }
    })
  // The synchronous path also runs on close, after a debounced edit.
  ipcMain.on('draft', (event, ref, data) => {
    if (event.senderFrame?.url !== origin + 'index.html') {
      event.returnValue = false
      return
    }
    try {
      sessions.remember(ref, data)
      event.returnValue = true
    } catch {
      log('draft failed')
      event.returnValue = false
    }
  })
}
async function boot() {
  const types = {
    'app.js': 'text/javascript',
    'worklet.js': 'text/javascript',
    'index.html': 'text/html; charset=utf-8',
    'app.css': 'text/css',
    'bravura.woff2': 'font/woff2',
    'studio.sf2': 'application/octet-stream',
    'Notices.txt': 'text/plain; charset=utf-8',
  }
  protocol.handle('studio', async (req) => {
    const u = new URL(req.url),
      file = u.pathname.slice(1)
    if (u.host !== 'local' || !Object.hasOwn(types, file)) return new Response(null, { status: 404 })
    return new Response(await fs.promises.readFile(path.join(app.getAppPath(), 'dist', file)), {
      headers: { 'Content-Type': types[file] },
    })
  })
  session.defaultSession.setPermissionRequestHandler((_w, _perm, cb) => cb(false))
  session.defaultSession.setPermissionCheckHandler(() => false)
  files()
  win = new BrowserWindow({
    width: 1520,
    height: 990,
    minWidth: 1000,
    minHeight: 710,
    backgroundColor: '#10131c',
    autoHideMenuBar: true,
    show: false,
    title: 'Notara Studio',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  })
  win.removeMenu()
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.webContents.on('render-process-gone', (_e, d) => log('renderer ' + d.reason))
  win.webContents.on('preload-error', () => log('bridge failure'))
  win.once('ready-to-show', () => win.show())
  await win.loadURL(origin + 'index.html')
  log('opened ' + app.getVersion())
}
if (app.requestSingleInstanceLock()) {
  app.on('second-instance', () => {
    if (win) {
      win.restore()
      win.focus()
    }
  })
  app
    .whenReady()
    .then(boot)
    .catch(() => {
      log('startup failed')
      app.quit()
    })
  app.on('window-all-closed', () => app.quit())
} else app.quit()
