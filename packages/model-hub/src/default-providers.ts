import type { ProviderConfig } from "./types";
/** All providers start disabled. Add credentials only to the OS credential vault. */
export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  { id: "openrouter", kind: "openrouter", enabled: false, baseUrl: "https://openrouter.ai/api/v1", apiKeyRef: "mastergravity.openrouter.api-key", priority: 20 },
  { id: "groq", kind: "groq", enabled: false, baseUrl: "https://api.groq.com/openai/v1", apiKeyRef: "mastergravity.groq.api-key", freeTierConfirmed: false, priority: 15 },
  { id: "gemini", kind: "gemini", enabled: false, baseUrl: "https://generativelanguage.googleapis.com/v1beta", apiKeyRef: "mastergravity.gemini.api-key", freeTierConfirmed: false, priority: 12 },
  { id: "ollama-local", kind: "ollama", enabled: false, baseUrl: "http://127.0.0.1:11434", priority: 10 },
  { id: "lmstudio-local", kind: "lmstudio", enabled: false, baseUrl: "http://127.0.0.1:1234/v1", priority: 8 }
];