const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const APP_ID = 'com.meihua.xinyi';
const APP_NAME = '梅花心易';

app.setName(APP_NAME);

let mainWindow = null;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  function createWindow() {
    const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
    const win = new BrowserWindow({
      width: 1180,
      height: 920,
      minWidth: 390,
      minHeight: 600,
      title: APP_NAME,
      backgroundColor: '#f4eee4',
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      autoHideMenuBar: true,
      show: false,
      webPreferences: {
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
        spellcheck: false,
        // 只加载本地打包好的页面；关闭跨域限制，让 AI 接口（含本地模型）可直连
        webSecurity: false
      }
    });

    win.once('ready-to-show', () => win.show());

    win.webContents.setWindowOpenHandler(({ url }) => {
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
      return { action: 'deny' };
    });

    win.webContents.on('will-navigate', (event, url) => {
      if (url !== win.webContents.getURL()) event.preventDefault();
    });

    win.loadFile(path.join(__dirname, '..', 'index.html'));
    mainWindow = win;
    win.on('closed', () => {
      mainWindow = null;
    });
  }

  app.whenReady().then(() => {
    app.setAppUserModelId(APP_ID);
    Menu.setApplicationMenu(null);
    createWindow();
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
