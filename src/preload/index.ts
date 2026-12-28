import { contextBridge, ipcRenderer as ipc } from "electron";
import type { API } from "../shared";
const api: API = {
  marks: (id, change) => ipc.invoke("marks", id, change),
  preview: (t) => ipc.invoke("preview", t),
  generate: (key) => ipc.invoke("generate", key),
  cancel: () => ipc.send("cancel"),
  configure: (p) => ipc.sendSync("configure", p),
  list: () => ipc.invoke("list"),
  select: () => ipc.invoke("select"),
  read: (id) => ipc.invoke("read", id),
  remove: (id) => ipc.invoke("remove", id),
  save: (...args) => ipc.sendSync("save", ...args),
};
contextBridge.exposeInMainWorld("library", api);
