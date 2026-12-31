import { describe, expect, it } from "vitest";
import type { ModelRecord, ProviderAdapter, ProviderConfig } from "../types";
import { ModelRegistry } from "../registry/model-registry";
import { IntelligentRouter } from "./intelligent-router";
const m = (id: string, tools: boolean): ModelRecord => ({
  id, name: id, providerId: "openrouter", providerKind: "openrouter", contextWindow: 128_000,
  capabilities: { tools, vision: false, structuredOutput: true, streaming: true },
  freeStatus: "verified-free", freeReason: "test free variant", local: false, lastSeenAt: 0
});
describe("IntelligentRouter", () => {
  it("selects a tool-capable free model for the coding agent", async () => {
    const config: ProviderConfig = { id: "openrouter", kind: "openrouter", enabled: true };
    const adapter: ProviderAdapter = {
      config,
      discoverModels: async () => [m("vendor/no-tools:free", false), m("vendor/coder:free", true), m("vendor/paid", true)],
      chat: async () => ({ content: "", toolCalls: [], modelId: "", providerId: "" })
    };
    const registry = new ModelRegistry([adapter]);
    await registry.refresh();
    expect(new IntelligentRouter(registry).select("coder").model.id).toBe("vendor/coder:free");
  });
});