import type { ModelRecord, ProviderConfig } from "../types";
export class FreeQuotaExceededError extends Error {
  constructor(message: string) { super(message); this.name = "FreeQuotaExceededError"; }
}
/**
 * Process-local guard. OpenRouter's free-variant cap is account-wide, so it is
 * keyed by provider rather than model. Replace with a SQLite ledger before release.
 */
export class InMemoryQuotaGuard {
  private readonly timestamps = new Map<string, number[]>();
  async reserve(model: ModelRecord, provider: ProviderConfig, now = Date.now()): Promise<void> {
    if (model.local) return;
    const limits = provider.kind === "openrouter" ? { requestsPerMinute: 20, requestsPerDay: 50 } : provider.limits;
    if (!limits || limits.requestsPerMinute <= 0 || limits.requestsPerDay <= 0) {
      throw new FreeQuotaExceededError("No free-tier request caps configured for " + provider.id);
    }
    const key = provider.kind === "openrouter" ? provider.id : provider.id + "::" + model.id;
    const history = (this.timestamps.get(key) ?? []).filter((time) => now - time < 86_400_000);
    if (history.filter((time) => now - time < 60_000).length >= limits.requestsPerMinute) throw new FreeQuotaExceededError("Per-minute free cap reached for " + provider.id);
    if (history.length >= limits.requestsPerDay) throw new FreeQuotaExceededError("Daily free cap reached for " + provider.id);
    history.push(now);
    this.timestamps.set(key, history);
  }
}