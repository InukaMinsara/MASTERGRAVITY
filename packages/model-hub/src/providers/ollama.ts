import type { ChatRequest, ChatResponse, ModelRecord, ProviderAdapter, ProviderConfig, SecretStore } from "../types";
import { endpoint, requestJson, asNumber, asString } from "./provider-base";
import { isLoopbackUrl } from "../security/free-only";
interface Tags { models?: Array<{ name?: string; model?: string }>; }
interface OllamaResult { message?: { content?: string }; prompt_eval_count?: number; eval_count?: number; }
export class OllamaAdapter implements ProviderAdapter {
  constructor(readonly config: ProviderConfig, _secrets: SecretStore) {
    if (config.kind !== "ollama") throw new Error("OllamaAdapter requires ollama config.");
  }
  private get baseUrl(): string { return this.config.baseUrl ?? "http://127.0.0.1:11434"; }
  async discoverModels(): Promise<ModelRecord[]> {
    if (!isLoopbackUrl(this.baseUrl)) throw new Error("Only loopback Ollama is permitted in free-only mode.");
    const data = await requestJson<Tags>(endpoint(this.baseUrl, "api/tags"), { method: "GET" }, "Ollama");
    return (data.models ?? []).map((m) => {
      const id = asString(m.name ?? m.model);
      return {
        id, name: id, providerId: this.config.id, providerKind: "ollama", contextWindow: 0,
        capabilities: { tools: false, vision: false, structuredOutput: false, streaming: true },
        freeStatus: "verified-free", freeReason: "Local inference on the loopback Ollama server.", local: true, lastSeenAt: Date.now()
      };
    }).filter((m) => m.id.length > 0);
  }
  async chat(request: ChatRequest): Promise<ChatResponse> {
    if (!isLoopbackUrl(this.baseUrl)) throw new Error("Remote Ollama endpoint blocked.");
    const data = await requestJson<OllamaResult>(endpoint(this.baseUrl, "api/chat"), {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: request.modelId, messages: request.messages, stream: false, options: { ...(request.temperature === undefined ? {} : { temperature: request.temperature }), ...(request.maxTokens === undefined ? {} : { num_predict: request.maxTokens }) } }),
      signal: request.signal
    }, "Ollama");
    return {
      content: asString(data.message?.content), toolCalls: [], modelId: request.modelId, providerId: this.config.id,
      usage: { ...(data.prompt_eval_count === undefined ? {} : { inputTokens: asNumber(data.prompt_eval_count) }), ...(data.eval_count === undefined ? {} : { outputTokens: asNumber(data.eval_count) }) }
    };
  }
}