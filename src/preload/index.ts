import { contextBridge, ipcRenderer as ipc } from "electron";
import type { API } from "../shared";
const api: API = {
  configure: (p) => ipc.sendSync("configure", p),
  list: () => ipc.invoke("list"),
  select: () => ipc.invoke("select"),
  read: (id) => ipc.invoke("read", id),
  remove: (id) => ipc.invoke("remove", id),
  save: (...args) => ipc.sendSync("save", ...args),
};
contextBridge.exposeInMainWorld("library", api);
