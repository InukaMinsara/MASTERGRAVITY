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

export interface AgentTeamStep{role:"architect"|"planner"|"coder"|"reviewer";modelId:string;providerId:string;content:string;completed:boolean;error?:string;}
export interface AgentTeamResult{objective:string;steps:AgentTeamStep[];completed:boolean;failedAt?:"architect"|"planner"|"coder"|"reviewer";}

export interface VideoMediaAsset{id:string;name:string;size:number;kind:"video";streamUrl:string;durationSeconds?:number;isOutput?:boolean;path?:string;}
export interface VideoToolchainStatus{available:boolean;version:string|null;}
export type VideoAspectRatio="16:9"|"9:16"|"1:1";
export type VideoEditOperation=
 |{type:"trim";startSeconds:number;endSeconds:number}
 |{type:"aspect";ratio:VideoAspectRatio}
 |{type:"speed";factor:number}
 |{type:"mute"}
 |{type:"fadeIn";seconds:number}
 |{type:"volume";level:number};
export interface VideoEditPlan{reply:string;operations:VideoEditOperation[];modelId:string;providerId:string;}
export interface VideoRenderResult extends VideoMediaAsset{path:string;}
