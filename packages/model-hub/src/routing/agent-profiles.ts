import type { AgentProfile, AgentRole } from "../types";
export const DEFAULT_AGENT_PROFILES: Record<AgentRole, AgentProfile> = {
  architect: { role: "architect", label: "Architect", requiredCapabilities: {}, preferredProviderKinds: ["openrouter", "groq", "gemini", "ollama", "lmstudio"], minimumContextWindow: 64_000 },
  planner: { role: "planner", label: "Planner", requiredCapabilities: {}, preferredProviderKinds: ["openrouter", "groq", "gemini", "ollama", "lmstudio"], minimumContextWindow: 32_000 },
  coder: { role: "coder", label: "Coding Agent", requiredCapabilities: { tools: true }, preferredProviderKinds: ["openrouter", "groq", "lmstudio", "ollama"], minimumContextWindow: 32_000 },
  debugger: { role: "debugger", label: "Debug Agent", requiredCapabilities: { tools: true }, preferredProviderKinds: ["openrouter", "groq", "lmstudio", "ollama"], minimumContextWindow: 16_000 },
  tester: { role: "tester", label: "Testing Agent", requiredCapabilities: {}, preferredProviderKinds: ["openrouter", "groq", "ollama", "lmstudio"], minimumContextWindow: 16_000 },
  reviewer: { role: "reviewer", label: "Review Agent", requiredCapabilities: {}, preferredProviderKinds: ["openrouter", "groq", "gemini", "ollama", "lmstudio"], minimumContextWindow: 32_000 },
  vision: { role: "vision", label: "Vision Agent", requiredCapabilities: { vision: true }, preferredProviderKinds: ["openrouter", "groq", "gemini"], minimumContextWindow: 16_000 },
  fast: { role: "fast", label: "Fast Task Agent", requiredCapabilities: {}, preferredProviderKinds: ["groq", "openrouter", "ollama", "lmstudio"], minimumContextWindow: 8_000 }
};