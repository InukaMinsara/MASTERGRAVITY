import { app, BrowserWindow, ipcMain, shell } from "electron";
import { execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { join, relative, resolve, sep } from "node:path";
import { promisify } from "node:util";
import WebSocket from "ws";
import type { ProviderConfig, ChatMessage, ThinkingEffort } from "../../../../packages/model-hub/src/types";
import { createDefaultModelHub } from "../../../../packages/model-hub/src/create-model-hub";
import { DEFAULT_PROVIDERS } from "../../../../packages/model-hub/src/default-providers";
import { DesktopSecretStore } from "./secret-store";
import { SettingsStore, type DesktopSettings } from "./settings-store";
import { WorkspaceService } from "./workspace";

const execFileAsync = promisify(execFile);
const secrets = new DesktopSecretStore();
const settingsStore = new SettingsStore();
const workspace = new WorkspaceService();
let settings: DesktopSettings | null = null;
let hub: ReturnType<typeof createDefaultModelHub> | null = null;
let realtime: WebSocket | null = null;
let activeWindow: BrowserWindow | null = null;
let handlersRegistered = false;

const providerSecretRefs: Record<string, string> = {
  openrouter: "mastergravity.openrouter.api-key",
  groq: "mastergravity.groq.api-key",
  nvidia: "mastergravity.nvidia.api-key",
  pollinations: "mastergravity.pollinations.api-key",
  gemini: "mastergravity.gemini.api-key"
};

async function getHub() {
  if (!settings) settings = await settingsStore.load();
  if (!hub) hub = createDefaultModelHub(secrets, settings.providers);
  return hub;
}
function requireWorkspace(): string {
  const root = workspace.getRoot();
  if (!root) throw new Error("Open a workspace before using this feature.");
  return root;
}
function safeOutputPath(input: string): string {
  const outputRoot = join(app.getPath("downloads"), "MASTERGRAVITY");
  const target = resolve(input);
  const rel = relative(outputRoot, target);
  if (rel === ".." || rel.startsWith(".." + sep)) throw new Error("File is outside the MASTERGRAVITY output folder.");
  return target;
}
async function saveMedia(data: ArrayBuffer, contentType: string, name: string, modelId: string, provider: string, preview = false) {
  const outputRoot = join(app.getPath("downloads"), "MASTERGRAVITY");
  await mkdir(outputRoot, { recursive: true });
  const extension = contentType.includes("video") ? ".mp4"
    : contentType.includes("audio") ? ".mp3"
    : contentType.includes("gltf") || contentType.includes("glb") ? ".glb"
    : contentType.includes("jpeg") ? ".jpg"
    : contentType.includes("png") ? ".png" : ".bin";
  const safeName = name.replace(/[^a-zA-Z0-9-_]+/g, "-").replace(/^-|-$/g, "").slice(0, 54) || "generated";
  const filename = safeName + "-" + new Date().toISOString().replace(/[:.]/g, "-") + extension;
  const path = join(outputRoot, filename);
  const buffer = Buffer.from(data);
  await writeFile(path, buffer);
  const result: { success: true; path: string; filename: string; contentType: string; size: number; modelId: string; provider: string; previewDataUrl?: string } = {
    success: true, path, filename, contentType, size: buffer.byteLength, modelId, provider
  };
  if (preview && buffer.byteLength <= 8_000_000) result.previewDataUrl = "data:" + contentType + ";base64," + buffer.toString("base64");
  return result;
}

export function registerIpcHandlers(window: BrowserWindow): void {
  activeWindow = window;
  if (handlersRegistered) return;
  handlersRegistered = true;

  ipcMain.handle("workspace:open", async () => {
    if (!activeWindow || activeWindow.isDestroyed()) throw new Error("The desktop window is unavailable.");
    return workspace.open(activeWindow);
  });
  ipcMain.handle("workspace:get", async () => {
    const root = workspace.getRoot();
    return root ? { root, tree: await workspace.listTree() } : null;
  });
  ipcMain.handle("workspace:read", async (_event, path: string) => workspace.read(path));
  ipcMain.handle("workspace:save", async (_event, path: string, content: string) => {
    await workspace.save(path, content);
    return { success: true as const };
  });
  ipcMain.handle("workspace:create-file", async (_event, path: string) => {
    await workspace.createFile(path);
    return { success: true as const, tree: await workspace.listTree() };
  });

  ipcMain.handle("terminal:run", async (_event, command: string, args: string[]) => {
    requireWorkspace();
    const allowed = new Set(["npm", "pnpm", "node", "git", "python", "python3", "pytest", "npx"]);
    if (!allowed.has(command) || !Array.isArray(args) || args.length > 80 || args.some(arg => typeof arg !== "string" || arg.length > 2000)) {
      throw new Error("Command is not allowed by the integrated terminal policy.");
    }
    try {
      const result = await execFileAsync(command, args, {
        cwd: requireWorkspace(), windowsHide: true, timeout: 120_000, maxBuffer: 4 * 1024 * 1024
      });
      return { code: 0, stdout: String(result.stdout ?? ""), stderr: String(result.stderr ?? "") };
    } catch (error) {
      const failure = error as NodeJS.ErrnoException & { stdout?: string | Buffer; stderr?: string | Buffer; code?: string | number };
      return {
        code: typeof failure.code === "number" ? failure.code : null,
        stdout: String(failure.stdout ?? ""),
        stderr: String(failure.stderr ?? failure.message ?? "Command failed.")
      };
    }
  });

  ipcMain.handle("settings:get", async () => {
    if (!settings) settings = await settingsStore.load();
    return settings;
  });
  ipcMain.handle("settings:save-provider", async (_event, input: Record<string, unknown>) => {
    if (!settings) settings = await settingsStore.load();
    const id = String(input.id ?? "");
    if (!DEFAULT_PROVIDERS.some(provider => provider.id === id)) throw new Error("Unknown provider.");
    const current = settings.providers.find(provider => provider.id === id);
    if (!current) throw new Error("Provider configuration is missing.");
    const next: ProviderConfig = {
      ...current,
      enabled: Boolean(input.enabled),
      ...(id === "groq" || id === "gemini" || id === "nvidia"
        ? { freeTierConfirmed: Boolean(input.freeTierConfirmed) } : {}),
      ...(input.limits && typeof input.limits === "object" ? {
        limits: {
          requestsPerMinute: Math.max(1, Math.min(20, Number((input.limits as Record<string, unknown>).requestsPerMinute) || 1)),
          requestsPerDay: Math.max(1, Math.min(2000, Number((input.limits as Record<string, unknown>).requestsPerDay) || 1))
        }
      } : {})
    };
    settings.providers = settings.providers.map(provider => provider.id === id ? next : provider);
    await settingsStore.save(settings);
    hub = null;
    return next;
  });

  ipcMain.handle("secrets:set-provider-key", async (_event, providerId: string, key: string) => {
    const reference = providerSecretRefs[providerId];
    if (!reference || typeof key !== "string" || key.trim().length < 8) throw new Error("Enter a valid API key.");
    await secrets.setSecret(reference, key.trim());
    hub = null;
    return { success: true as const };
  });
  ipcMain.handle("secrets:has-provider-key", async (_event, providerId: string) => {
    const reference = providerSecretRefs[providerId];
    return reference ? secrets.hasSecret(reference) : false;
  });

  ipcMain.handle("models:refresh", async () => {
    const currentHub = await getHub();
    const [textResult, creativeResult] = await Promise.all([
      currentHub.registry.refresh(), currentHub.creativeCatalog.discoverAll()
    ]);
    return {
      models: currentHub.registry.getFreeModels(),
      issues: textResult.issues,
      creativeModels: creativeResult.models,
      creativeIssues: creativeResult.issues
    };
  });

  ipcMain.handle("chat:send", async (_event, messages: ChatMessage[], thinking: string) => {
    const currentHub = await getHub();
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 80) throw new Error("Invalid conversation payload.");
    const effort = (["low", "medium", "high", "max"].includes(thinking) ? thinking : "high") as ThinkingEffort;
    const result = await currentHub.executor.execute("coder", { messages, reasoningEffort: effort, maxTokens: 4096 });
    return { content: result.content, modelId: result.modelId, providerId: result.providerId, toolCalls: result.toolCalls };
  });

  ipcMain.handle("creative:generate", async (_event, request: Record<string, unknown>) => {
    const currentHub = await getHub();
    const modality = String(request.modality ?? "");
    const prompt = String(request.prompt ?? "");
    const modelId = String(request.modelId ?? "");
    if (prompt.length > 20_000) throw new Error("Prompt is too long.");
    if (modality === "embedding") {
      const result = await currentHub.embeddings.embed(prompt);
      const payload = result.result as { embeddings?: number[][]; data?: Array<{ embedding?: number[] }> };
      const vector = payload?.embeddings?.[0] ?? payload?.data?.[0]?.embedding;
      return { success: true as const, embedding: { provider: result.provider, modelId: result.modelId, dimensions: vector?.length ?? 0, preview: vector?.slice(0, 12) ?? [] }, modelId: result.modelId, provider: result.provider };
    }
    if (modality === "image") {
      const result = await currentHub.media.generateImage(prompt, modelId || "black-forest-labs/flux.1-schnell",
        Math.max(512, Math.min(1536, Number(request.width) || 1024)),
        Math.max(512, Math.min(1536, Number(request.height) || 1024)));
      return saveMedia(result.data, result.contentType, "image", modelId || "black-forest-labs/flux.1-schnell", "Pollinations", true);
    }
    if (modality === "video") {
      if (modelId === "nvidia/cosmos3-nano") {
        const result = await currentHub.cosmosVideo.generateVideo(prompt, {
          resolution: (String(request.resolution || "480_16_9") as "480_16_9"),
          numFrames: Math.max(25, Math.min(197, Number(request.numFrames) || 25)),
          fps: Math.max(1, Math.min(60, Number(request.fps) || 24))
        });
        return saveMedia(result.data, result.contentType, "cosmos3-nano-video", result.modelId, "NVIDIA");
      }
      const result = await currentHub.media.generateVideo(prompt, modelId, Math.max(1, Math.min(20, Number(request.durationSeconds) || 5)));
      return saveMedia(result.data, result.contentType, "video", modelId, "Pollinations");
    }
    if (modality === "3d") {
      const imageUrl = String(request.imageUrl ?? "");
      const result = await currentHub.media.generate3dFromImage(imageUrl, modelId || "sandflow/sand3d-instant-v1");
      return saveMedia(result.data, result.contentType, "3d-model", modelId || "sandflow/sand3d-instant-v1", "Pollinations");
    }
    if (modality === "audio") {
      const result = await currentHub.media.generateAudio(prompt, modelId, request.voice ? String(request.voice) : undefined);
      return saveMedia(result.data, result.contentType, "audio", modelId, "Pollinations");
    }
    throw new Error("Unsupported creative modality.");
  });

  ipcMain.handle("creative:transcribe", async (_event, name: string, bytes: ArrayBuffer, modelId: string) => {
    const currentHub = await getHub();
    return currentHub.media.transcribeAudio(new Blob([bytes]), name, modelId);
  });
  ipcMain.handle("creative:open-output", async (_event, path: string) => {
    const target = safeOutputPath(path);
    const message = await shell.openPath(target);
    if (message) throw new Error(message);
    return { success: true as const };
  });

  ipcMain.handle("realtime:start", async (_event, modelId: string) => {
    const currentHub = await getHub();
    if (realtime) realtime.close();
    const config = await currentHub.media.buildRealtimeSession(modelId);
    const socket = new WebSocket(config.url, { headers: config.headers });
    realtime = socket;
    await new Promise<void>((resolveOpen, reject) => {
      const timer = setTimeout(() => reject(new Error("Realtime connection timed out.")), 20_000);
      socket.once("open", () => { clearTimeout(timer); resolveOpen(); });
      socket.once("error", error => { clearTimeout(timer); reject(error); });
    });
    socket.on("message", data => {
      if (activeWindow && !activeWindow.isDestroyed()) activeWindow.webContents.send("realtime:message", data.toString());
    });
    socket.on("close", () => { if (realtime === socket) realtime = null; });
    return { connected: true as const, modelId };
  });
  ipcMain.handle("realtime:send", async (_event, event: Record<string, unknown>) => {
    if (!realtime || realtime.readyState !== WebSocket.OPEN) throw new Error("Realtime session is not connected.");
    realtime.send(JSON.stringify(event));
    return { sent: true as const };
  });
  ipcMain.handle("realtime:stop", async () => {
    if (realtime) realtime.close();
    realtime = null;
    return { stopped: true as const };
  });
}