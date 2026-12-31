import type { ChatRequest, ChatResponse, ModelRecord, ProviderAdapter, ProviderConfig, SecretStore } from "../types";
import { endpoint, readSecret, requestJson, asNumber, asString } from "./provider-base";
import { isLoopbackUrl } from "../security/free-only";
interface ModelList { data?: Array<{ id?: string; context_window?: number; context_length?: number; supported_parameters?: string[] }>; }
interface Completion { model?: string; choices?: Array<{ message?: { content?: string | Array<{ text?: string }>; tool_calls?: Array<{ id?: string; function?: { name?: string; arguments?: string } }> } }>; usage?: { prompt_tokens?: number; completion_tokens?: number }; }
export class OpenAICompatibleAdapter implements ProviderAdapter {
  constructor(readonly config: ProviderConfig, private readonly secrets: SecretStore) {
    if (config.kind !== "groq" && config.kind !== "lmstudio") throw new Error("Expected groq or lmstudio provider.");
  }
  private get baseUrl(): string {
    return this.config.baseUrl ?? (this.config.kind === "groq" ? "https://api.groq.com/openai/v1" : "http://127.0.0.1:1234/v1");
  }
  async discoverModels(): Promise<ModelRecord[]> {
    const local = this.config.kind === "lmstudio";
    if (local && !isLoopbackUrl(this.baseUrl)) throw new Error("Remote LM Studio endpoints are blocked.");
    const headers: Record<string, string> = {};
    if (!local) headers.Authorization = "Bearer " + await readSecret(this.config, this.secrets);
    const payload = await requestJson<ModelList>(endpoint(this.baseUrl, "models"), { method: "GET", headers }, this.config.kind);
    const attested = this.config.kind === "groq" && this.config.freeTierConfirmed === true &&
      (this.config.limits?.requestsPerMinute ?? 0) > 0 && (this.config.limits?.requestsPerDay ?? 0) > 0;
    return (payload.data ?? []).filter((m) => m.id).map((m) => ({
      id: asString(m.id), name: asString(m.id), providerId: this.config.id, providerKind: this.config.kind,
      contextWindow: asNumber(m.context_window ?? m.context_length),
      capabilities: { tools: m.supported_parameters?.includes("tools") ?? false, vision: m.supported_parameters?.includes("vision") ?? false, structuredOutput: m.supported_parameters?.includes("response_format") ?? false, streaming: true },
      freeStatus: local ? "verified-free" : (attested ? "attested-free" : "unknown"),
      freeReason: local ? "Local LM Studio loopback inference." : (attested ? "User-attested Groq free tier; billing is not independently verifiable." : "Free-tier confirmation and request caps are missing."),
      local, lastSeenAt: Date.now()
    }));
  }
  async chat(request: ChatRequest): Promise<ChatResponse> {
    const local = this.config.kind === "lmstudio";
    if (local && !isLoopbackUrl(this.baseUrl)) throw new Error("Remote LM Studio endpoint blocked.");
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (!local) headers.Authorization = "Bearer " + await readSecret(this.config, this.secrets);
    const payload = await requestJson<Completion>(endpoint(this.baseUrl, "chat/completions"), {
      method: "POST", headers,
      body: JSON.stringify({ model: request.modelId, messages: request.messages, temperature: request.temperature, max_tokens: request.maxTokens, tools: request.tools, stream: false }),
      signal: request.signal
    }, this.config.kind);
    const msg = payload.choices?.[0]?.message;
    const content = Array.isArray(msg?.content) ? msg.content.map((p) => p.text ?? "").join("") : asString(msg?.content);
    return {
      content, toolCalls: (msg?.tool_calls ?? []).map((c) => ({ id: asString(c.id, crypto.randomUUID()), name: asString(c.function?.name), arguments: asString(c.function?.arguments, "{}") })),
      modelId: asString(payload.model, request.modelId), providerId: this.config.id,
      usage: { ...(payload.usage?.prompt_tokens === undefined ? {} : { inputTokens: payload.usage.prompt_tokens }), ...(payload.usage?.completion_tokens === undefined ? {} : { outputTokens: payload.usage.completion_tokens }) }
    };
  }
}