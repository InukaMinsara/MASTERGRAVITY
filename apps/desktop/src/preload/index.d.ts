import type {WorkspaceNode,WorkspaceSnapshot,DesktopSettings,ModelRefreshResult,MediaOutput,ChatResult,ToolApprovalResult,GitStatus,GitDiff,AgentTeamResult} from "../shared/types";
export type {WorkspaceNode,WorkspaceSnapshot,DesktopSettings,ModelRefreshResult,MediaOutput,ChatResult,ToolApprovalResult,GitStatus,GitDiff,AgentTeamResult};
export interface MastergravityApi{
openWorkspace():Promise<WorkspaceSnapshot|null>;
getWorkspace():Promise<WorkspaceSnapshot|null>;
readFile(path:string):Promise<{path:string;content:string}>;
saveFile(path:string,content:string):Promise<{success:true}>;
createFile(path:string):Promise<{success:true;tree:WorkspaceNode[]}>;
runTerminal(command:string,args:string[]):Promise<{code:number|null;stdout:string;stderr:string}>;
getSettings():Promise<DesktopSettings>;
savePreferences(preferences:Record<string,unknown>):Promise<DesktopSettings>;
saveProvider(provider:Record<string,unknown>):Promise<unknown>;
saveProviderKey(providerId:string,key:string):Promise<{success:true}>;
hasProviderKey(providerId:string):Promise<boolean>;
refreshModels():Promise<ModelRefreshResult>;
sendChat(messages:unknown[],thinking:string,modelId?:string):Promise<ChatResult>;
orchestrateAgents(request:Record<string,unknown>):Promise<AgentTeamResult>;
approveToolCall(requestId:string):Promise<ToolApprovalResult>;
rejectToolCall(requestId:string):Promise<ToolApprovalResult>;
generateMedia(request:Record<string,unknown>):Promise<MediaOutput|{success:true;embedding:unknown;modelId:string;provider:string}>;
transcribeAudio(name:string,bytes:ArrayBuffer,modelId:string):Promise<{text?:string;[key:string]:unknown}>;
startRealtime(modelId:string):Promise<{connected:true;modelId:string}>;
sendRealtime(event:Record<string,unknown>):Promise<{sent:true}>;
stopRealtime():Promise<{stopped:true}>;
gitStatus():Promise<GitStatus>;
gitDiff(path?:string):Promise<GitDiff>;
gitLog():Promise<{code:number|null;stdout:string;stderr:string}>;
gitBranches():Promise<{code:number|null;stdout:string;stderr:string}>;
gitInit():Promise<{success:true;root:string;output:string}>;
gitStage(paths:string[]):Promise<{success:true}>;
gitStageAll():Promise<{success:true}>;
gitUnstage(paths:string[]):Promise<{success:true}>;
gitUnstageAll():Promise<{success:true}>;
gitCommit(message:string):Promise<{success:true;output:string}>;
gitPush():Promise<{success:true;output:string}>;
openOutput(path:string):Promise<{success:true}>;
onRealtimeMessage(callback:(message:string)=>void):()=>void;
}
declare global{interface Window{mastergravity:MastergravityApi;}}
