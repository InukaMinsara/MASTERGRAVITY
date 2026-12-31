import type { AgentAssignment } from "../types";
/**
 * GLM-5.3 is the explicit primary for chat and coding. Fallbacks are considered
 * only when they appear in the provider's live free catalogue / confirmed free plan.
 */
export const DEFAULT_AGENT_ASSIGNMENTS: AgentAssignment[] = [
  { role: "architect", primaryModelId: "z-ai/glm-5.3:free", fallbackModelIds: ["recursive/flint-v1.1:free", "nvidia/nemotron-3.5-super-vl:free", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"], preferredProviderIds: ["openrouter","nvidia","groq"], reasoningEffort: "high" },
  { role: "planner", primaryModelId: "z-ai/glm-5.3:free", fallbackModelIds: ["nvidia/nemotron-3.5-super-vl:free", "recursive/flint-v1.1:free", "openai/gpt-oss-120b"], preferredProviderIds: ["openrouter","nvidia","groq"], reasoningEffort: "high" },
  { role: "coder", primaryModelId: "z-ai/glm-5.3:free", fallbackModelIds: ["recursive/flint-v1.1:free", "qwen/qwen3.8-27b", "openai/gpt-oss-120b"], preferredProviderIds: ["openrouter","groq"], reasoningEffort: "high" },
  { role: "debugger", primaryModelId: "z-ai/glm-5.3:free", fallbackModelIds: ["recursive/flint-v1.1:free", "openai/gpt-oss-20b", "qwen/qwen3.8-27b"], preferredProviderIds: ["openrouter","groq"], reasoningEffort: "medium" },
  { role: "tester", primaryModelId: "z-ai/glm-5.3:free", fallbackModelIds: ["openai/gpt-oss-20b", "qwen/qwen3.8-27b"], preferredProviderIds: ["openrouter","groq"], reasoningEffort: "medium" },
  { role: "reviewer", primaryModelId: "z-ai/glm-5.3:free", fallbackModelIds: ["nvidia/nemotron-3.5-super-vl:free", "openai/gpt-oss-120b", "recursive/flint-v1.1:free"], preferredProviderIds: ["openrouter","nvidia","groq"], reasoningEffort: "high" },
  { role: "vision", primaryModelId: "nvidia/nemotron-3.5-super-vl:free", fallbackModelIds: ["z-ai/glm-5.3:free"], preferredProviderIds: ["nvidia","openrouter"], reasoningEffort: "high" },
  { role: "fast", primaryModelId: "openai/gpt-oss-20b", fallbackModelIds: ["qwen/qwen3.8-27b", "z-ai/glm-5.3:free"], preferredProviderIds: ["groq","pollinations","openrouter"], reasoningEffort: "low" }
];