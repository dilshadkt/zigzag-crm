const { app, BrowserWindow, shell, nativeTheme, session, desktopCapturer } = require("electron");
const path = require("node:path");

const isDev = !app.isPackaged;
const devServerURL = process.env.VITE_DEV_SERVER_URL || "http://localhost:5173";
const preloadPath = path.join(__dirname, "preload.cjs");
const productionIndex = path.join(__dirname, "..", "dist", "index.html");

/**
 * Create the main application window.
 */
function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 640,
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#0F172A" : "#ffffff",
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      sandbox: true,
      devTools: true,
    },
  });

  win.once("ready-to-show", () => {
    win.show();
  });

  if (isDev) {
    win.loadURL(devServerURL);
    win.webContents.openDevTools({ mode: "detach" });
  } else {
    win.loadFile(productionIndex);
  }

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });
}

app.whenReady().then(() => {
  if (process.platform === "win32") {
    app.setAppUserModelId("com.dooura.crm");
  }

  // Notifications, and the microphone (Support voice notes and narrated
  // screen recordings). The camera stays blocked.
  session.defaultSession.setPermissionRequestHandler(
    (_webContents, permission, callback, details) => {
      if (permission === "notifications") return callback(true);
      if (permission === "media") {
        const types = details?.mediaTypes || [];
        return callback(types.length > 0 && types.every((type) => type === "audio"));
      }
      callback(false);
    }
  );

  // Support "Record screen" / screenshot: share this app's own window
  session.defaultSession.setDisplayMediaRequestHandler((_request, callback) => {
    const win = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows()[0];
    desktopCapturer
      .getSources({ types: ["window"] })
      .then((sources) => {
        const own = win && sources.find((source) => source.id === win.getMediaSourceId());
        callback(own ? { video: own } : {});
      })
      .catch(() => callback({}));
  });

  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
