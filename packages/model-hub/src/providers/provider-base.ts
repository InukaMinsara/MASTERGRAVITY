import type { ProviderConfig, SecretStore } from "../types";
export class ProviderHttpError extends Error {
  readonly retryable: boolean;
  constructor(message: string, readonly status?: number) {
    super(message); this.name = "ProviderHttpError";
    this.retryable = status === undefined || status === 408 || status === 409 || status === 429 || status >= 500;
  }
}
export function endpoint(baseUrl: string, path: string): string {
  return baseUrl.replace(/\/+$/, "") + "/" + path.replace(/^\/+/, "");
}
export async function readSecret(config: ProviderConfig, secrets: SecretStore): Promise<string> {
  if (!config.apiKeyRef) throw new Error("Missing API key reference for provider " + config.id);
  const value = await secrets.getSecret(config.apiKeyRef);
  if (!value) throw new Error("No credential stored for reference " + config.apiKeyRef);
  return value;
}
export async function requestJson<T>(url: string, init: RequestInit, providerName: string): Promise<T> {
  let response: Response;
  try { response = await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(30_000) }); }
  catch (error) { throw new ProviderHttpError(providerName + " network request failed: " + String(error)); }
  if (!response.ok) {
    const body = (await response.text().catch(() => "")).slice(0, 400).replace(/Bearer\s+\S+/gi, "Bearer [redacted]");
    throw new ProviderHttpError(providerName + " HTTP " + response.status + (body ? ": " + body : ""), response.status);
  }
  return await response.json() as T;
}
export function asNumber(value: unknown, fallback = 0): number {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
export function asString(value: unknown, fallback = ""): string { return typeof value === "string" ? value : fallback; }