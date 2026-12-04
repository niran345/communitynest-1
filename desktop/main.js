// CommunityNest desktop app (Windows / macOS / Linux).
// First launch offers three choices:
//   1. Run my community on this computer – starts the built-in server (bundled Java runtime + API + database)
//   2. Connect to my community's server   – e.g. the AWS deployment
//   3. Try the demo                         – sample data, nothing to set up
const { app, BrowserWindow, Menu, shell, ipcMain, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const net = require('net');
const http = require('http');
const crypto = require('crypto');
const { spawn } = require('child_process');

const CONFIG = path.join(app.getPath('userData'), 'config.json');
const DATA_DIR = path.join(app.getPath('userData'), 'data');
const RES = app.isPackaged ? process.resourcesPath : path.join(__dirname, 'resources');

let win = null;
let server = null;
let config = readConfig();

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')); } catch { return {}; }
}
function saveConfig() {
  fs.mkdirSync(path.dirname(CONFIG), { recursive: true });
  fs.writeFileSync(CONFIG, JSON.stringify(config, null, 2));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 380, minHeight: 600,
    title: 'CommunityNest', backgroundColor: '#F5F6FA', show: false,
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  buildMenu();
  start();
}

function start() {
  if (config.mode === 'local') return startLocal();
  if (config.mode === 'remote' && config.serverUrl) return win.loadURL(config.serverUrl);
  if (config.mode === 'demo') return win.loadFile(path.join(RES, 'demo', 'index.html'));
  win.loadFile(path.join(__dirname, 'launcher.html'));
}

// ---------------------------------------------------------------- built-in server

function freePort(preferred) {
  return new Promise((resolve) => {
    const s = net.createServer();
    s.once('error', () => { const s2 = net.createServer(); s2.listen(0, () => { const p = s2.address().port; s2.close(() => resolve(p)); }); });
    s.listen(preferred, () => s.close(() => resolve(preferred)));
  });
}

function waitForHealth(port, timeoutMs = 120000) {
  const started = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      http.get({ host: '127.0.0.1', port, path: '/actuator/health', timeout: 2000 }, (res) => {
        res.resume();
        if (res.statusCode === 200) resolve(); else retry();
      }).on('error', retry);
    };
    const retry = () => (Date.now() - started > timeoutMs ? reject(new Error('Server did not start')) : setTimeout(tick, 700));
    tick();
  });
}

async function startLocal() {
  win.loadFile(path.join(__dirname, 'launcher.html'), { hash: 'starting' });
  if (!config.jwtSecret) { config.jwtSecret = crypto.randomBytes(48).toString('base64'); saveConfig(); }
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const port = await freePort(config.port || 8787);
  const javaBin = path.join(RES, 'server', 'jre', 'bin', process.platform === 'win32' ? 'java.exe' : 'java');
  const jar = path.join(RES, 'server', 'communitynest-server.jar');
  const java = fs.existsSync(javaBin) ? javaBin : 'java';
  const args = ['-Xms128m', '-Xmx768m', '-jar', jar,
    '--spring.profiles.active=local', `--server.port=${port}`,
    `--server.address=${config.shareOnNetwork ? '0.0.0.0' : '127.0.0.1'}`];
  const env = { ...process.env, DATA_DIR, JWT_SECRET: config.jwtSecret, SEED_DEMO: 'false',
    PUBLIC_URL: `http://localhost:${port}`, CORS_ORIGINS: `http://localhost:${port},http://127.0.0.1:${port},http://*:${port}` };
  const logFile = fs.createWriteStream(path.join(app.getPath('userData'), 'server.log'), { flags: 'a' });
  server = spawn(java, args, { env, windowsHide: true });
  server.stdout.pipe(logFile);
  server.stderr.pipe(logFile);
  server.on('exit', (code) => { server = null; if (code && win && !app.isQuitting) dialog.showErrorBox('CommunityNest', 'The built-in server stopped (code ' + code + '). See server.log in the app data folder.'); });
  try {
    await waitForHealth(port);
    config.port = port;
    saveConfig();
    win.loadURL(`http://localhost:${port}/`);
  } catch (e) {
    dialog.showErrorBox('CommunityNest', 'Could not start the built-in server. ' + e.message);
    win.loadFile(path.join(__dirname, 'launcher.html'));
  }
}

function lanAddresses() {
  return Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
}

// ---------------------------------------------------------------- launcher IPC

ipcMain.handle('choose', async (_e, choice) => {
  if (choice.mode === 'remote') {
    let url = String(choice.serverUrl || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\//.test(url)) url = 'https://' + url;
    config = { ...config, mode: 'remote', serverUrl: url };
  } else {
    config = { ...config, mode: choice.mode, shareOnNetwork: !!choice.shareOnNetwork };
  }
  saveConfig();
  start();
  return true;
});

ipcMain.handle('info', () => ({ version: app.getVersion(), lan: lanAddresses(), port: config.port || 8787, mode: config.mode, dataDir: DATA_DIR }));

// ---------------------------------------------------------------- menu

function buildMenu() {
  const isMac = process.platform === 'darwin';
  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    {
      label: 'CommunityNest',
      submenu: [
        { label: 'Home', accelerator: 'CmdOrCtrl+H', click: () => start() },
        { type: 'separator' },
        { label: 'Change server / mode…', click: () => { stopServer(); config.mode = undefined; saveConfig(); win.loadFile(path.join(__dirname, 'launcher.html')); } },
        { label: 'Allow phones on my Wi-Fi to connect', type: 'checkbox', checked: !!config.shareOnNetwork, click: (m) => { config.shareOnNetwork = m.checked; saveConfig(); if (config.mode === 'local') { stopServer(); setTimeout(startLocal, 800); } } },
        { label: 'Show my network address', click: () => dialog.showMessageBox(win, { message: 'Phones and other computers on the same Wi-Fi can open:', detail: lanAddresses().map((a) => `http://${a}:${config.port || 8787}`).join('\n') || 'No network found', buttons: ['OK'] }) },
        { type: 'separator' },
        { label: 'Back up data…', click: backup },
        { label: 'Open data folder', click: () => shell.openPath(app.getPath('userData')) },
        { type: 'separator' },
        isMac ? { role: 'close' } : { role: 'quit' },
      ],
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { label: 'Help', submenu: [{ label: 'Support', click: () => shell.openExternal('https://rajashekar347.gumroad.com') }, { label: 'About', click: () => dialog.showMessageBox(win, { message: 'CommunityNest ' + app.getVersion(), detail: 'Community, HOA & property management.' }) }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function backup() {
  const { filePath } = await dialog.showSaveDialog(win, { defaultPath: `communitynest-backup-${new Date().toISOString().slice(0, 10)}`, buttonLabel: 'Save backup here' });
  if (!filePath) return;
  fs.cpSync(DATA_DIR, filePath, { recursive: true });
  dialog.showMessageBox(win, { message: 'Backup saved', detail: filePath, buttons: ['OK'] });
}

function stopServer() {
  if (server) { server.kill(); server = null; }
}

app.whenReady().then(createWindow);
app.on('before-quit', () => { app.isQuitting = true; stopServer(); });
app.on('window-all-closed', () => { stopServer(); app.quit(); });
app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
