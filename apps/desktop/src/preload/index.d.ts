import type { WorkspaceNode, WorkspaceSnapshot, DesktopSettings, ModelRefreshResult, MediaOutput, ChatResult } from "../shared/types";
export type { WorkspaceNode, WorkspaceSnapshot, DesktopSettings, ModelRefreshResult, MediaOutput, ChatResult };

export interface MastergravityApi {
  openWorkspace(): Promise<WorkspaceSnapshot | null>;
  getWorkspace(): Promise<WorkspaceSnapshot | null>;
  readFile(path: string): Promise<{ path: string; content: string }>;
  saveFile(path: string, content: string): Promise<{ success: true }>;
  createFile(path: string): Promise<{ success: true; tree: WorkspaceNode[] }>;
  runTerminal(command: string, args: string[]): Promise<{ code: number | null; stdout: string; stderr: string }>;
  getSettings(): Promise<DesktopSettings>;
  saveProvider(provider: Record<string, unknown>): Promise<unknown>;
  saveProviderKey(providerId: string, key: string): Promise<{ success: true }>;
  hasProviderKey(providerId: string): Promise<boolean>;
  refreshModels(): Promise<ModelRefreshResult>;
  sendChat(messages: Array<{ role: "system" | "user" | "assistant"; content: string }>, thinking: string): Promise<ChatResult>;
  generateMedia(request: Record<string, unknown>): Promise<MediaOutput | { success: true; embedding: unknown; modelId: string; provider: string }>;
  transcribeAudio(name: string, bytes: ArrayBuffer, modelId: string): Promise<{ text?: string; [key: string]: unknown }>;
  startRealtime(modelId: string): Promise<{ connected: true; modelId: string }>;
  sendRealtime(event: Record<string, unknown>): Promise<{ sent: true }>;
  stopRealtime(): Promise<{ stopped: true }>;
  openOutput(path: string): Promise<{ success: true }>;
  onRealtimeMessage(callback: (message: string) => void): () => void;
}
declare global { interface Window { mastergravity: MastergravityApi; } }
