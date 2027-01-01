import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ChevronDown, Code2, Cpu, FolderOpen, GitBranch, PanelLeftClose, PanelRightClose, Plus, Settings2, Sparkles, TerminalSquare, WandSparkles, X } from "lucide-react";
import FileTree from "./components/FileTree";
import EditorPane from "./components/EditorPane";
import ChatPanel, { type ChatItem } from "./components/ChatPanel";
import TerminalPanel from "./components/TerminalPanel";
import ModelHubPanel from "./components/ModelHubPanel";
import CreativeStudio from "./components/CreativeStudio";
import type { WorkspaceNode, ModelRefreshResult, DesktopSettings } from "../../shared/types";

type View = "workspace" | "models" | "creative";
interface OpenFile { path: string; content: string; savedContent: string; }

export default function App() {
  const [view,setView]=useState<View>("workspace");
  const [workspace,setWorkspace]=useState<{root:string;tree:WorkspaceNode[]}|null>(null);
  const [openFiles,setOpenFiles]=useState<OpenFile[]>([]);
  const [activePath,setActivePath]=useState<string|null>(null);
  const [chatMessages,setChatMessages]=useState<ChatItem[]>([]);
  const [thinking,setThinking]=useState("high");
  const [chatBusy,setChatBusy]=useState(false);
  const [terminalOpen,setTerminalOpen]=useState(false);
  const [sidebarOpen,setSidebarOpen]=useState(true);
  const [rightOpen,setRightOpen]=useState(true);
  const [settings,setSettings]=useState<DesktopSettings|null>(null);
  const [modelData,setModelData]=useState<ModelRefreshResult|null>(null);
  const [loadingModels,setLoadingModels]=useState(false);
  const [status,setStatus]=useState("Ready");
  const [error,setError]=useState("");
  const activeFile=openFiles.find(file=>file.path===activePath)??null;
  const dirtyCount=openFiles.filter(file=>file.content!==file.savedContent).length;

  const loadSettings=useCallback(async()=>{try{setSettings(await window.mastergravity.getSettings());}catch(reason){setError(String(reason));}},[]);
  const refreshModels=useCallback(async()=>{
    setLoadingModels(true);setError("");
    try{const result=await window.mastergravity.refreshModels();setModelData(result);setStatus("Model catalog refreshed");}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
    finally{setLoadingModels(false);}
  },[]);
  useEffect(()=>{void loadSettings();void window.mastergravity.getWorkspace().then(setWorkspace).catch(reason=>setError(String(reason)));},[loadSettings]);
  useEffect(()=>{
    const onKeyDown=(event:KeyboardEvent)=>{
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="s"){event.preventDefault();void saveActiveFile();}
      if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="p"){event.preventDefault();setView("workspace");}
    };
    window.addEventListener("keydown",onKeyDown);return()=>window.removeEventListener("keydown",onKeyDown);
  });

  const openWorkspace=async()=>{
    try{const snapshot=await window.mastergravity.openWorkspace();if(snapshot){setWorkspace(snapshot);setOpenFiles([]);setActivePath(null);setView("workspace");setStatus("Workspace opened");}}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
  };
  const openFile=async(path:string)=>{
    if(openFiles.some(file=>file.path===path)){setActivePath(path);return;}
    try{const file=await window.mastergravity.readFile(path);setOpenFiles(current=>[...current,{path:file.path,content:file.content,savedContent:file.content}]);setActivePath(path);setStatus("Opened "+path);}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
  };
  const updateActiveFile=(content:string)=>{if(activePath)setOpenFiles(current=>current.map(file=>file.path===activePath?{...file,content}:file));};
  async function saveActiveFile(){
    if(!activeFile)return;
    try{await window.mastergravity.saveFile(activeFile.path,activeFile.content);setOpenFiles(current=>current.map(file=>file.path===activeFile.path?{...file,savedContent:file.content}:file));setStatus("Saved "+activeFile.path);}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
  }
  const createFile=async()=>{
    if(!workspace){await openWorkspace();return;}
    const name=window.prompt("New file path (relative to workspace):","src/new-file.ts");if(!name)return;
    try{const result=await window.mastergravity.createFile(name);setWorkspace(current=>current?{...current,tree:result.tree}:current);await openFile(name);}
    catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
  };
  const sendChat=async(text:string)=>{
    if(chatBusy)return;
    const next=[...chatMessages,{role:"user" as const,content:text}];setChatMessages(next);setChatBusy(true);setError("");
    try{
      const context=workspace?"Active workspace: "+workspace.root+". Active file: "+(activeFile?.path??"none")+".":"No workspace is open.";
      const messages=[{role:"system" as const,content:"You are MASTERGRAVITY, an AI coding assistant. Be accurate. Do not claim to have changed files unless a file-edit tool actually did it. "+context},...next.map(message=>({role:message.role,content:message.content}))];
      const result=await window.mastergravity.sendChat(messages,thinking);
      setChatMessages(current=>[...current,{role:"assistant",content:result.content||"(The model returned no text.)",modelId:result.modelId,providerId:result.providerId}]);
      setStatus("Response from "+result.modelId);
    }catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
    finally{setChatBusy(false);}
  };
  const selectedProviderCount=useMemo(()=>settings?.providers.filter(provider=>provider.enabled).length??0,[settings]);
  return <div className="app-shell">
    <header className="topbar">
      <div className="brand-lockup"><div className="brand-symbol"><Sparkles size={18}/></div><div className="brand-name">MASTER<span>GRAVITY</span><small>AI DEVELOPMENT ENVIRONMENT</small></div></div>
      <div className="topbar-project"><button className="project-picker" onClick={()=>void openWorkspace()}><FolderOpen size={15}/><span>{workspace?workspace.root.split(/[\\/]/).pop():"Open workspace"}</span><ChevronDown size={12}/></button><span className="branch-indicator"><GitBranch size={13}/> main</span>{dirtyCount>0&&<span className="dirty-count">{dirtyCount} unsaved</span>}</div>
      <div className="topbar-actions"><button className="top-action" onClick={()=>setView("models")}><Cpu size={15}/><span>Models</span></button><button className="top-action" onClick={()=>setView("creative")}><WandSparkles size={15}/><span>Studio</span></button><button className="top-action" onClick={()=>setTerminalOpen(value=>!value)}><TerminalSquare size={15}/><span>Terminal</span></button><div className="top-divider"/><button className="icon-button" title="Toggle Explorer" onClick={()=>setSidebarOpen(value=>!value)}><PanelLeftClose size={16}/></button><button className="icon-button" title="Toggle Agent panel" onClick={()=>setRightOpen(value=>!value)}><PanelRightClose size={16}/></button></div>
    </header>
    <div className="workbench">
      <nav className="activity-rail">
        <button className={view==="workspace"?"rail-button active":"rail-button"} title="Explorer / Editor" onClick={()=>setView("workspace")}><Code2 size={19}/></button>
        <button className={view==="models"?"rail-button active":"rail-button"} title="Model Hub" onClick={()=>setView("models")}><Cpu size={19}/></button>
        <button className={view==="creative"?"rail-button active":"rail-button"} title="Creative Studio" onClick={()=>setView("creative")}><WandSparkles size={19}/></button>
        <div className="rail-spacer"/><button className="rail-button" title="Refresh model catalog" onClick={()=>void refreshModels()}><Activity size={18}/></button><button className="rail-button" title="Provider settings" onClick={()=>setView("models")}><Settings2 size={18}/></button>
      </nav>
      {view==="workspace"?<>
        {sidebarOpen&&<aside className="explorer-panel"><div className="explorer-heading"><span>EXPLORER</span><div><button className="icon-button" title="New file" onClick={()=>void createFile()}><Plus size={15}/></button><button className="icon-button" title="Open folder" onClick={()=>void openWorkspace()}><FolderOpen size={15}/></button></div></div><div className="workspace-label"><ChevronDown size={13}/><span>{workspace?workspace.root.split(/[\\/]/).pop()?.toUpperCase():"NO WORKSPACE"}</span></div>{workspace?<FileTree nodes={workspace.tree} selectedPath={activePath} onOpen={path=>void openFile(path)}/>:<div className="explorer-empty"><FolderOpen size={23}/><p>No folder opened</p><button className="secondary-button" onClick={()=>void openWorkspace()}>Open Folder</button></div>}<div className="explorer-bottom"><span className="status-dot"/>{workspace?"Workspace ready":"Waiting for workspace"}</div></aside>}
        <main className="center-workspace"><div className="editor-tabs">{openFiles.map(file=><button key={file.path} className={"editor-tab-chip "+(file.path===activePath?"selected":"")} onClick={()=>setActivePath(file.path)}><span className="file-dot"/><span>{file.path.split("/").pop()}</span>{file.content!==file.savedContent&&<i/>}<span className="tab-close" onClick={event=>{event.stopPropagation();setOpenFiles(current=>current.filter(item=>item.path!==file.path));if(activePath===file.path)setActivePath(null);}}><X size={12}/></span></button>)}{openFiles.length===0&&<span className="tabs-empty">EDITOR</span>}</div><EditorPane path={activeFile?.path??null} content={activeFile?.content??""} dirty={Boolean(activeFile&&activeFile.content!==activeFile.savedContent)} onChange={updateActiveFile} onSave={()=>void saveActiveFile()}/><TerminalPanel open={terminalOpen} onToggle={()=>setTerminalOpen(value=>!value)}/></main>
        {rightOpen&&<ChatPanel messages={chatMessages} thinking={thinking} busy={chatBusy} onThinkingChange={setThinking} onSend={sendChat}/>}
      </>:view==="models"?<main className="full-panel"><ModelHubPanel settings={settings} modelData={modelData} loading={loadingModels} onRefresh={refreshModels} onSettingsSaved={loadSettings} onModelsChanged={setModelData}/></main>:<main className="full-panel"><CreativeStudio models={modelData?.creativeModels??[]} settings={settings} onRefresh={refreshModels} refreshing={loadingModels}/></main>}
    </div>
    <footer className="statusbar"><div><span className="status-dot"/><span>{status}</span></div><div className="status-middle">{workspace?workspace.root:"No workspace selected"}</div><div><span>{modelData?.models.length??0} free text models</span><span className="status-separator">·</span><span>{modelData?.creativeModels.length??0} creative models</span><span className="status-separator">·</span><span>{selectedProviderCount} providers on</span></div></footer>
    {error&&<div className="toast-error"><span>{error}</span><button onClick={()=>setError("")}><X size={15}/></button></div>}
  </div>;
}