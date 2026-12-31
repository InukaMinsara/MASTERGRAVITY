export type ProviderKind = "openrouter" | "groq" | "gemini" | "nvidia" | "pollinations" | "ollama" | "lmstudio";
export type FreeStatus = "verified-free" | "attested-free" | "unknown" | "paid" | "trial-only";
export type ThinkingEffort = "low" | "medium" | "high" | "max" | "none";
export type AgentRole = "architect" | "planner" | "coder" | "debugger" | "tester" | "reviewer" | "vision" | "fast";
export interface ProviderLimits { requestsPerMinute: number; requestsPerDay: number; }
export interface ProviderConfig {
  id: string; kind: ProviderKind; enabled: boolean; baseUrl?: string; apiKeyRef?: string; priority?: number;
  /** Account-owner attestation; APIs generally cannot prove account billing state. */
  freeTierConfirmed?: boolean; limits?: ProviderLimits;
}
export interface ModelCapabilities { tools: boolean; vision: boolean; structuredOutput: boolean; streaming: boolean; }
export interface ModelPricing { inputUsdPerMillion?: number; outputUsdPerMillion?: number; }
export interface ModelRecord {
  id: string; name: string; providerId: string; providerKind: ProviderKind; contextWindow: number;
  capabilities: ModelCapabilities; pricing?: ModelPricing; freeStatus: FreeStatus; freeReason: string;
  local: boolean; lastSeenAt: number; reasoningEfforts?: ThinkingEffort[];
}
export interface ChatMessage { role: "system" | "user" | "assistant" | "tool"; content: string; name?: string; toolCallId?: string; }
export interface ToolDefinition { type: "function"; function: { name: string; description?: string; parameters: Record<string, unknown>; }; }
export interface ChatRequest {
  modelId: string; messages: ChatMessage[]; temperature?: number; maxTokens?: number;
  tools?: ToolDefinition[]; signal?: AbortSignal; reasoningEffort?: ThinkingEffort;
}
export interface ToolCall { id: string; name: string; arguments: string; }
export interface ChatResponse {
  content: string; toolCalls: ToolCall[]; modelId: string; providerId: string;
  usage?: { inputTokens?: number; outputTokens?: number; };
}
export interface SecretStore { getSecret(reference: string): Promise<string | null>; }
export interface ProviderAdapter {
  readonly config: ProviderConfig; discoverModels(): Promise<ModelRecord[]>; chat(request: ChatRequest): Promise<ChatResponse>;
}
export interface DiscoveryIssue { providerId: string; message: string; }
export interface DiscoveryResult { models: ModelRecord[]; issues: DiscoveryIssue[]; }
export interface AgentAssignment {
  role: AgentRole; primaryModelId?: string; fallbackModelIds: string[];
  preferredProviderIds?: string[]; reasoningEffort?: ThinkingEffort;
}
export interface AgentProfile {
  role: AgentRole; label: string; requiredCapabilities: Partial<ModelCapabilities>;
  preferredProviderKinds: ProviderKind[]; minimumContextWindow: number;
}
export interface RankedModel { model: ModelRecord; score: number; reasons: string[]; }
