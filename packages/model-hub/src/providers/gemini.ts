import type { ChatRequest, ChatResponse, ModelRecord, ProviderAdapter, ProviderConfig, SecretStore } from "../types";
import { assertTrustedEndpoint, endpoint, readSecret, requestJson, asNumber, asString } from "./provider-base";
interface GeminiModel { name?: string; displayName?: string; inputTokenLimit?: number; supportedGenerationMethods?: string[]; }
interface GeminiList { models?: GeminiModel[]; }
interface GeminiResult { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>; usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number }; }
export class GeminiAdapter implements ProviderAdapter {
  constructor(readonly config: ProviderConfig, private readonly secrets: SecretStore) {
    if (config.kind !== "gemini") throw new Error("GeminiAdapter requires gemini config.");
  }
  private get baseUrl(): string { return this.config.baseUrl ?? "https://generativelanguage.googleapis.com/v1beta"; }
  private attested(): boolean { return this.config.freeTierConfirmed === true && (this.config.limits?.requestsPerMinute ?? 0) > 0 && (this.config.limits?.requestsPerDay ?? 0) > 0; }
  async discoverModels(): Promise<ModelRecord[]> {
    assertTrustedEndpoint(this.config, this.baseUrl);
    const key = await readSecret(this.config, this.secrets);
    const data = await requestJson<GeminiList>(endpoint(this.baseUrl, "models"), { method: "GET", headers: { "x-goog-api-key": key } }, "Gemini");
    return (data.models ?? []).filter((m) => m.name && m.supportedGenerationMethods?.includes("generateContent")).map((m) => {
      const id = asString(m.name).replace(/^models\//, "");
      return {
        id, name: asString(m.displayName, id), providerId: this.config.id, providerKind: "gemini",
        contextWindow: asNumber(m.inputTokenLimit),
        capabilities: { tools: false, vision: false, structuredOutput: false, streaming: true },
        freeStatus: this.attested() ? "attested-free" : "unknown",
        freeReason: this.attested() ? "User-attested no-billing free tier; API cannot inspect billing state." : "Free-tier account and request caps not confirmed.",
        local: false, lastSeenAt: Date.now()
      };
    });
  }
  async chat(request: ChatRequest): Promise<ChatResponse> {
    assertTrustedEndpoint(this.config, this.baseUrl);
    if (!this.attested()) throw new Error("Gemini blocked until free-tier and no-billing state are confirmed.");
    const key = await readSecret(this.config, this.secrets);
    const system = request.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n");
    const contents = request.messages.filter((m) => m.role === "user" || m.role === "assistant")
      .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
    const body: Record<string, unknown> = { contents };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    body.generationConfig = { ...(request.temperature === undefined ? {} : { temperature: request.temperature }), ...(request.maxTokens === undefined ? {} : { maxOutputTokens: request.maxTokens }) };
    const id = request.modelId.replace(/^models\//, "");
    const data = await requestJson<GeminiResult>(endpoint(this.baseUrl, "models/" + encodeURIComponent(id) + ":generateContent"), {
      method: "POST", headers: { "x-goog-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body), signal: request.signal
    }, "Gemini");
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    return {
      content: parts.map((p) => p.text ?? "").join(""), toolCalls: [], modelId: request.modelId, providerId: this.config.id,
      usage: { ...(data.usageMetadata?.promptTokenCount === undefined ? {} : { inputTokens: data.usageMetadata.promptTokenCount }), ...(data.usageMetadata?.candidatesTokenCount === undefined ? {} : { outputTokens: data.usageMetadata.candidatesTokenCount }) }
    };
  }
}