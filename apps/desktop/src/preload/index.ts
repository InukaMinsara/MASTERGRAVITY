import {contextBridge,ipcRenderer} from "electron";
const api={
openWorkspace:()=>ipcRenderer.invoke("workspace:open"),
getWorkspace:()=>ipcRenderer.invoke("workspace:get"),
readFile:(path:string)=>ipcRenderer.invoke("workspace:read",path),
saveFile:(path:string,content:string)=>ipcRenderer.invoke("workspace:save",path,content),
createFile:(path:string)=>ipcRenderer.invoke("workspace:create-file",path),
runTerminal:(command:string,args:string[])=>ipcRenderer.invoke("terminal:run",command,args),
getSettings:()=>ipcRenderer.invoke("settings:get"),
savePreferences:(preferences:Record<string,unknown>)=>ipcRenderer.invoke("settings:save-preferences",preferences),
saveProvider:(provider:Record<string,unknown>)=>ipcRenderer.invoke("settings:save-provider",provider),
saveProviderKey:(providerId:string,key:string)=>ipcRenderer.invoke("secrets:set-provider-key",providerId,key),
hasProviderKey:(providerId:string)=>ipcRenderer.invoke("secrets:has-provider-key",providerId),
refreshModels:()=>ipcRenderer.invoke("models:refresh"),
sendChat:(messages:unknown[],thinking:string,modelId?:string)=>ipcRenderer.invoke("chat:send",messages,thinking,modelId),
orchestrateAgents:(request:Record<string,unknown>)=>ipcRenderer.invoke("agents:orchestrate",request),
gitStatus:()=>ipcRenderer.invoke("git:status"),
gitDiff:(path?:string)=>ipcRenderer.invoke("git:diff",path),
gitLog:()=>ipcRenderer.invoke("git:log"),
gitBranches:()=>ipcRenderer.invoke("git:branches"),
gitInit:()=>ipcRenderer.invoke("git:init"),
gitStage:(paths:string[])=>ipcRenderer.invoke("git:stage",paths),
gitStageAll:()=>ipcRenderer.invoke("git:stage-all"),
gitUnstage:(paths:string[])=>ipcRenderer.invoke("git:unstage",paths),
gitUnstageAll:()=>ipcRenderer.invoke("git:unstage-all"),
gitCommit:(message:string)=>ipcRenderer.invoke("git:commit",message),
gitPush:()=>ipcRenderer.invoke("git:push"),
approveToolCall:(requestId:string)=>ipcRenderer.invoke("agent-tool:approve",requestId),
rejectToolCall:(requestId:string)=>ipcRenderer.invoke("agent-tool:reject",requestId),
generateMedia:(request:Record<string,unknown>)=>ipcRenderer.invoke("creative:generate",request),
transcribeAudio:(name:string,bytes:ArrayBuffer,modelId:string)=>ipcRenderer.invoke("creative:transcribe",name,bytes,modelId),
startRealtime:(modelId:string)=>ipcRenderer.invoke("realtime:start",modelId),
sendRealtime:(event:Record<string,unknown>)=>ipcRenderer.invoke("realtime:send",event),
stopRealtime:()=>ipcRenderer.invoke("realtime:stop"),
openOutput:(path:string)=>ipcRenderer.invoke("creative:open-output",path),
importVideo:()=>ipcRenderer.invoke("video:import"),
videoToolchainStatus:()=>ipcRenderer.invoke("video:toolchain-status"),
planVideoEdit:(request:Record<string,unknown>)=>ipcRenderer.invoke("video:plan",request),
renderVideoEdit:(request:Record<string,unknown>)=>ipcRenderer.invoke("video:render",request),
openVideoOutput:(path:string)=>ipcRenderer.invoke("video:open-output",path),
onRealtimeMessage:(callback:(message:string)=>void)=>{
 const handler=(_event:Electron.IpcRendererEvent,message:string)=>callback(message);
 ipcRenderer.on("realtime:message",handler);
 return ()=>ipcRenderer.removeListener("realtime:message",handler);
}
};
contextBridge.exposeInMainWorld("mastergravity",api);
