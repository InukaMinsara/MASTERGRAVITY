import type { ModelRecord, ProviderConfig } from "../types";
export class FreeOnlyPolicyError extends Error {
  constructor(message: string) { super(message); this.name = "FreeOnlyPolicyError"; }
}
export function isLoopbackUrl(value: string): boolean {
  try {
    const host = new URL(value).hostname.toLowerCase();
    return host === "localhost" || host === "127.0.0.1" || host === "::1" || host === "[::1]";
  } catch { return false; }
}
/** Fail-closed: OpenRouter :free only; local inference only on loopback; Groq/Gemini require explicit no-billing attestation and caps. */
export function isFreeOnlyEligible(model: ModelRecord, provider: ProviderConfig): boolean {
  if (!provider.enabled || model.providerId !== provider.id || model.providerKind !== provider.kind) return false;
  if (provider.kind === "openrouter") {
    return model.id.endsWith(":free") && model.freeStatus === "verified-free" &&
      (model.pricing?.inputUsdPerMillion === undefined || model.pricing.inputUsdPerMillion === 0) &&
      (model.pricing?.outputUsdPerMillion === undefined || model.pricing.outputUsdPerMillion === 0);
  }
  if (provider.kind === "ollama" || provider.kind === "lmstudio") {
    const fallback = provider.kind === "ollama" ? "http://127.0.0.1:11434" : "http://127.0.0.1:1234";
    return model.local && model.freeStatus === "verified-free" && isLoopbackUrl(provider.baseUrl ?? fallback);
  }
  if (provider.kind === "groq" || provider.kind === "gemini") {
    return model.freeStatus === "attested-free" && provider.freeTierConfirmed === true &&
      (provider.limits?.requestsPerMinute ?? 0) > 0 && (provider.limits?.requestsPerDay ?? 0) > 0;
  }
  return false;
}
export function assertFreeOnlyEligible(model: ModelRecord, provider: ProviderConfig): void {
  if (isFreeOnlyEligible(model, provider)) return;
  throw new FreeOnlyPolicyError("Blocked by free-only policy: " + provider.kind + "/" + model.id);
}