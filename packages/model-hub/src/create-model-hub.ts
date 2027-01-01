import type {ProviderConfig,SecretStore} from "./types";
import {DEFAULT_PROVIDERS} from "./default-providers";
import {OpenRouterAdapter} from "./providers/openrouter";
import {OpenAICompatibleAdapter} from "./providers/openai-compatible";
import {GeminiAdapter} from "./providers/gemini";
import {OllamaAdapter} from "./providers/ollama";
import {ModelRegistry} from "./registry/model-registry";
import {IntelligentRouter} from "./routing/intelligent-router";
import {AgentAssignmentManager} from "./agents/assignments";
import {DEFAULT_AGENT_ASSIGNMENTS} from "./routing/agent-assignments";
import {FallbackExecutor} from "./fallback/fallback-executor";
import {InMemoryQuotaGuard,type QuotaGuard} from "./security/quota-guard";
import {PollinationsCatalog} from "./creative/pollinations-catalog";
import {PollinationsMediaClient} from "./creative/pollinations-media-client";
import {NvidiaCosmosNanoClient} from "./creative/nvidia-cosmos-nano-client";
import {EmbeddingService} from "./creative/embedding-service";
import {AgentOrchestrator} from "./agents/orchestrator";
export function createDefaultModelHub(secrets:SecretStore,configs:ProviderConfig[]=DEFAULT_PROVIDERS,quotaGuard:QuotaGuard=new InMemoryQuotaGuard()){
  const adapters=configs.map(config=>{
    switch(config.kind){
      case "openrouter":return new OpenRouterAdapter(config,secrets);
      case "groq":case "nvidia":case "pollinations":case "lmstudio":return new OpenAICompatibleAdapter(config,secrets);
      case "gemini":return new GeminiAdapter(config,secrets);
      case "ollama":return new OllamaAdapter(config,secrets);
    }
  });
  const registry=new ModelRegistry(adapters),router=new IntelligentRouter(registry);
  const assignments=new AgentAssignmentManager(DEFAULT_AGENT_ASSIGNMENTS);
  const quota=quotaGuard;
  const executor=new FallbackExecutor(registry,router,quota,assignments);
  const creativeCatalog=new PollinationsCatalog(secrets);
  const media=new PollinationsMediaClient(secrets,creativeCatalog,quota);
  const nvidiaProvider=configs.find(config=>config.id==="nvidia")??DEFAULT_PROVIDERS.find(config=>config.id==="nvidia")!;
  const cosmosVideo=new NvidiaCosmosNanoClient(secrets,nvidiaProvider,quota);
  const embeddings=new EmbeddingService(creativeCatalog,media);
  const orchestrator=new AgentOrchestrator(executor);
  return {registry,router,assignments,executor,orchestrator,quota,creativeCatalog,media,cosmosVideo,embeddings,adapters};
}