import type { ProviderConfig } from "./types";
/**
 * All cloud providers start disabled until a user adds an API key and checks the account's
 * free-tier/billing state. Pollinations is only eligible when its live /models?free=true
 * catalog confirms the exact model is zero-price and Quest-eligible.
 */
export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  { id: "openrouter", kind: "openrouter", enabled: false, baseUrl: "https://openrouter.ai/api/v1", apiKeyRef: "mastergravity.openrouter.api-key", priority: 40 },
  { id: "groq", kind: "groq", enabled: false, baseUrl: "https://api.groq.com/openai/v1", apiKeyRef: "mastergravity.groq.api-key", freeTierConfirmed: false, limits: { requestsPerMinute: 10, requestsPerDay: 100 }, priority: 30 },
  { id: "nvidia", kind: "nvidia", enabled: false, baseUrl: "https://integrate.api.nvidia.com/v1", apiKeyRef: "mastergravity.nvidia.api-key", freeTierConfirmed: false, limits: { requestsPerMinute: 5, requestsPerDay: 50 }, priority: 25 },
  { id: "pollinations", kind: "pollinations", enabled: false, baseUrl: "https://gen.pollinations.ai/v1", apiKeyRef: "mastergravity.pollinations.api-key", limits: { requestsPerMinute: 20, requestsPerDay: 2000 }, priority: 20 },
  { id: "gemini", kind: "gemini", enabled: false, baseUrl: "https://generativelanguage.googleapis.com/v1beta", apiKeyRef: "mastergravity.gemini.api-key", freeTierConfirmed: false, limits: { requestsPerMinute: 5, requestsPerDay: 50 }, priority: 12 },
  { id: "ollama-local", kind: "ollama", enabled: false, baseUrl: "http://127.0.0.1:11434", priority: 10 },
  { id: "lmstudio-local", kind: "lmstudio", enabled: false, baseUrl: "http://127.0.0.1:1234/v1", priority: 8 }
];
