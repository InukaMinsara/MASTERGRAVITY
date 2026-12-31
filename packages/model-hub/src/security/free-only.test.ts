import { describe, expect, it } from "vitest";
import type { ModelRecord, ProviderConfig } from "../types";
import { isFreeOnlyEligible } from "./free-only";
const model = (overrides: Partial<ModelRecord>): ModelRecord => ({
  id: "candidate", name: "candidate", providerId: "openrouter", providerKind: "openrouter",
  contextWindow: 32_000, capabilities: { tools: true, vision: false, structuredOutput: false, streaming: true },
  freeStatus: "unknown", freeReason: "", local: false, lastSeenAt: 0, ...overrides
});
describe("free-only policy", () => {
  it("accepts OpenRouter :free variants and rejects paid/unknown IDs", () => {
    const p: ProviderConfig = { id: "openrouter", kind: "openrouter", enabled: true };
    expect(isFreeOnlyEligible(model({ id: "vendor/model:free", freeStatus: "verified-free" }), p)).toBe(true);
    expect(isFreeOnlyEligible(model({ id: "vendor/model", freeStatus: "unknown" }), p)).toBe(false);
  });
  it("rejects provider URLs that could receive credentials outside the official host", () => {
    const p: ProviderConfig = { id: "openrouter", kind: "openrouter", enabled: true, baseUrl: "https://proxy.example/api/v1" };
    expect(isFreeOnlyEligible(model({ id: "vendor/model:free", freeStatus: "verified-free" }), p)).toBe(false);
  });
  it("requires Groq free-tier attestation and configured caps", () => {
    const m = model({ id: "llama", providerId: "groq", providerKind: "groq", freeStatus: "attested-free" });
    expect(isFreeOnlyEligible(m, { id: "groq", kind: "groq", enabled: true })).toBe(false);
    expect(isFreeOnlyEligible(m, { id: "groq", kind: "groq", enabled: true, freeTierConfirmed: true, limits: { requestsPerMinute: 3, requestsPerDay: 30 } })).toBe(true);
  });
  it("permits local models only on loopback addresses", () => {
    const m = model({ id: "qwen:3b", providerId: "ollama", providerKind: "ollama", freeStatus: "verified-free", local: true });
    expect(isFreeOnlyEligible(m, { id: "ollama", kind: "ollama", enabled: true, baseUrl: "http://127.0.0.1:11434" })).toBe(true);
    expect(isFreeOnlyEligible(m, { id: "ollama", kind: "ollama", enabled: true, baseUrl: "https://remote.example" })).toBe(false);
  });
});