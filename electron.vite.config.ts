import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const rendererRoot = resolve(root, "apps/desktop/src/renderer");

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(root, "apps/desktop/src/main/index.ts") }
      }
    }
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve(root, "apps/desktop/src/preload/index.ts") },
        output: {
          format: "cjs",
          entryFileNames: "[name].cjs"
        }
      }
    }
  },
  renderer: {
    root: rendererRoot,
    plugins: [react()],
    resolve: {
      alias: { "@renderer": resolve(rendererRoot, "src") }
    },
    build: {
      rollupOptions: {
        input: { index: resolve(rendererRoot, "index.html") }
      }
    }
  }
});