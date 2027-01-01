import type { ProviderConfig, ModelRecord, DiscoveryIssue } from "../../../../packages/model-hub/src/types";
import type { CreativeModel, CreativeModality } from "../../../../packages/model-hub/src/creative/types";

export interface WorkspaceNode {
  name: string; path: string; type: "file" | "directory"; extension?: string; children?: WorkspaceNode[];
}
export interface WorkspaceSnapshot { root: string; tree: WorkspaceNode[]; }
export interface DesktopSettings {
  providers: ProviderConfig[];
  theme: "midnight" | "graphite";
  defaultThinking: "low" | "medium" | "high" | "max";
  autoRefreshModels: boolean;
}
export interface ModelRefreshResult {
  models: ModelRecord[];
  issues: DiscoveryIssue[];
  creativeModels: CreativeModel[];
  creativeIssues: Array<{ modality: CreativeModality; message: string }>;
}
export interface MediaOutput {
  success: true; path: string; filename: string; contentType: string; size: number;
  previewDataUrl?: string; modelId: string; provider: string;
}
export interface ChatResult {
  content: string; modelId: string; providerId: string;
  toolCalls: Array<{ id: string; name: string; arguments: string }>;
}
