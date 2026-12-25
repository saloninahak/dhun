// Dhun: YouTube Music in one window, with taskbar buttons.
const path = require('node:path');
const {
  app, BrowserWindow, Menu, ipcMain, nativeImage, nativeTheme, screen, session,
} = require('electron');

const HOME = 'https://music.youtube.com/';

// The window may only show YouTube Music and the steps of Google's sign-in.
const ALLOWED_PAGES = [
  HOME,
  'https://accounts.google.com/',
  'https://accounts.youtube.com/',
  'https://consent.google.com/',
  'https://consent.youtube.com/',
  'https://gds.google.com/',
  'https://myaccount.google.com/accounts/SetOSID',
  'https://myaccount.google.com/verification/',
  'https://www.youtube.com/signin',
];

// The only permissions YouTube Music gets. Everything else is refused.
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'fullscreen']);

// Icon sizes for 100%, 125%, 150% and 200% screen scaling.
const ICON_SIZES = [16, 20, 24, 32];

let win = null;
let playing = false;

function log(...args) {
  console.log('[dhun]', ...args);
}

// Leaves out the query string, which can hold sign-in tokens.
function short(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return u.protocol;
    return u.origin + u.pathname;
  } catch {
    return '(bad address)';
  }
}

function isAllowed(url) {
  try {
    const u = new URL(url);
    const page = u.origin + u.pathname;
    return ALLOWED_PAGES.some((start) => page.startsWith(start));
  } catch {
    return false;
  }
}

function isYouTubeMusic(url) {
  try {
    return new URL(url).origin === 'https://music.youtube.com';
  } catch {
    return false;
  }
}

function lockDown(ses) {
  ses.setPermissionRequestHandler((_contents, permission, callback, details) => {
    const ok = ALLOWED_PERMISSIONS.has(permission) && isYouTubeMusic(details.requestingUrl);
    if (!ok) log('refused permission', permission, short(details.requestingUrl));
    callback(ok);
  });
  ses.setPermissionCheckHandler((_contents, permission, requestingOrigin) =>
    ALLOWED_PERMISSIONS.has(permission) && isYouTubeMusic(requestingOrigin));
  ses.on('will-download', (event, item) => {
    event.preventDefault();
    log('refused download', short(item.getURL()));
  });
}

// Picks the icon that fits the screen scaling: white for a dark taskbar, black for a light one.
// Windows only uses one size of a taskbar button icon, so the size has to be right.
function icon(name) {
  const wanted = 16 * screen.getPrimaryDisplay().scaleFactor;
  const size = ICON_SIZES.find((s) => s >= wanted) ?? ICON_SIZES.at(-1);
  const color = nativeTheme.shouldUseDarkColorsForSystemIntegratedUI ? 'white' : 'black';
  const image = nativeImage.createFromPath(path.join(__dirname, 'icons', color, `${name}-${size}.png`));
  if (image.isEmpty()) log("can't load the icon", `${color}/${name}-${size}.png`);
  return image;
}

function press(name) {
  if (win) win.webContents.send('dhun:press', name);
}

function updateThumbar() {
  if (!win) return;
  const buttons = [
    { tooltip: 'Previous', icon: icon('previous'), click: () => press('previous') },
    playing
      ? { tooltip: 'Pause', icon: icon('pause'), click: () => press('playPause') }
      : { tooltip: 'Play', icon: icon('play'), click: () => press('playPause') },
    { tooltip: 'Next', icon: icon('next'), click: () => press('next') },
  ];
  if (!win.setThumbarButtons(buttons)) log("couldn't set the taskbar buttons");
}

function setPlaying(value) {
  if (value === playing) return;
  playing = value;
  log(playing ? 'playing' : 'paused');
  updateThumbar();
}

function onPlaying(event, value) {
  if (!win || event.sender !== win.webContents || typeof value !== 'boolean') return;
  if (isYouTubeMusic(event.senderFrame?.url)) setPlaying(value);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Dhun',
    icon: path.join(__dirname, 'icons', 'app.ico'),
    backgroundColor: '#030303',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  updateThumbar();
  win.on('page-title-updated', (event) => event.preventDefault());
  win.on('closed', () => {
    win = null;
  });

  const contents = win.webContents;
  contents.setWindowOpenHandler(({ url }) => {
    log('refused new window', short(url));
    return { action: 'deny' };
  });
  contents.on('will-navigate', (event) => {
    if (isAllowed(event.url)) return;
    event.preventDefault();
    log('refused page', short(event.url));
  });
  contents.on('will-redirect', (event) => {
    if (!event.isMainFrame || isAllowed(event.url)) return;
    event.preventDefault();
    log('refused redirect', short(event.url));
  });
  // A new page, or a page that stopped, has no music playing.
  contents.on('did-navigate', (_event, url) => {
    log('page', short(url));
    setPlaying(false);
  });
  contents.on('render-process-gone', (_event, details) => {
    log('page stopped:', details.reason);
    setPlaying(false);
  });
  // Pass on the page script's own messages, such as a missing button.
  contents.on('console-message', ({ message }) => {
    if (message.startsWith('[dhun]')) console.log(message);
  });

  win.loadURL(HOME).catch((err) => {
    // ERR_ABORTED only means another page load took over.
    if (err.code !== 'ERR_ABORTED') log('could not load', err.code || err.message);
  });
}

// Test runs keep their own profile, apart from the packaged app's.
if (!app.isPackaged && !app.commandLine.hasSwitch('user-data-dir')) {
  app.setPath('userData', path.join(app.getPath('appData'), 'Dhun-dev'));
}

// No menu, so none of Electron's menu shortcuts.
Menu.setApplicationMenu(null);

// Leave the keyboard's media keys to other apps.
app.commandLine.appendSwitch('disable-features', 'HardwareMediaKeyHandling');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.whenReady().then(() => {
    lockDown(session.defaultSession);
    ipcMain.on('dhun:playing', onPlaying);
    nativeTheme.on('updated', updateThumbar);
    createWindow();
  });
}
