import { contextBridge, ipcRenderer } from "electron";

const api = {
  openWorkspace: () => ipcRenderer.invoke("workspace:open"),
  getWorkspace: () => ipcRenderer.invoke("workspace:get"),
  readFile: (path: string) => ipcRenderer.invoke("workspace:read", path),
  saveFile: (path: string, content: string) => ipcRenderer.invoke("workspace:save", path, content),
  createFile: (path: string) => ipcRenderer.invoke("workspace:create-file", path),
  runTerminal: (command: string, args: string[]) => ipcRenderer.invoke("terminal:run", command, args),
  getSettings: () => ipcRenderer.invoke("settings:get"),
  saveProvider: (provider: Record<string, unknown>) => ipcRenderer.invoke("settings:save-provider", provider),
  saveProviderKey: (providerId: string, key: string) => ipcRenderer.invoke("secrets:set-provider-key", providerId, key),
  hasProviderKey: (providerId: string) => ipcRenderer.invoke("secrets:has-provider-key", providerId),
  refreshModels: () => ipcRenderer.invoke("models:refresh"),
  sendChat: (messages: Array<{ role: "system" | "user" | "assistant"; content: string }>, thinking: string) =>
    ipcRenderer.invoke("chat:send", messages, thinking),
  generateMedia: (request: Record<string, unknown>) => ipcRenderer.invoke("creative:generate", request),
  transcribeAudio: (name: string, bytes: ArrayBuffer, modelId: string) => ipcRenderer.invoke("creative:transcribe", name, bytes, modelId),
  startRealtime: (modelId: string) => ipcRenderer.invoke("realtime:start", modelId),
  sendRealtime: (event: Record<string, unknown>) => ipcRenderer.invoke("realtime:send", event),
  stopRealtime: () => ipcRenderer.invoke("realtime:stop"),
  openOutput: (path: string) => ipcRenderer.invoke("creative:open-output", path),
  onRealtimeMessage: (callback: (message: string) => void) => {
    const handler = (_event: Electron.IpcRendererEvent, message: string) => callback(message);
    ipcRenderer.on("realtime:message", handler);
    return () => ipcRenderer.removeListener("realtime:message", handler);
  }
};

contextBridge.exposeInMainWorld("mastergravity", api);
