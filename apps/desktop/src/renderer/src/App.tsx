import {useCallback,useEffect,useMemo,useState} from "react";
import {Activity,Bot,ChevronDown,Code2,Cpu,FolderOpen,GitBranch,Globe2,PanelLeftClose,PanelRightClose,Plus,Settings2,Sparkles,TerminalSquare,WandSparkles,X} from "lucide-react";
import type {ChatMessage} from "../../../../../packages/model-hub/src/types";
import FileTree from "./components/FileTree";
import EditorPane from "./components/EditorPane";
import ChatPanel,{type ChatItem} from "./components/ChatPanel";
import TerminalPanel from "./components/TerminalPanel";
import ModelHubPanel from "./components/ModelHubPanel";
import CreativeStudio from "./components/CreativeStudio";
import SourceControlPanel from "./components/SourceControlPanel";
import AgentStudio from "./components/AgentStudio";
import WebsiteBuilder from "./components/WebsiteBuilder";
import type {WorkspaceNode,ModelRefreshResult,DesktopSettings,PendingToolCall} from "../../shared/types";
type View="workspace"|"models"|"creative"|"source"|"agents"|"builder";
interface OpenFile{path:string;content:string;savedContent:string;}
export default function App(){
 const [view,setView]=useState<View>("workspace"),[workspace,setWorkspace]=useState<{root:string;tree:WorkspaceNode[]}|null>(null);
 const [openFiles,setOpenFiles]=useState<OpenFile[]>([]),[activePath,setActivePath]=useState<string|null>(null);
 const [chatMessages,setChatMessages]=useState<ChatItem[]>([]),[conversation,setConversation]=useState<ChatMessage[]>([]);
 const [thinking,setThinking]=useState("high"),[chatBusy,setChatBusy]=useState(false),[terminalOpen,setTerminalOpen]=useState(false),[websiteMode,setWebsiteMode]=useState(false),[creativeRequest,setCreativeRequest]=useState("");
 const [sidebarOpen,setSidebarOpen]=useState(true),[rightOpen,setRightOpen]=useState(true),[settings,setSettings]=useState<DesktopSettings|null>(null);
 const [modelData,setModelData]=useState<ModelRefreshResult|null>(null),[loadingModels,setLoadingModels]=useState(false),[status,setStatus]=useState("Ready"),[error,setError]=useState("");
 const activeFile=openFiles.find(file=>file.path===activePath)??null,dirtyCount=openFiles.filter(file=>file.content!==file.savedContent).length;
 const loadSettings=useCallback(async()=>{try{setSettings(await window.mastergravity.getSettings());}catch(e){setError(e instanceof Error?e.message:String(e));}},[]);
 const refreshModels=useCallback(async()=>{setLoadingModels(true);setError("");try{const result=await window.mastergravity.refreshModels();setModelData(result);setStatus("Model catalog refreshed");}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setLoadingModels(false);}},[]);
 useEffect(()=>{void loadSettings();void window.mastergravity.getWorkspace().then(setWorkspace).catch((e:unknown)=>setError(e instanceof Error?e.message:String(e)));},[loadSettings]);
 useEffect(()=>{if(settings)setThinking(settings.defaultThinking);},[settings?.defaultThinking]);
 useEffect(()=>{if(settings?.autoRefreshModels&&!modelData)void refreshModels();},[settings?.autoRefreshModels,modelData,refreshModels]);
 useEffect(()=>{const onKeyDown=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){event.preventDefault();void saveActiveFile();}if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="p"){event.preventDefault();setView("workspace");}if((event.ctrlKey||event.metaKey)&&event.key===","){event.preventDefault();setView("models");}};window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);});
 const openWorkspace=async()=>{try{const snapshot=await window.mastergravity.openWorkspace();if(snapshot){setWorkspace(snapshot);setOpenFiles([]);setActivePath(null);setConversation([]);setChatMessages([]);setView("workspace");setStatus("Workspace opened");}}catch(e){setError(e instanceof Error?e.message:String(e));}};
 const openFile=async(path:string)=>{if(openFiles.some(file=>file.path===path)){setActivePath(path);return;}try{const file=await window.mastergravity.readFile(path);setOpenFiles(old=>[...old,{path:file.path,content:file.content,savedContent:file.content}]);setActivePath(path);setStatus("Opened "+path);}catch(e){setError(e instanceof Error?e.message:String(e));}};
 const updateActiveFile=(content:string)=>{if(activePath)setOpenFiles(old=>old.map(file=>file.path===activePath?{...file,content}:file));};
 async function saveActiveFile(){if(!activeFile)return;try{await window.mastergravity.saveFile(activeFile.path,activeFile.content);setOpenFiles(old=>old.map(file=>file.path===activeFile.path?{...file,savedContent:file.content}:file));setStatus("Saved "+activeFile.path);}catch(e){setError(e instanceof Error?e.message:String(e));}}
 const createFile=async()=>{if(!workspace){await openWorkspace();return;}const name=window.prompt("New file path (relative to workspace):","src/new-file.ts");if(!name)return;try{const result=await window.mastergravity.createFile(name);setWorkspace(old=>old?{...old,tree:result.tree}:old);await openFile(name);}catch(e){setError(e instanceof Error?e.message:String(e));}};
 const requestModelResponse=async(turn:ChatMessage[],builderMode=websiteMode)=>{
  setChatBusy(true);setError("");
  try{
   const context=builderMode?"A project workspace has been opened for this website task. Inspect its files with the available tools before proposing changes. Active file: "+(activeFile?.path??"none")+". User approval is mandatory before writes.":workspace?"Active workspace: "+workspace.root+". Active file: "+(activeFile?.path??"none")+". You may inspect project files and propose file changes, but user approval is mandatory before writes.":"No workspace is open. Answer normally; do not request workspace tools.";
   const system:ChatMessage={role:"system",content:"You are MASTERGRAVITY, a careful coding agent. Inspect project context with list_project_files/read_project_file before assumptions. For source changes use propose_file_edit/create_project_file. Every write requires explicit user approval. Never execute commands or delete files. Never claim an action completed without a successful tool result. Keep proposals focused and explain why. "+(builderMode?"You are also acting as a senior full-stack website builder. Build complete cohesive websites, not isolated snippets. Inspect package files and existing architecture first; reuse the project stack; create all needed files in sensible stages; ensure responsive layout, accessibility, real interactions, polished visual hierarchy, and useful README run instructions. Never invent a successful preview; ask the user to run the exact command through the integrated terminal, then use the preview URL.":"")+context};
   const effort=thinking==="medium"?"high":thinking;
   const result=await window.mastergravity.sendChat([system,...turn],effort);
   const calls:PendingToolCall[]=result.toolCalls??[];
   const assistant:ChatMessage={role:"assistant",content:result.content??"",toolCalls:calls.map(call=>({id:call.toolCallId,name:call.name,arguments:call.arguments}))};
   const blocked:ChatMessage[]=calls.filter(call=>call.status==="rejected").map(call=>({role:"tool",name:call.name,toolCallId:call.toolCallId,content:call.reason??"Tool request blocked."}));
   const next=[...turn,assistant,...blocked];setConversation(next);
   setChatMessages(old=>[...old,{role:"assistant",content:result.content||(calls.length?"The agent is requesting permission to use project tools.":"(The model returned no text.)"),modelId:result.modelId,providerId:result.providerId,toolCalls:calls}]);
   setStatus("Response from "+result.modelId);
  }catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setChatBusy(false);}
 };
 const sendChat=async(text:string,builderMode=websiteMode)=>{if(chatBusy)return;const lower=text.toLowerCase();const action=/(create|make|generate|produce|හදන්න|හදලා|නිර්මාණය|සකස් කරන්න)/i.test(text);const media=action&&(/\b(video|clip|movie|වීඩියෝ)\b/i.test(lower)? "video":/\b(image|picture|photo|පින්තූර|ඡායාරූප)\b/i.test(lower)? "image":/\b(3d|three[- ]?d|model asset)\b/i.test(lower)? "3d":/\b(music|song|audio|voice|sound|ගීත|සින්දුව|සංගීත|හඬ|හඬපට)\b/i.test(lower)? "audio":"");if(media){setCreativeRequest(text);setView("creative");setWebsiteMode(false);setStatus("Creative request prepared — choose a model and generate");return;}setWebsiteMode(builderMode);const next=[...conversation,{role:"user" as const,content:text}];setConversation(next);setChatMessages(old=>[...old,{role:"user",content:text}]);await requestModelResponse(next,builderMode);};
 const startWebsiteBuild=async(prompt:string)=>{if(chatBusy)return;let active=workspace;if(!active){try{const snapshot=await window.mastergravity.openWorkspace();if(!snapshot)return;active=snapshot;setWorkspace(snapshot);setStatus("Website workspace opened");}catch(e){setError(e instanceof Error?e.message:String(e));return;}}setView("workspace");setRightOpen(true);await sendChat(prompt,true);};
 const refreshWorkspace=async(path?:string)=>{try{const snapshot=await window.mastergravity.getWorkspace();if(snapshot)setWorkspace(snapshot);if(path&&openFiles.some(file=>file.path===path)){const file=await window.mastergravity.readFile(path);setOpenFiles(old=>old.map(item=>item.path===path?{...item,content:file.content,savedContent:file.content}:item));}}catch(e){setError(e instanceof Error?e.message:String(e));}};
 const approveToolCall=async(messageIndex:number,call:PendingToolCall)=>{
  if(chatBusy||call.status!=="pending")return;setChatBusy(true);setError("");
  try{
   const result=await window.mastergravity.approveToolCall(call.requestId);
   setChatMessages(old=>old.map((message,index)=>index===messageIndex?{...message,toolCalls:message.toolCalls?.map(item=>item.requestId===call.requestId?{...item,status:"approved",resultSummary:result.result.slice(0,1200)}:item)}:message));
   let path:string|undefined;try{const args=JSON.parse(call.arguments||"{}") as Record<string,unknown>;if(typeof args.path==="string")path=args.path;}catch{}
   await refreshWorkspace(path);
   const next=[...conversation,{role:"tool" as const,name:result.name,toolCallId:result.toolCallId,content:result.result}];setConversation(next);await requestModelResponse(next);
  }catch(e){
   setError(e instanceof Error?e.message:String(e));
   setChatMessages(old=>old.map((message,index)=>index===messageIndex?{...message,toolCalls:message.toolCalls?.map(item=>item.requestId===call.requestId?{...item,status:"rejected",reason:"Approval failed: "+(e instanceof Error?e.message:String(e))}:item)}:message));
  }finally{setChatBusy(false);}
 };
 const rejectToolCall=async(messageIndex:number,call:PendingToolCall)=>{
  if(chatBusy||call.status!=="pending")return;setChatBusy(true);setError("");
  try{
   const result=await window.mastergravity.rejectToolCall(call.requestId);
   setChatMessages(old=>old.map((message,index)=>index===messageIndex?{...message,toolCalls:message.toolCalls?.map(item=>item.requestId===call.requestId?{...item,status:"rejected",resultSummary:result.result}:item)}:message));
   const next=[...conversation,{role:"tool" as const,name:result.name,toolCallId:result.toolCallId,content:result.result}];setConversation(next);await requestModelResponse(next);
  }catch(e){setError(e instanceof Error?e.message:String(e));}
  finally{setChatBusy(false);}
 };
 const enabledCount=useMemo(()=>settings?.providers.filter(p=>p.enabled).length??0,[settings]);
 return <div className={"app-shell "+(settings?.theme==="graphite"?"theme-graphite":"theme-midnight")}>
  <header className="topbar">
   <div className="brand-lockup"><div className="brand-symbol"><Sparkles size={18}/></div><div className="brand-name">MASTER<span>GRAVITY</span><small>AI DEVELOPMENT ENVIRONMENT</small></div></div>
   <div className="topbar-project"><button className="project-picker" onClick={()=>void openWorkspace()}><FolderOpen size={15}/><span>{workspace?workspace.root.split(/[\\/]/).pop():"Open workspace"}</span><ChevronDown size={12}/></button><span className="branch-indicator"><GitBranch size={13}/> main</span>{dirtyCount>0&&<span className="dirty-count">{dirtyCount} unsaved</span>}</div>
   <div className="topbar-actions"><button className="top-action" onClick={()=>setView("builder")}><Globe2 size={15}/><span>Website Builder</span></button><button className="top-action" onClick={()=>setView("models")}><Cpu size={15}/><span>Models</span></button><button className="top-action" onClick={()=>setView("creative")}><WandSparkles size={15}/><span>Studio</span></button><button className="top-action" onClick={()=>setTerminalOpen(v=>!v)}><TerminalSquare size={15}/><span>Terminal</span></button><div className="top-divider"/><button className="icon-button" title="Toggle Explorer" onClick={()=>setSidebarOpen(v=>!v)}><PanelLeftClose size={16}/></button><button className="icon-button" title="Toggle Agent panel" onClick={()=>setRightOpen(v=>!v)}><PanelRightClose size={16}/></button></div>
  </header>
  <div className="workbench">
   <nav className="activity-rail"><button className={view==="builder"?"rail-button active":"rail-button"} title="AI Website Builder" onClick={()=>setView("builder")}><Globe2 size={19}/></button><button className={view==="workspace"?"rail-button active":"rail-button"} title="Explorer / Editor" onClick={()=>setView("workspace")}><Code2 size={19}/></button><button className={view==="source"?"rail-button active":"rail-button"} title="Source Control" onClick={()=>setView("source")}><GitBranch size={19}/></button><button className={view==="agents"?"rail-button active":"rail-button"} title="Multi-Agent Studio" onClick={()=>setView("agents")}><Bot size={19}/></button><button className={view==="models"?"rail-button active":"rail-button"} title="Model Hub" onClick={()=>setView("models")}><Cpu size={19}/></button><button className={view==="creative"?"rail-button active":"rail-button"} title="Creative Studio" onClick={()=>setView("creative")}><WandSparkles size={19}/></button><div className="rail-spacer"/><button className="rail-button" title="Refresh model catalog" onClick={()=>void refreshModels()}><Activity size={18}/></button><button className="rail-button" title="Provider settings" onClick={()=>setView("models")}><Settings2 size={18}/></button></nav>
   {view==="workspace"?<>
    {sidebarOpen&&<aside className="explorer-panel"><div className="explorer-heading"><span>EXPLORER</span><div><button className="icon-button" title="New file" onClick={()=>void createFile()}><Plus size={15}/></button><button className="icon-button" title="Open folder" onClick={()=>void openWorkspace()}><FolderOpen size={15}/></button></div></div><div className="workspace-label"><ChevronDown size={13}/><span>{workspace?workspace.root.split(/[\\/]/).pop()?.toUpperCase():"NO WORKSPACE"}</span></div>{workspace?<FileTree nodes={workspace.tree} selectedPath={activePath} onOpen={path=>void openFile(path)}/>:<div className="explorer-empty"><FolderOpen size={23}/><p>No folder opened</p><button className="secondary-button" onClick={()=>void openWorkspace()}>Open Folder</button></div>}<div className="explorer-bottom"><span className="status-dot"/>{workspace?"Workspace ready":"Waiting for workspace"}</div></aside>}
    <main className="center-workspace"><div className="editor-tabs">{openFiles.map(file=><button key={file.path} className={"editor-tab-chip "+(file.path===activePath?"selected":"")} onClick={()=>setActivePath(file.path)}><span className="file-dot"/><span>{file.path.split("/").pop()}</span>{file.content!==file.savedContent&&<i/>}<span className="tab-close" onClick={event=>{event.stopPropagation();setOpenFiles(old=>old.filter(item=>item.path!==file.path));if(activePath===file.path)setActivePath(null);}}><X size={12}/></span></button>)}{openFiles.length===0&&<span className="tabs-empty">EDITOR</span>}</div><EditorPane path={activeFile?.path??null} content={activeFile?.content??""} dirty={Boolean(activeFile&&activeFile.content!==activeFile.savedContent)} onChange={updateActiveFile} onSave={()=>void saveActiveFile()}/><TerminalPanel open={terminalOpen} onToggle={()=>setTerminalOpen(v=>!v)}/></main>
    {rightOpen&&<ChatPanel messages={chatMessages} thinking={thinking} busy={chatBusy} onThinkingChange={setThinking} onSend={sendChat} onApproveToolCall={approveToolCall} onRejectToolCall={rejectToolCall}/>}
   </>:view==="builder"?<main className="full-panel"><WebsiteBuilder busy={chatBusy} workspaceName={workspace?.root.split(/[\\/]/).pop()??null} onBuild={prompt=>void startWebsiteBuild(prompt)}/></main>:view==="models"?<main className="full-panel"><ModelHubPanel settings={settings} modelData={modelData} loading={loadingModels} onRefresh={refreshModels} onSettingsSaved={loadSettings} onModelsChanged={setModelData}/></main>:view==="creative"?<main className="full-panel"><CreativeStudio models={modelData?.creativeModels??[]} settings={settings} onRefresh={refreshModels} refreshing={loadingModels} initialRequest={creativeRequest}/></main>:view==="source"?<main className="full-panel"><SourceControlPanel workspaceOpen={Boolean(workspace)}/></main>:<main className="full-panel"><AgentStudio workspaceRoot={workspace?.root??null} activeFile={activeFile?{path:activeFile.path,content:activeFile.content}:null}/></main>}
  </div>
  <footer className="statusbar"><div><span className="status-dot"/><span>{status}</span></div><div className="status-middle">{workspace?workspace.root:"No workspace selected"}</div><div><span>{modelData?.models.length??0} free text models</span><span className="status-separator">·</span><span>{modelData?.creativeModels.length??0} creative models</span><span className="status-separator">·</span><span>{enabledCount} providers on</span></div></footer>
  {error&&<div className="toast-error"><span>{error}</span><button onClick={()=>setError("")}><X size={15}/></button></div>}
 </div>;
}
