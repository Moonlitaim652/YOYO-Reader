import { app, BrowserWindow, ipcMain, dialog } from "electron";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { Library } from "./library";
import { Assistant } from "./assistant";
app.setName("YOYO 阅读");
if (!app.commandLine.hasSwitch("user-data-dir")) {
  const data = "D:/YOYO阅读数据";
  try {
    mkdirSync(data, { recursive: true });
    app.setPath("userData", data);
    app.setPath("sessionData", data);
  } catch {
    dialog.showErrorBox("YOYO 阅读", "无法创建 D 盘书库，请检查磁盘是否可用。");
    app.exit(1);
  }
}
app.whenReady().then(() => {
  const lib = new Library(join(app.getPath("userData"), "books"));
  const win = new BrowserWindow({
    icon: join(
      app.isPackaged ? process.resourcesPath : app.getAppPath(),
      "build",
      "yoyo.ico",
    ),
    width: 1080,
    height: 760,
    minWidth: 620,
    minHeight: 480,
    title: "YOYO 阅读",
    autoHideMenuBar: true,
    backgroundColor: "#faf9f5",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  win.removeMenu();
  const ai = new Assistant((id) => lib.read(id));
  const trusted = (e: Electron.IpcMainInvokeEvent | Electron.IpcMainEvent) =>
    e.sender === win.webContents && e.senderFrame === win.webContents.mainFrame;
  ipcMain.handle("marks", (e, id, change) =>
    trusted(e) ? lib.marks(id, change) : [],
  );
  ipcMain.handle("preview", (e, t) =>
    trusted(e) ? ai.preview(t) : "请求已拒绝",
  );
  ipcMain.handle("generate", (e, key) =>
    trusted(e) ? ai.generate(key) : { error: "请求已拒绝" },
  );
  ipcMain.on("cancel", (e) => {
    if (trusted(e)) ai.cancel();
  });
  win.webContents.on("did-start-navigation", () => ai.cancel());
  win.on("closed", () => ai.cancel());
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  win.webContents.on("will-navigate", (e) => e.preventDefault());
  ipcMain.handle("list", () => lib.list());
  ipcMain.on("configure", (e, p) => {
    try {
      e.returnValue = lib.configure(p);
    } catch {
      e.returnValue = false;
    }
  });
  ipcMain.handle("select", async () => {
    const result = await dialog.showOpenDialog(win, {
      properties: ["openFile"],
      filters: [{ name: "TXT 文本", extensions: ["txt"] }],
    });
    if (!result.canceled) lib.add(result.filePaths[0]);
  });
  ipcMain.handle("read", (_, id) => lib.read(id));
  ipcMain.handle("remove", (_, id) => lib.remove(id));
  ipcMain.on("save", (e, ...args: [string, number, number]) => {
    try {
      e.returnValue = lib.save(...args);
    } catch {
      e.returnValue = false;
    }
  });
  app.on("will-quit", () => lib.db.close());
  if (!app.isPackaged && process.env.ELECTRON_RENDERER_URL)
    win.loadURL(process.env.ELECTRON_RENDERER_URL);
  else win.loadFile(join(__dirname, "../renderer/index.html"));
});
app.on("window-all-closed", () => app.quit());
