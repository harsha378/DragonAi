const path = require("node:path");
const { app, BrowserWindow, desktopCapturer, globalShortcut, session, shell } = require("electron");

// The website this app opens. Set "dragonUrl" in package.json before building a release.
const APP_URL = (!app.isPackaged && process.env.DRAGON_APP_URL) || require("./package.json").dragonUrl;
const APP_ORIGIN = new URL(APP_URL).origin;
const PANEL_NAME = "dragon-answers";
const TOGGLE_SHORTCUT = "Control+Shift+H";

let mainWindow = null;
let panelWindow = null;

const isOurs = (url) => {
  try {
    return new URL(url).origin === APP_ORIGIN;
  } catch {
    return false;
  }
};
const openInBrowser = (url) => {
  if (/^https?:\/\//.test(url)) void shell.openExternal(url);
};

function setUpPermissions() {
  const allowed = new Set(["media", "display-capture", "clipboard-sanitized-write"]);
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, permission, done, details) => done(allowed.has(permission) && isOurs(details.requestingUrl)));
  ses.setPermissionCheckHandler((_wc, permission, origin) => allowed.has(permission) && isOurs(origin));

  // "Meeting audio": hear what this PC plays, from any meeting app, without a share picker.
  ses.setDisplayMediaRequestHandler(async (request, done) => {
    if (!isOurs(request.securityOrigin)) return done({});
    try {
      const [screen] = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: 0, height: 0 } });
      done(screen ? { video: screen, audio: "loopback" } : {});
    } catch {
      done({});
    }
  });
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 640,
    minWidth: 360,
    minHeight: 400,
    resizable: true,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false, // keep answering while the meeting is in front
    },
  });
  // Never captured by screen sharing or recordings: only the person at this PC sees Dragon, toggle included.
  mainWindow.setContentProtection(true);
  const wc = mainWindow.webContents;

  wc.setWindowOpenHandler(({ url, frameName }) => {
    if (frameName === PANEL_NAME && url === "about:blank") {
      return {
        action: "allow",
        overrideBrowserWindowOptions: { width: 420, height: 560, minWidth: 280, minHeight: 200, alwaysOnTop: true, autoHideMenuBar: true, title: "Dragon answers" },
      };
    }
    openInBrowser(url);
    return { action: "deny" };
  });
  wc.on("did-create-window", (win) => {
    panelWindow = win;
    win.setContentProtection(true);
    win.setAlwaysOnTop(true, "screen-saver"); // stay above full-screen meetings
    win.on("closed", () => (panelWindow = null));
  });
  wc.on("will-navigate", (event, url) => {
    if (isOurs(url)) return;
    event.preventDefault();
    openInBrowser(url);
  });

  let retry;
  wc.on("did-fail-load", (_e, code, _desc, _url, isMainFrame) => {
    if (!isMainFrame || code === -3) return; // -3: replaced by another navigation
    void mainWindow.loadFile(path.join(__dirname, "offline.html"));
    clearTimeout(retry);
    retry = setTimeout(() => mainWindow?.loadURL(`${APP_ORIGIN}/live`).catch(() => {}), 5000);
  });
  mainWindow.on("closed", () => {
    clearTimeout(retry);
    mainWindow = null;
    panelWindow?.close();
  });
  mainWindow.loadURL(`${APP_ORIGIN}/live`).catch(() => {});
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (mainWindow?.isMinimized()) mainWindow.restore();
    mainWindow?.focus();
  });
  app.whenReady().then(() => {
    setUpPermissions();
    createWindow();
    // Works while the meeting has focus, unlike shortcuts inside the page.
    globalShortcut.register(TOGGLE_SHORTCUT, () => {
      if (!panelWindow) return;
      if (panelWindow.isVisible()) panelWindow.hide();
      else panelWindow.showInactive();
    });
  });
  app.on("will-quit", () => globalShortcut.unregisterAll());
  app.on("window-all-closed", () => app.quit());
}
