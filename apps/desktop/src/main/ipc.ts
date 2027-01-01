import {app,BrowserWindow,ipcMain,shell} from "electron";
import {execFile} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import {join,relative,resolve,sep} from "node:path";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";
import WebSocket from "ws";
import type {ProviderConfig,ChatMessage,ThinkingEffort,ToolDefinition,ToolCall} from "../../../../packages/model-hub/src/types";
import {createDefaultModelHub} from "../../../../packages/model-hub/src/create-model-hub";
import {DEFAULT_PROVIDERS} from "../../../../packages/model-hub/src/default-providers";
import {DesktopSecretStore} from "./secret-store";
import {SettingsStore,type DesktopSettings} from "./settings-store";
import {WorkspaceService} from "./workspace";
import {PersistentQuotaGuard} from "../../../../packages/model-hub/src/security/persistent-quota-guard";
import {chooseVideoFile,checkVideoToolchain,renderVideoEdit} from "./video-editor";
import {validateVideoEditOperations} from "./video-edit-operations";
const execFileAsync=promisify(execFile),secrets=new DesktopSecretStore(),settingsStore=new SettingsStore(),workspace=new WorkspaceService();
let settings:DesktopSettings|null=null,hub:ReturnType<typeof createDefaultModelHub>|null=null,realtime:WebSocket|null=null,activeWindow:BrowserWindow|null=null,handlersRegistered=false;
let quotaGuard:PersistentQuotaGuard|null=null;
const providerSecretRefs:Record<string,string>={
openrouter:"mastergravity.openrouter.api-key",groq:"mastergravity.groq.api-key",nvidia:"mastergravity.nvidia.api-key",
pollinations:"mastergravity.pollinations.api-key",gemini:"mastergravity.gemini.api-key"
};
interface PendingAgentAction{requestId:string;toolCallId:string;name:string;args:Record<string,unknown>;workspaceRoot:string;reason:string;createdAt:number;}
const pendingAgentActions=new Map<string,PendingAgentAction>();
const AGENT_TOOLS:ToolDefinition[]=[
{type:"function",function:{name:"list_project_files",description:"List files and folders in the currently open workspace. Read-only.",parameters:{type:"object",properties:{},additionalProperties:false}}},
{type:"function",function:{name:"read_project_file",description:"Read a text file from the currently open workspace. Read-only.",parameters:{type:"object",properties:{path:{type:"string",description:"Workspace-relative file path."}},required:["path"],additionalProperties:false}}},
{type:"function",function:{name:"propose_file_edit",description:"Propose replacing a text file with complete content. The user must approve before it changes.",parameters:{type:"object",properties:{path:{type:"string"},content:{type:"string"},reason:{type:"string"}},required:["path","content","reason"],additionalProperties:false}}},
{type:"function",function:{name:"create_project_file",description:"Propose creating a new file. The user must approve before it is created.",parameters:{type:"object",properties:{path:{type:"string"},content:{type:"string"},reason:{type:"string"}},required:["path","content","reason"],additionalProperties:false}}}
];
function validateToolCall(call:ToolCall,root:string){
 const requestId=randomUUID();
 try{
  const parsed:unknown=JSON.parse(call.arguments||"{}");
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("Arguments must be a JSON object.");
  const args=parsed as Record<string,unknown>;
  if(!["list_project_files","read_project_file","propose_file_edit","create_project_file"].includes(call.name))throw new Error("Tool is not available.");
  if(call.name!=="list_project_files"){
   if(typeof args.path!=="string"||!args.path.trim()||args.path.length>1024)throw new Error("Invalid workspace-relative path.");
   if(args.path.startsWith("/")||/^[A-Za-z]:[\\/]/.test(args.path)||args.path.split(/[\\/]/).includes("..")||args.path.includes("\\0"))throw new Error("Absolute paths and path traversal are blocked.");
  }
  if(call.name==="propose_file_edit"||call.name==="create_project_file"){
   if(typeof args.content!=="string"||args.content.length>2_000_000)throw new Error("Proposed content is missing or exceeds 2 MB.");
   if(typeof args.reason!=="string"||!args.reason.trim()||args.reason.length>1000)throw new Error("A short reason is required.");
  }
  const action:PendingAgentAction={requestId,toolCallId:call.id,name:call.name,args,workspaceRoot:root,reason:typeof args.reason==="string"?args.reason:"Inspect workspace.",createdAt:Date.now()};
  pendingAgentActions.set(requestId,action);
  return {requestId,toolCallId:call.id,name:call.name,arguments:call.arguments,status:"pending" as const,reason:action.reason};
 }catch(error){
  return {requestId,toolCallId:call.id,name:call.name,arguments:call.arguments,status:"rejected" as const,reason:"Blocked before execution: "+(error instanceof Error?error.message:String(error))};
 }
}
function flattenWorkspace(nodes:Awaited<ReturnType<WorkspaceService["listTree"]>>,output:string[]=[]):string[]{
 for(const node of nodes){output.push((node.type==="directory"?"[folder] ":"")+node.path);if(node.children?.length)flattenWorkspace(node.children,output);if(output.length>=500)break;}
 return output;
}
async function executeApprovedAgentAction(action:PendingAgentAction):Promise<string>{
 if(workspace.getRoot()!==action.workspaceRoot)throw new Error("Active workspace changed; approval invalidated.");
 switch(action.name){
  case "list_project_files":return flattenWorkspace(await workspace.listTree()).join("\n")||"(No visible files.)";
  case "read_project_file":{
   const result=await workspace.read(String(action.args.path));
   return result.content.slice(0,60_000)+(result.content.length>60_000?"\n\n[Preview truncated at 60,000 characters.]":"");
  }
  case "propose_file_edit":await workspace.save(String(action.args.path),String(action.args.content));return "Approved and saved file edit: "+String(action.args.path);
  case "create_project_file":{
   const path=String(action.args.path);await workspace.createFile(path);await workspace.save(path,String(action.args.content));return "Approved and created file: "+path;
  }
  default:throw new Error("Unsupported agent action.");
 }
}
async function getHub(){if(!settings)settings=await settingsStore.load();if(!quotaGuard)quotaGuard=new PersistentQuotaGuard(join(app.getPath("userData"),"quota-ledger.json"));if(!hub)hub=createDefaultModelHub(secrets,settings.providers,quotaGuard);return hub;}
function requireWorkspace(){const root=workspace.getRoot();if(!root)throw new Error("Open a workspace before using this feature.");return root;}
function safeOutputPath(input:string){const root=join(app.getPath("downloads"),"MASTERGRAVITY"),target=resolve(input),rel=relative(root,target);if(rel===".."||rel.startsWith(".."+sep))throw new Error("File is outside MASTERGRAVITY output folder.");return target;}
async function saveMedia(data:ArrayBuffer,contentType:string,name:string,modelId:string,provider:string,preview=false){
 const root=join(app.getPath("downloads"),"MASTERGRAVITY");await mkdir(root,{recursive:true});
 const ext=contentType.includes("video")?".mp4":contentType.includes("audio")?".mp3":contentType.includes("gltf")||contentType.includes("glb")?".glb":contentType.includes("jpeg")?".jpg":contentType.includes("png")?".png":".bin";
 const safeName=name.replace(/[^a-zA-Z0-9-_]+/g,"-").replace(/^-|-$/g,"").slice(0,54)||"generated";
 const filename=safeName+"-"+new Date().toISOString().replace(/[:.]/g,"-")+ext,path=join(root,filename),buffer=Buffer.from(data);
 const result:{success:true;path:string;filename:string;contentType:string;size:number;modelId:string;provider:string;previewDataUrl?:string}={success:true,path,filename,contentType,size:buffer.byteLength,modelId,provider};
 await writeFile(path,buffer);if(preview&&buffer.byteLength<=8_000_000)result.previewDataUrl="data:"+contentType+";base64,"+buffer.toString("base64");return result;
}
function validateGitPaths(paths:unknown):string[]{
 if(!Array.isArray(paths)||paths.length===0||paths.length>100)throw new Error("Select between 1 and 100 project files.");
 return paths.map(value=>{
  if(typeof value!=="string"||!value.trim()||value.length>1024||value.includes("\0")||value.startsWith("/")||/^[A-Za-z]:/.test(value)||value.replaceAll("\\","/").split("/").includes(".."))throw new Error("Invalid workspace-relative Git path.");
  return value;
 });
}
async function runGit(args:string[],timeout=60_000){
 const cwd=requireWorkspace();
 try{
  const result=await execFileAsync("git",args,{cwd,windowsHide:true,timeout,maxBuffer:8*1024*1024,
   env:{...process.env,GIT_TERMINAL_PROMPT:"0",GIT_PAGER:"cat",GIT_CONFIG_NOSYSTEM:"1"}});
  return {code:0,stdout:String(result.stdout??""),stderr:String(result.stderr??"")};
 }catch(error){
  const fail=error as NodeJS.ErrnoException&{stdout?:string|Buffer;stderr?:string|Buffer;code?:string|number};
  return {code:typeof fail.code==="number"?fail.code:null,stdout:String(fail.stdout??""),stderr:String(fail.stderr??fail.message??"Git command failed.")};
 }
}
function parseGitStatus(output:string){
 const fields=output.split("\0");
 const header=fields.shift()??"";
 const branchLine=header.startsWith("## ")?header.slice(3):"";
 const parts=branchLine.split(" [");
 const branchTracking=parts[0]??"";
 const branchParts=branchTracking.split("...");
 const branchName=branchParts[0]??"";
 const upstream=branchParts[1]??null;
 const summary=parts[1]??"";
 const ahead=Number(summary.match(/ahead (\d+)/)?.[1]??0);
 const behind=Number(summary.match(/behind (\d+)/)?.[1]??0);
 const files:Array<{path:string;indexStatus:string;worktreeStatus:string;staged:boolean;unstaged:boolean}>=[];
 for(let i=0;i<fields.length;i++){
  const entry=fields[i]??"";
  if(entry.length<4)continue;
  const indexStatus=entry[0]??" ",worktreeStatus=entry[1]??" ",path=entry.slice(3);
  files.push({path,indexStatus,worktreeStatus,staged:indexStatus!==" "&&indexStatus!=="?",unstaged:worktreeStatus!==" "});
  if(indexStatus==="R"||indexStatus==="C"||worktreeStatus==="R"||worktreeStatus==="C")i++;
 }
 return {branch:branchName,upstream,ahead,behind,files};
}

export function registerIpcHandlers(window:BrowserWindow):void{
 activeWindow=window;if(handlersRegistered)return;handlersRegistered=true;
 ipcMain.handle("workspace:open",async()=>{if(!activeWindow||activeWindow.isDestroyed())throw new Error("Desktop window unavailable.");return workspace.open(activeWindow);});
 ipcMain.handle("workspace:get",async()=>{const root=workspace.getRoot();return root?{root,tree:await workspace.listTree()}:null;});
 ipcMain.handle("workspace:read",async(_e,path:string)=>workspace.read(path));
 ipcMain.handle("workspace:save",async(_e,path:string,content:string)=>{await workspace.save(path,content);return {success:true as const};});
 ipcMain.handle("workspace:create-file",async(_e,path:string)=>{await workspace.createFile(path);return {success:true as const,tree:await workspace.listTree()};});
 ipcMain.handle("git:status",async()=>{
  const result=await runGit(["status","--porcelain=v1","-z","--branch"]);
  if(result.code!==0)throw new Error(result.stderr||"This folder is not a Git repository.");
  return parseGitStatus(result.stdout);
 });
 ipcMain.handle("git:diff",async(_e,path?:string)=>{
  const safe=path===undefined?[]:validateGitPaths([path]);
  const unstaged=await runGit(["diff","--no-ext-diff","--unified=3","--",...safe]);
  const staged=await runGit(["diff","--cached","--no-ext-diff","--unified=3","--",...safe]);
  if(unstaged.code!==0||staged.code!==0)throw new Error(unstaged.stderr||staged.stderr||"Could not read Git diff.");
  return {unstaged:unstaged.stdout.slice(0,250000),staged:staged.stdout.slice(0,250000)};
 });
 ipcMain.handle("git:log",async()=>runGit(["log","-12","--date=short","--pretty=format:%h%x09%ad%x09%s"]));
 ipcMain.handle("git:branches",async()=>runGit(["branch","--list","--format=%(refname:short)"]));
 ipcMain.handle("git:init",async()=>{
  const root=requireWorkspace(),result=await runGit(["init"]);
  if(result.code!==0)throw new Error(result.stderr||"Could not initialize Git.");
  return {success:true as const,root,output:result.stdout+result.stderr};
 });
 ipcMain.handle("git:stage",async(_e,paths:unknown)=>{
  const selected=validateGitPaths(paths),result=await runGit(["add","--",...selected]);
  if(result.code!==0)throw new Error(result.stderr||"Could not stage selected files.");
  return {success:true as const};
 });
 ipcMain.handle("git:stage-all",async()=>{
  const result=await runGit(["add","--all"]);if(result.code!==0)throw new Error(result.stderr||"Could not stage changes.");
  return {success:true as const};
 });
 ipcMain.handle("git:unstage",async(_e,paths:unknown)=>{
  const selected=validateGitPaths(paths),result=await runGit(["restore","--staged","--",...selected]);
  if(result.code!==0)throw new Error(result.stderr||"Could not unstage selected files.");
  return {success:true as const};
 });
 ipcMain.handle("git:unstage-all",async()=>{
  const result=await runGit(["reset","--mixed","HEAD"]);if(result.code!==0)throw new Error(result.stderr||"Could not unstage changes.");
  return {success:true as const};
 });
 ipcMain.handle("git:commit",async(_e,message:string)=>{
  if(typeof message!=="string"||!message.trim()||message.length>1000)throw new Error("Enter a commit message of 1–1000 characters.");
  const status=await runGit(["diff","--cached","--quiet"]);
  if(status.code===0)throw new Error("There are no staged changes to commit.");
  if(status.code!==1)throw new Error(status.stderr||"Could not check staged changes.");
  const result=await runGit(["commit","-m",message.trim()],120000);
  if(result.code!==0)throw new Error(result.stderr||"Git commit failed.");
  return {success:true as const,output:result.stdout+result.stderr};
 });
 ipcMain.handle("git:push",async()=>{
  const result=await runGit(["push"],120000);
  if(result.code!==0)throw new Error(result.stderr||"Git push failed. Check upstream branch and credentials.");
  return {success:true as const,output:result.stdout+result.stderr};
 });
 ipcMain.handle("terminal:run",async(_e,command:string,args:string[])=>{
  requireWorkspace();const allowed=new Set(["npm","pnpm","node","git","python","python3","pytest","npx"]);
  if(!allowed.has(command)||!Array.isArray(args)||args.length>80||args.some(arg=>typeof arg!=="string"||arg.length>2000))throw new Error("Command is not allowed by terminal policy.");
  try{const result=await execFileAsync(command,args,{cwd:requireWorkspace(),windowsHide:true,timeout:120_000,maxBuffer:4*1024*1024});return {code:0,stdout:String(result.stdout??""),stderr:String(result.stderr??"")};}
  catch(error){const fail=error as NodeJS.ErrnoException&{stdout?:string|Buffer;stderr?:string|Buffer;code?:string|number};return {code:typeof fail.code==="number"?fail.code:null,stdout:String(fail.stdout??""),stderr:String(fail.stderr??fail.message??"Command failed.")};}
 });
 ipcMain.handle("settings:get",async()=>{if(!settings)settings=await settingsStore.load();return settings;});
 ipcMain.handle("settings:save-preferences",async(_e,input:Record<string,unknown>)=>{
  if(!settings)settings=await settingsStore.load();
  const theme=input.theme==="graphite"?"graphite":"midnight";
  const defaultThinking=(["low","medium","high","max"].includes(String(input.defaultThinking))?String(input.defaultThinking):"high") as DesktopSettings["defaultThinking"];
  const autoRefreshModels=typeof input.autoRefreshModels==="boolean"?input.autoRefreshModels:true;
  settings={...settings,theme,defaultThinking,autoRefreshModels};
  await settingsStore.save(settings);
  return settings;
 });
 ipcMain.handle("settings:save-provider",async(_e,input:Record<string,unknown>)=>{
  if(!settings)settings=await settingsStore.load();const id=String(input.id??"");
  if(!DEFAULT_PROVIDERS.some(p=>p.id===id))throw new Error("Unknown provider.");
  const current=settings.providers.find(p=>p.id===id);if(!current)throw new Error("Provider config missing.");
  const next:ProviderConfig={...current,enabled:Boolean(input.enabled),
   ...(id==="groq"||id==="gemini"||id==="nvidia"?{freeTierConfirmed:Boolean(input.freeTierConfirmed)}:{}),
   ...(input.limits&&typeof input.limits==="object"?{limits:{
    requestsPerMinute:Math.max(1,Math.min(20,Number((input.limits as Record<string,unknown>).requestsPerMinute)||1)),
    requestsPerDay:Math.max(1,Math.min(2000,Number((input.limits as Record<string,unknown>).requestsPerDay)||1))
   }}:{})
  };
  settings.providers=settings.providers.map(p=>p.id===id?next:p);await settingsStore.save(settings);hub=null;return next;
 });
 ipcMain.handle("secrets:set-provider-key",async(_e,providerId:string,key:string)=>{
  const ref=providerSecretRefs[providerId];if(!ref||typeof key!=="string"||key.trim().length<8)throw new Error("Enter a valid API key.");
  await secrets.setSecret(ref,key.trim());hub=null;return {success:true as const};
 });
 ipcMain.handle("secrets:has-provider-key",async(_e,providerId:string)=>{const ref=providerSecretRefs[providerId];return ref?secrets.hasSecret(ref):false;});
 ipcMain.handle("models:refresh",async()=>{
  const current=await getHub();
  const [textResult,creativeResult]=await Promise.all([current.registry.refresh(),current.creativeCatalog.discoverAll()]);
  return {models:current.registry.getFreeModels(),issues:textResult.issues,creativeModels:creativeResult.models,creativeIssues:creativeResult.issues};
 });
 ipcMain.handle("agents:orchestrate",async(_e,input:Record<string,unknown>)=>{
  const current=await getHub();
  if(!input||typeof input!=="object"||typeof input.objective!=="string")throw new Error("Invalid agent orchestration request.");
  const allowedRoles=new Set(["architect","planner","coder","reviewer"]);
  const roles=Array.isArray(input.roles)?input.roles.filter((role):role is "architect"|"planner"|"coder"|"reviewer"=>typeof role==="string"&&allowedRoles.has(role)):undefined;
  return current.orchestrator.run({
   objective:input.objective,
   context:typeof input.context==="string"?input.context:undefined,
   roles,
   reasoningEffort:(["low","medium","high","max"].includes(String(input.reasoningEffort))?String(input.reasoningEffort):"high") as ThinkingEffort
  });
 });
 ipcMain.handle("chat:send",async(_e,messages:ChatMessage[],thinking:string,requestedModelId?:string)=>{
  const current=await getHub();
  if(!Array.isArray(messages)||messages.length===0||messages.length>90)throw new Error("Invalid conversation payload.");
  if(messages.some(m=>!m||!["system","user","assistant","tool"].includes(m.role)||typeof m.content!=="string"))throw new Error("Invalid conversation message.");
  const root=workspace.getRoot(),effort=(["low","medium","high","max"].includes(thinking)?thinking:"high") as ThinkingEffort;
  const selected=requestedModelId?current.registry.getFreeModels().find(model=>model.id===requestedModelId&&model.capabilities.tools):undefined;if(requestedModelId&&!selected)throw new Error("Selected model is no longer eligible in the live free tool-calling catalogue.");const assignment=selected?{...current.assignments.get("coder"),primaryModelId:selected.id}:undefined;const result=await current.executor.execute("coder",{messages,tools:root?AGENT_TOOLS:undefined,reasoningEffort:effort,maxTokens:effort==="max"?8192:4096},{assignment});
  return {content:result.content,modelId:result.modelId,providerId:result.providerId,toolCalls:result.toolCalls.slice(0,6).map(call=>validateToolCall(call,root??""))};
 });
 ipcMain.handle("agent-tool:approve",async(_e,requestId:string)=>{
  const action=pendingAgentActions.get(requestId);if(!action)throw new Error("Tool approval is missing, expired or already used.");
  if(Date.now()-action.createdAt>5*60_000){pendingAgentActions.delete(requestId);throw new Error("Proposal expired. Ask the agent for a fresh one.");}
  if(workspace.getRoot()!==action.workspaceRoot){pendingAgentActions.delete(requestId);throw new Error("Active workspace changed; request a fresh proposal.");}
  pendingAgentActions.delete(requestId);
  const result=await executeApprovedAgentAction(action);
  return {requestId,toolCallId:action.toolCallId,name:action.name,result};
 });
 ipcMain.handle("agent-tool:reject",async(_e,requestId:string)=>{
  const action=pendingAgentActions.get(requestId);if(!action)throw new Error("Tool request is missing, expired or already used.");
  pendingAgentActions.delete(requestId);
  return {requestId,toolCallId:action.toolCallId,name:action.name,result:"The user rejected this proposed action. Do not claim it was executed."};
 });
 ipcMain.handle("creative:generate",async(_e,request:Record<string,unknown>)=>{
  const current=await getHub(),modality=String(request.modality??""),prompt=String(request.prompt??""),modelId=String(request.modelId??"");
  if(prompt.length>20_000)throw new Error("Prompt is too long.");
  if(modality==="embedding"){
   const result=await current.embeddings.embed(prompt);
   const payload=result.result as {embeddings?:number[][];data?:Array<{embedding?:number[]}>};
   const vector=payload?.embeddings?.[0]??payload?.data?.[0]?.embedding;
   return {success:true as const,embedding:{provider:result.provider,modelId:result.modelId,dimensions:vector?.length??0,preview:vector?.slice(0,12)??[]},modelId:result.modelId,provider:result.provider};
  }
  if(modality==="image"){
   const result=await current.media.generateImage(prompt,modelId||"black-forest-labs/flux.1-schnell",Math.max(512,Math.min(1536,Number(request.width)||1024)),Math.max(512,Math.min(1536,Number(request.height)||1024)));
   return saveMedia(result.data,result.contentType,"image",modelId||"black-forest-labs/flux.1-schnell","Pollinations",true);
  }
  if(modality==="video"){
   if(modelId==="nvidia/cosmos3-nano"){
    const result=await current.cosmosVideo.generateVideo(prompt,{resolution:"480_16_9",numFrames:Math.max(25,Math.min(197,Number(request.numFrames)||25)),fps:Math.max(1,Math.min(60,Number(request.fps)||24))});
    return saveMedia(result.data,result.contentType,"cosmos3-nano-video",result.modelId,"NVIDIA");
   }
   const result=await current.media.generateVideo(prompt,modelId,Math.max(1,Math.min(20,Number(request.durationSeconds)||5)));
   return saveMedia(result.data,result.contentType,"video",modelId,"Pollinations");
  }
  if(modality==="3d"){
   const result=await current.media.generate3dFromImage(String(request.imageUrl??""),modelId||"sandflow/sand3d-instant-v1");
   return saveMedia(result.data,result.contentType,"3d-model",modelId||"sandflow/sand3d-instant-v1","Pollinations");
  }
  if(modality==="audio"){
   const rawOptions=request.audioOptions&&typeof request.audioOptions==="object"?request.audioOptions as Record<string,unknown>:{};
   const result=await current.media.generateAudio(prompt,modelId,request.voice?String(request.voice):undefined,{
    music:rawOptions.music===true,
    duration:typeof rawOptions.duration==="number"?rawOptions.duration:undefined,
    seconds:typeof rawOptions.seconds==="number"?rawOptions.seconds:undefined,
    steps:typeof rawOptions.steps==="number"?rawOptions.steps:undefined,
    instrumental:typeof rawOptions.instrumental==="boolean"?rawOptions.instrumental:undefined,
    negativePrompt:typeof rawOptions.negativePrompt==="string"?rawOptions.negativePrompt:undefined,
    seed:typeof rawOptions.seed==="number"?rawOptions.seed:undefined
   });
   return saveMedia(result.data,result.contentType,rawOptions.music===true?"music":"audio",modelId,"Pollinations");
  }
  throw new Error("Unsupported creative modality.");
 });
 ipcMain.handle("creative:transcribe",async(_e,name:string,bytes:ArrayBuffer,modelId:string)=>{
  const current=await getHub();return current.media.transcribeAudio(new Blob([bytes]),name,modelId);
 });
 ipcMain.handle("creative:open-output",async(_e,path:string)=>{
  const message=await shell.openPath(safeOutputPath(path));if(message)throw new Error(message);return {success:true as const};
 });

 ipcMain.handle("video:import",async()=>{
  if(!activeWindow||activeWindow.isDestroyed())throw new Error("Desktop window unavailable.");
  return chooseVideoFile(activeWindow);
 });
 ipcMain.handle("video:toolchain-status",async()=>checkVideoToolchain());
 ipcMain.handle("video:plan",async(_e,input:Record<string,unknown>)=>{
  const prompt=String(input.prompt??"").trim(),assetName=String(input.assetName??"Selected video");
  if(!prompt||prompt.length>4000)throw new Error("Describe the video edit in 1–4000 characters.");
  const duration=Math.max(0,Math.min(86_400,Number(input.durationSeconds)||0));
  const current=await getHub(),models=current.registry.getFreeModels(),requested=String(input.modelId??"");
  const selected=(requested?models.find(model=>model.id===requested):undefined)??models.find(model=>model.id==="z-ai/glm-5.3:free")??models.find(model=>model.providerId==="openrouter")??models[0];
  if(!selected)throw new Error("No eligible free chat model is available. Connect a provider and refresh the model catalogue.");
  const adapter=current.registry.getAdapter(selected.providerId),provider=current.registry.getProviderConfig(selected.providerId);if(!adapter||!provider)throw new Error("The selected model provider is unavailable.");
  await current.quota.reserve(selected,provider);
  const tier=String(input.thinking??"high");
  const desired=(["low","medium","high","max"].includes(tier)?tier:"high") as ThinkingEffort;
  const effort=selected.reasoningEfforts?.includes(desired)?desired:desired==="max"?(["max","high","medium","low"] as const).find(level=>selected.reasoningEfforts?.includes(level)):undefined;
  const system:ChatMessage={role:"system",content:"You are the MASTERGRAVITY Video Editor planning assistant. Convert the user's natural-language instruction into a safe, precise edit plan for the selected video. Return ONLY valid JSON with exactly this shape: {\"reply\":\"short helpful explanation\",\"operations\":[...]}. Supported operations ONLY: {\"type\":\"trim\",\"startSeconds\":number,\"endSeconds\":number}; {\"type\":\"aspect\",\"ratio\":\"16:9\"|\"9:16\"|\"1:1\"}; {\"type\":\"speed\",\"factor\":number from 0.5 to 2}; {\"type\":\"mute\"}; {\"type\":\"fadeIn\",\"seconds\":number from 0.1 to 10}; {\"type\":\"volume\",\"level\":number from 0 to 2}. Do not invent clip content, speech, timestamps, or unsupported editing tools. Only propose an operation when the instruction and known duration justify it. For transcript-based silence removal, word-level captions, motion graphics, background replacement or multi-track compositing, say clearly that this version does not implement that operation and return an empty operations array. Never place a file path or shell command in operations. The user will review and approve the plan before rendering."};
  const user:ChatMessage={role:"user",content:"Selected video: "+assetName+"\nDuration seconds: "+(duration>0?duration:"not yet detected")+"\nEdit request: "+prompt};
  const response=await adapter.chat({modelId:selected.id,messages:[system,user],temperature:0.15,maxTokens:1400,...(effort?{reasoningEffort:effort}:{})});
  const match=response.content.trim().match(/\{[\s\S]*\}/);if(!match)throw new Error("The selected model did not return a valid edit plan. Try a more specific instruction.");
  let parsed:unknown;try{parsed=JSON.parse(match[0]);}catch{throw new Error("The AI edit plan was not valid JSON. Please try again.");}
  if(!parsed||typeof parsed!=="object"||Array.isArray(parsed))throw new Error("The AI returned an invalid edit plan.");
  const obj=parsed as Record<string,unknown>,operations=validateVideoEditOperations(obj.operations,duration>0?duration:86_400);
  return {reply:typeof obj.reply==="string"?obj.reply.slice(0,1800):"Review the proposed video edit.",operations,modelId:response.modelId,providerId:response.providerId};
 });
 ipcMain.handle("video:render",async(_e,input:Record<string,unknown>)=>{
  const assetId=String(input.assetId??""),operations=validateVideoEditOperations(input.operations);
  if(!operations.length)throw new Error("Add at least one edit before rendering.");
  return renderVideoEdit(assetId,operations);
 });
 ipcMain.handle("video:open-output",async(_e,path:string)=>{
  const message=await shell.openPath(safeOutputPath(path));if(message)throw new Error(message);return {success:true as const};
 });
 ipcMain.handle("realtime:start",async(_e,modelId:string)=>{
  const current=await getHub();if(realtime)realtime.close();
  const config=await current.media.buildRealtimeSession(modelId),socket=new WebSocket(config.url,{headers:config.headers});realtime=socket;
  await new Promise<void>((resolveOpen,reject)=>{
   const timer=setTimeout(()=>reject(new Error("Realtime connection timed out.")),20_000);
   socket.once("open",()=>{clearTimeout(timer);resolveOpen();});socket.once("error",error=>{clearTimeout(timer);reject(error);});
  });
  socket.on("message",data=>{if(activeWindow&&!activeWindow.isDestroyed())activeWindow.webContents.send("realtime:message",data.toString());});
  socket.on("close",()=>{if(realtime===socket)realtime=null;});
  return {connected:true as const,modelId};
 });
 ipcMain.handle("realtime:send",async(_e,event:Record<string,unknown>)=>{
  if(!realtime||realtime.readyState!==WebSocket.OPEN)throw new Error("Realtime session is not connected.");realtime.send(JSON.stringify(event));return {sent:true as const};
 });
 ipcMain.handle("realtime:stop",async()=>{if(realtime)realtime.close();realtime=null;return {stopped:true as const};});
}
