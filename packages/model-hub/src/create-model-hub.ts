import type { ProviderConfig, SecretStore } from "./types";
import { DEFAULT_PROVIDERS } from "./default-providers";
import { OpenRouterAdapter } from "./providers/openrouter";
import { OpenAICompatibleAdapter } from "./providers/openai-compatible";
import { GeminiAdapter } from "./providers/gemini";
import { OllamaAdapter } from "./providers/ollama";
import { ModelRegistry } from "./registry/model-registry";
import { IntelligentRouter } from "./routing/intelligent-router";
import { AgentAssignmentManager } from "./agents/assignments";
import { FallbackExecutor } from "./fallback/fallback-executor";

export function createDefaultModelHub(secrets: SecretStore, configs: ProviderConfig[] = DEFAULT_PROVIDERS) {
  const adapters = configs.map((config) => {
    switch (config.kind) {
      case "openrouter": return new OpenRouterAdapter(config, secrets);
      case "groq":
      case "lmstudio": return new OpenAICompatibleAdapter(config, secrets);
      case "gemini": return new GeminiAdapter(config, secrets);
      case "ollama": return new OllamaAdapter(config, secrets);
    }
  });
  const registry = new ModelRegistry(adapters);
  const router = new IntelligentRouter(registry);
  const assignments = new AgentAssignmentManager();
  const executor = new FallbackExecutor(registry, router);
  return { registry, router, assignments, executor, adapters };
}