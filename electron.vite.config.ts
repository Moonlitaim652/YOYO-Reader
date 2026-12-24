import { defineConfig } from "electron-vite";
export default defineConfig({
  main: { build: { externalizeDeps: false } },
  preload: {},
  renderer: {},
});
