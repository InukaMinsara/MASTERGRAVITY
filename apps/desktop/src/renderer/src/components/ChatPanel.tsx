import {ArrowUp,Bot,Check,CheckCircle2,ChevronDown,CircleAlert,FilePlus2,FileText,FolderOpen,GitBranch,Loader2,Monitor,ShieldCheck,Sparkles,User,X} from "lucide-react";
import {useEffect,useRef,useState} from "react";
import type {PendingToolCall} from "../../../shared/types";
type ChatModel={id:string;name:string;providerId:string;capabilities:{tools:boolean};};
export interface ChatItem{role:"user"|"assistant";content:string;modelId?:string;providerId?:string;toolCalls?:PendingToolCall[];}
interface Props{
 messages:ChatItem[];thinking:string;busy:boolean;onThinkingChange:(value:string)=>void;onSend:(text:string)=>void;
 onApproveToolCall:(messageIndex:number,call:PendingToolCall)=>void;onRejectToolCall:(messageIndex:number,call:PendingToolCall)=>void;
 models:ChatModel[];selectedModelId:string;onModelChange:(value:string)=>void;workspaceName:string|null;onOpenWorkspace:()=>void;compact?:boolean;
}
function summarizeTool(call:PendingToolCall):{title:string;detail:string;preview?:string}{
 try{const args=JSON.parse(call.arguments||"{}") as Record<string,unknown>;
  if(call.name==="list_project_files")return {title:"List project files",detail:"Read-only workspace inspection."};
  if(call.name==="read_project_file")return {title:"Read project file",detail:String(args.path??"Unknown path")};
  if(call.name==="propose_file_edit")return {title:"Modify existing file",detail:String(args.path??"Unknown path")+(args.reason?" · "+String(args.reason):""),preview:String(args.content??"")};
  if(call.name==="create_project_file")return {title:"Create new file",detail:String(args.path??"Unknown path")+(args.reason?" · "+String(args.reason):""),preview:String(args.content??"")};
 }catch{}
 return {title:"Unrecognized tool request",detail:call.reason??"The request could not be validated."};
}
export default function ChatPanel({messages,thinking,busy,onThinkingChange,onSend,onApproveToolCall,onRejectToolCall,models,selectedModelId,onModelChange,workspaceName,onOpenWorkspace,compact=false}:Props){
 const [input,setInput]=useState(""),scrollRef=useRef<HTMLDivElement>(null);
 const selectableModels=models.filter(model=>model.capabilities.tools);
 const selectedModel=selectableModels.find(model=>model.id===selectedModelId);
 useEffect(()=>{if(scrollRef.current)scrollRef.current.scrollTop=scrollRef.current.scrollHeight;},[messages,busy]);
 const submit=()=>{const value=input.trim();if(!value||busy)return;setInput("");onSend(value);};
 return <aside className={"chat-panel "+(compact?"quick-chat":"")}>
  {!compact&&<div className="panel-heading"><div className="panel-title"><div className="mini-orbit"><Sparkles size={14}/></div><div><strong>Agent Workspace</strong><small>MASTERGRAVITY AI</small></div></div><span className={"live-pill "+(busy?"working":"")}><i/>{busy?"Working":"Ready"}</span></div>}
  {!compact&&<div className="chat-context"><span className="context-label">CHAT & CODING MODEL</span><div className="model-chip"><span className="provider-mark">AI</span><div><b>{selectedModel?.name??"Automatic routing"}</b><small>{selectedModel?selectedModel.providerId+" · Selected":"OpenRouter · GLM-5.3 primary"}</small></div></div><div className="thinking-select"><span>Thinking</span><select value={thinking} onChange={event=>onThinkingChange(event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="max">Master</option></select></div></div>}
  <div className="chat-messages" ref={scrollRef}>
   {compact&&messages.length===0&&<div className="quick-chat-hero"><div className="quick-hero-eyebrow">YOUR AI DEVELOPMENT SPACE</div><div className="quick-hero-mark"><Sparkles size={25}/></div><h1>Ideas become software.</h1><p>Plan it, build it, and refine it — all from one conversation.</p><div className="quick-suggestions">{[{label:"Build a website",prompt:"Build a polished, responsive website for my idea. Start by asking only essential questions, then plan the implementation."},{label:"Debug my project",prompt:"Inspect my project, identify the most likely cause of the current issue, and propose a safe fix."},{label:"Explain my code",prompt:"Explore my project structure and explain how its main parts work together."}].map(item=><button key={item.label} onClick={()=>setInput(item.prompt)}><span>{item.label}</span><ArrowUp size={12}/></button>)}</div><div className="quick-hero-footnote"><span>PROJECT AWARE</span><i/> <span>FREE-MODEL ROUTING</span><i/> <span>APPROVAL-FIRST EDITS</span></div></div>}
   {!compact&&messages.length===0&&<div className="chat-welcome"><div className="welcome-icon"><Bot size={23}/></div><h3>Build with your AI team.</h3><p>Ask about your codebase, plan a feature, or get help debugging a problem.</p><div className="suggestion-list">{["Explain this project structure","Plan a new feature","Find and explain a bug"].map(item=><button key={item} onClick={()=>setInput(item)}>{item}<ArrowUp size={12}/></button>)}</div></div>}
   {messages.map((message,index)=><div className={"message "+message.role} key={index}><div className="message-avatar">{message.role==="user"?<User size={14}/>:<Bot size={14}/>}</div><div className="message-body"><div className="message-author">{message.role==="user"?"You":"MASTERGRAVITY"}{message.modelId&&<span>{message.modelId}</span>}</div><div className="message-content">{message.content||(message.toolCalls?.length?"The agent is requesting permission to use project tools.":"")}</div>
    {message.toolCalls?.map(call=>{const summary=summarizeTool(call),pending=call.status==="pending",blocked=call.status==="rejected";return <div className={"tool-approval-card "+(blocked?"blocked":call.status==="approved"?"approved":"")} key={call.requestId}>
      <div className="tool-approval-heading"><div className="tool-approval-icon">{call.name==="create_project_file"?<FilePlus2 size={15}/>:<FileText size={15}/>}</div><div className="tool-approval-title"><b>{summary.title}</b><small>{call.name}</small></div><span className={"tool-state "+(pending?"pending":blocked?"rejected":"approved")}>{pending?"Needs approval":blocked?"Rejected":"Approved"}</span></div>
      <p>{summary.detail}</p>{summary.preview!==undefined&&<pre className="tool-preview">{summary.preview.slice(0,1800)}{summary.preview.length>1800?"\n… preview truncated …":""}</pre>}
      {call.reason&&blocked&&<p className="tool-result-summary">{call.reason}</p>}{call.resultSummary&&<p className="tool-result-summary">{call.resultSummary}</p>}
      {pending&&<div className="tool-approval-actions"><span><ShieldCheck size={12}/> Runs only after your approval.</span><div><button className="tool-reject" onClick={()=>onRejectToolCall(index,call)} disabled={busy}><X size={13}/>Reject</button><button className="tool-approve" onClick={()=>onApproveToolCall(index,call)} disabled={busy}><Check size={13}/>Approve</button></div></div>}
      {call.status==="approved"&&<div className="tool-completed"><CheckCircle2 size={13}/> Approved action executed.</div>}{blocked&&<div className="tool-blocked"><CircleAlert size={13}/> No file changes were made.</div>}
    </div>;})}
   </div></div>)}
   {busy&&<div className="thinking-indicator"><Loader2 size={14} className="spin"/><span>Thinking and preparing a response…</span></div>}
  </div>
  <div className={"chat-composer "+(compact?"quick-composer":"")}>
   {compact&&<div className="quick-context-row"><span className="quick-context-device"><Monitor size={14}/> This Computer</span><button className="quick-context-project" onClick={onOpenWorkspace}><FolderOpen size={14}/><span>{workspaceName??"Open Project"}</span><ChevronDown size={12}/></button><span className="quick-context-checkout"><GitBranch size={13}/>{workspaceName?"Local Checkout":"No project selected"}</span></div>}
   <textarea value={input} onChange={event=>setInput(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();submit();}}} placeholder={compact?"Ask anything — describe what you want to build, code, or explore":"Ask MASTERGRAVITY anything..."} rows={compact?2:3}/>
   <div className={"composer-footer "+(compact?"quick-composer-footer":"")}>
    {compact?<div className="quick-composer-controls"><label className="quick-model-control"><span className="provider-mark">AI</span><select aria-label="Chat and coding model" value={selectedModelId} onChange={event=>onModelChange(event.target.value)}><option value="">Auto · GLM-5.3 Free</option>{selectableModels.map(model=><option key={model.id} value={model.id}>{model.name} · {model.providerId}</option>)}</select></label><label className={"quick-thinking-control "+(thinking==="max"?"master-mode-active":"")} title={thinking==="max"?"Master · Highest supported reasoning and extra self-review":"Choose reasoning depth"}><span>Thinking</span><select aria-label="Thinking mode" title={thinking==="max"?"Master: highest supported reasoning effort with additional planning and self-review.":"Choose the reasoning depth for this conversation."} value={thinking} onChange={event=>onThinkingChange(event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="max">Master</option></select></label></div>:<span><kbd>Enter</kbd> to send · <kbd>Shift + Enter</kbd> for new line</span>}
    <button className="send-button" onClick={submit} disabled={!input.trim()||busy}><ArrowUp size={17}/></button>
   </div>
  </div>
 </aside>;
}
