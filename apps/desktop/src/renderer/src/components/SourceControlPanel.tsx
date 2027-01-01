import {useCallback,useEffect,useMemo,useState} from "react";
import {ArrowDownToLine,ArrowUpFromLine,Check,ChevronDown,GitBranch,GitCommit,GitPullRequest,Loader2,Plus,RefreshCw,RotateCcw,TerminalSquare,UploadCloud,X} from "lucide-react";
import type {GitChange,GitDiff,GitStatus} from "../../../shared/types";
interface Props{workspaceOpen:boolean;}
export default function SourceControlPanel({workspaceOpen}:Props){
 const [status,setStatus]=useState<GitStatus|null>(null),[log,setLog]=useState(""),[diff,setDiff]=useState<GitDiff|null>(null);
 const [selected,setSelected]=useState<string|null>(null),[message,setMessage]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const refresh=useCallback(async()=>{
  if(!workspaceOpen){setStatus(null);return;}
  setBusy(true);setError("");
  try{
   const [s,l]:[GitStatus,{code:number|null;stdout:string;stderr:string}]=await Promise.all([window.mastergravity.gitStatus(),window.mastergravity.gitLog()]);
   setStatus(s);setLog(l.code===0?l.stdout:"");setSelected(current=>current&&s.files.some((file:GitChange)=>file.path===current)?current:s.files[0]?.path??null);
  }catch(reason){setStatus(null);setError(reason instanceof Error?reason.message:String(reason));}
  finally{setBusy(false);}
 },[workspaceOpen]);
 useEffect(()=>{void refresh();},[refresh]);
 useEffect(()=>{
  if(!selected){setDiff(null);return;}
  let live=true;
  window.mastergravity.gitDiff(selected).then((value:GitDiff)=>{if(live)setDiff(value);}).catch((reason:unknown)=>{if(live)setError(reason instanceof Error?reason.message:String(reason));});
  return()=>{live=false;};
 },[selected,status?.files.length,status?.files.find(file=>file.path===selected)?.indexStatus,status?.files.find(file=>file.path===selected)?.worktreeStatus]);
 const stagedCount=status?.files.filter(file=>file.staged).length??0;
 const unstagedCount=status?.files.filter(file=>file.unstaged||file.indexStatus==="?").length??0;
 const selectedFile=status?.files.find(file=>file.path===selected);
 const run=async(action:()=>Promise<unknown>,success:string)=>{
  if(busy)return;setBusy(true);setError("");setNotice("");
  try{await action();setNotice(success);await refresh();}
  catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
  finally{setBusy(false);}
 };
 const initialize=()=>void run(()=>window.mastergravity.gitInit(),"Git repository initialized.");
 const stage=(path:string)=>void run(()=>window.mastergravity.gitStage([path]),"File staged.");
 const unstage=(path:string)=>void run(()=>window.mastergravity.gitUnstage([path]),"File unstaged.");
 const commit=()=>void run(()=>window.mastergravity.gitCommit(message),"Commit created.");
 const push=()=>{
  if(!window.confirm("Push commits to the configured Git remote?"))return;
  void run(()=>window.mastergravity.gitPush(),"Push completed.");
 };
 const diffLines=useMemo(()=>{
  const text=[diff?.staged?"STAGED CHANGES\n"+diff.staged:"",diff?.unstaged?"UNSTAGED CHANGES\n"+diff.unstaged:""].filter(Boolean).join("\n");
  return text?text.split("\n"):["No diff for this file."];
 },[diff]);
 if(!workspaceOpen)return <div className="source-empty"><GitBranch size={34}/><h2>Open a workspace first</h2><p>Source Control works with the currently opened project folder.</p></div>;
 return <div className="source-control-page">
  <div className="source-heading"><div><div className="eyebrow"><GitBranch size={13}/> VERSION CONTROL</div><h1>Source Control</h1><p>Review changes, stage files, create commits and push to your configured remote.</p></div><button className="secondary-button" onClick={()=>void refresh()} disabled={busy}><RefreshCw size={14} className={busy?"spin":""}/> Refresh</button></div>
  {error&&<div className="source-alert"><X size={14}/><span>{error}</span></div>}
  {notice&&<div className="source-notice"><Check size={14}/><span>{notice}</span></div>}
  {!status?<section className="source-init-card"><div className="source-init-icon"><GitBranch size={24}/></div><h2>Git is not initialized here</h2><p>Initialize version control in the active workspace. This creates a local <code>.git</code> folder and does not upload files.</p><button className="primary-button" onClick={initialize} disabled={busy}>{busy?<Loader2 size={14} className="spin"/>:<Plus size={14}/>}Initialize repository</button></section>:
  <div className="source-grid">
   <section className="source-files-card">
    <div className="source-section-head"><div><h3>Changes</h3><small>{status.branch||"No branch"} {status.upstream?"· tracks "+status.upstream:""} {status.ahead? "· ahead "+status.ahead:""} {status.behind?"· behind "+status.behind:""}</small></div><div className="source-counts"><span>{stagedCount} staged</span><span>{unstagedCount} unstaged</span></div></div>
    <div className="source-toolbar"><button className="secondary-button" disabled={busy||unstagedCount===0} onClick={()=>void run(()=>window.mastergravity.gitStageAll(),"All changes staged.")}><Plus size={13}/> Stage all</button><button className="secondary-button" disabled={busy||stagedCount===0} onClick={()=>void run(()=>window.mastergravity.gitUnstageAll(),"All staged changes reset.")}><RotateCcw size={13}/> Unstage all</button></div>
    <div className="source-file-list">
     {status.files.map(file=><div className={"source-file-row "+(selected===file.path?"selected":"")} key={file.path}>
      <button className="source-file-main" onClick={()=>setSelected(file.path)}><span className={"git-status-code "+(file.indexStatus!==" "?"staged":file.worktreeStatus==="?"?"untracked":"modified")}>{file.indexStatus!==" "?file.indexStatus:file.worktreeStatus}</span><span>{file.path}</span></button>
      {file.staged?<button className="source-mini-action" title="Unstage file" disabled={busy} onClick={()=>unstage(file.path)}><RotateCcw size={13}/></button>:<button className="source-mini-action" title="Stage file" disabled={busy} onClick={()=>stage(file.path)}><Plus size={14}/></button>}
     </div>)}
     {status.files.length===0&&<div className="source-clean"><Check size={19}/><b>Working tree clean</b><span>No local changes detected.</span></div>}
    </div>
    <div className="source-commit"><label>COMMIT MESSAGE<textarea value={message} onChange={event=>setMessage(event.target.value)} placeholder="Describe the changes..." rows={3}/></label><button className="primary-button" onClick={commit} disabled={busy||!message.trim()||stagedCount===0}><GitCommit size={14}/> Commit staged changes</button></div>
    <div className="source-push-row"><div><b>Remote sync</b><small>Push does not run automatically.</small></div><button className="secondary-button" onClick={push} disabled={busy||!status.upstream&&!log}><UploadCloud size={14}/> Push</button></div>
   </section>
   <section className="source-details-card">
    <div className="source-section-head"><div><h3>Diff preview</h3><small>{selected??"Select a changed file"}</small></div><span className="source-label">READ ONLY</span></div>
    <pre className="source-diff">{diffLines.map((line,index)=><span className={line.startsWith("+")?"diff-add":line.startsWith("-")?"diff-remove":line.startsWith("@@")?"diff-hunk":line.startsWith("STAGED")||line.startsWith("UNSTAGED")?"diff-heading":""} key={index}>{line||" " }{"\n"}</span>)}</pre>
    <div className="source-section-head source-history-head"><div><h3>Recent commits</h3><small>Latest 12 local commits</small></div><GitPullRequest size={15}/></div>
    <pre className="source-history">{log||"No commits yet. Stage files and create the first commit."}</pre>
   </section>
  </div>}
 </div>;
}
