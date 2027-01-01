import type {ProviderConfig,ModelRecord,DiscoveryIssue,ToolCall} from "../../../../packages/model-hub/src/types";
import type {CreativeModel,CreativeModality} from "../../../../packages/model-hub/src/creative/types";
export interface WorkspaceNode{name:string;path:string;type:"file"|"directory";extension?:string;children?:WorkspaceNode[];}
export interface WorkspaceSnapshot{root:string;tree:WorkspaceNode[];}
export interface DesktopSettings{providers:ProviderConfig[];theme:"midnight"|"graphite";defaultThinking:"low"|"medium"|"high"|"max";autoRefreshModels:boolean;}
export interface ModelRefreshResult{models:ModelRecord[];issues:DiscoveryIssue[];creativeModels:CreativeModel[];creativeIssues:Array<{modality:CreativeModality;message:string}>;}
export interface MediaOutput{success:true;path:string;filename:string;contentType:string;size:number;previewDataUrl?:string;modelId:string;provider:string;}
export interface PendingToolCall extends ToolCall{toolCallId:string;requestId:string;status:"pending"|"approved"|"rejected";reason?:string;resultSummary?:string;}
export interface ChatResult{content:string;modelId:string;providerId:string;toolCalls:PendingToolCall[];}
export interface ToolApprovalResult{requestId:string;toolCallId:string;name:string;result:string;}

export interface GitChange{path:string;indexStatus:string;worktreeStatus:string;staged:boolean;unstaged:boolean;}
export interface GitStatus{branch:string;upstream:string|null;ahead:number;behind:number;files:GitChange[];}
export interface GitDiff{unstaged:string;staged:string;}
\nexport interface AgentTeamStep{role:"architect"|"planner"|"coder"|"reviewer";modelId:string;providerId:string;content:string;completed:boolean;error?:string;}\nexport interface AgentTeamResult{objective:string;steps:AgentTeamStep[];completed:boolean;failedAt?:"architect"|"planner"|"coder"|"reviewer";}\n