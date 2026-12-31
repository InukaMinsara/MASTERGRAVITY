import type { DiscoveryIssue, DiscoveryResult, ModelRecord, ProviderAdapter, ProviderConfig } from "../types";
import { isFreeOnlyEligible } from "../security/free-only";

export class ModelRegistry {
  private readonly models = new Map<string, ModelRecord>();
  private readonly adapters = new Map<string, ProviderAdapter>();
  constructor(adapters: ProviderAdapter[]) {
    for (const adapter of adapters) {
      if (this.adapters.has(adapter.config.id)) throw new Error("Duplicate provider ID: " + adapter.config.id);
      this.adapters.set(adapter.config.id, adapter);
    }
  }
  getProviderConfig(id: string): ProviderConfig | undefined { return this.adapters.get(id)?.config; }
  getAdapter(id: string): ProviderAdapter | undefined { return this.adapters.get(id); }
  getModels(): ModelRecord[] { return [...this.models.values()]; }
  getFreeModels(): ModelRecord[] {
    return this.getModels().filter((model) => {
      const provider = this.getProviderConfig(model.providerId);
      return provider ? isFreeOnlyEligible(model, provider) : false;
    });
  }
  getModel(providerId: string, modelId: string): ModelRecord | undefined { return this.models.get(providerId + "::" + modelId); }
  async refresh(): Promise<DiscoveryResult> {
    const discovered: ModelRecord[] = [];
    const issues: DiscoveryIssue[] = [];
    const successfulProviders = new Set<string>();
    await Promise.all([...this.adapters.values()].filter((a) => a.config.enabled).map(async (adapter) => {
      try {
        const models = await adapter.discoverModels();
        discovered.push(...models);
        successfulProviders.add(adapter.config.id);
      } catch (error) {
        issues.push({ providerId: adapter.config.id, message: error instanceof Error ? error.message : String(error) });
      }
    }));
    for (const [key, model] of this.models) {
      if (successfulProviders.has(model.providerId) && !discovered.some((m) => m.providerId === model.providerId && m.id === model.id)) {
        this.models.delete(key);
      }
    }
    for (const model of discovered) this.models.set(model.providerId + "::" + model.id, model);
    return { models: this.getModels(), issues };
  }
}