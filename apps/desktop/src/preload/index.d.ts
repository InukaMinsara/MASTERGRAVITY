import type {WorkspaceNode,WorkspaceSnapshot,DesktopSettings,ModelRefreshResult,MediaOutput,ChatResult,ToolApprovalResult,GitStatus,GitDiff} from "../shared/types";
export type {WorkspaceNode,WorkspaceSnapshot,DesktopSettings,ModelRefreshResult,MediaOutput,ChatResult,ToolApprovalResult};
export interface MastergravityApi{
openWorkspace():Promise<WorkspaceSnapshot|null>;
getWorkspace():Promise<WorkspaceSnapshot|null>;
readFile(path:string):Promise<{path:string;content:string}>;
saveFile(path:string,content:string):Promise<{success:true}>;
createFile(path:string):Promise<{success:true;tree:WorkspaceNode[]}>;
runTerminal(command:string,args:string[]):Promise<{code:number|null;stdout:string;stderr:string}>;
getSettings():Promise<DesktopSettings>;
saveProvider(provider:Record<string,unknown>):Promise<unknown>;
saveProviderKey(providerId:string,key:string):Promise<{success:true}>;
hasProviderKey(providerId:string):Promise<boolean>;
refreshModels():Promise<ModelRefreshResult>;
sendChat(messages:unknown[],thinking:string):Promise<ChatResult>;\norchestrateAgents(request:Record<string,unknown>):Promise<AgentTeamResult>;
approveToolCall(requestId:string):Promise<ToolApprovalResult>;
rejectToolCall(requestId:string):Promise<ToolApprovalResult>;
generateMedia(request:Record<string,unknown>):Promise<MediaOutput|{success:true;embedding:unknown;modelId:string;provider:string}>;
transcribeAudio(name:string,bytes:ArrayBuffer,modelId:string):Promise<{text?:string;[key:string]:unknown}>;
startRealtime(modelId:string):Promise<{connected:true;modelId:string}>;
sendRealtime(event:Record<string,unknown>):Promise<{sent:true}>;
stopRealtime():Promise<{stopped:true}>;\ngitStatus():Promise<GitStatus>;\ngitDiff(path?:string):Promise<GitDiff>;\ngitLog():Promise<{code:number|null;stdout:string;stderr:string}>;\ngitBranches():Promise<{code:number|null;stdout:string;stderr:string}>;\ngitInit():Promise<{success:true;root:string;output:string}>;\ngitStage(paths:string[]):Promise<{success:true}>;\ngitStageAll():Promise<{success:true}>;\ngitUnstage(paths:string[]):Promise<{success:true}>;\ngitUnstageAll():Promise<{success:true}>;\ngitCommit(message:string):Promise<{success:true;output:string}>;\ngitPush():Promise<{success:true;output:string}>;
openOutput(path:string):Promise<{success:true}>;
onRealtimeMessage(callback:(message:string)=>void):()=>void;
}
declare global{interface Window{mastergravity:MastergravityApi;}}
