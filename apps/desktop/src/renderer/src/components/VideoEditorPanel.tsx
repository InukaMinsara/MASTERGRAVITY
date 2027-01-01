import {useEffect,useMemo,useRef,useState,type MouseEvent} from "react";
import {ArrowUp,Check,ChevronDown,Clock3,Download,Film,FolderOpen,Layers3,Loader2,MessageSquare,Pause,Play,Plus,Scissors,Settings2,ShieldCheck,Sparkles,Video,Volume2,VolumeX,X,Zap} from "lucide-react";
import type {ModelRecord} from "../../../../../../packages/model-hub/src/types";
import type {VideoEditOperation,VideoEditPlan,VideoMediaAsset,VideoToolchainStatus} from "../../../shared/types";
interface Props{models:ModelRecord[];selectedModelId:string;onModelChange:(value:string)=>void;thinking:string;onThinkingChange:(value:string)=>void;initialPrompt?:string;}
interface ChatLine{role:"user"|"assistant";text:string;operations?:VideoEditOperation[];}
const formatTime=(value:number)=>{if(!Number.isFinite(value)||value<0)return "00:00";const mins=Math.floor(value/60),secs=Math.floor(value%60),tenths=Math.floor((value%1)*10);return mins.toString().padStart(2,"0")+":"+secs.toString().padStart(2,"0")+"."+tenths;};
const formatSize=(bytes:number)=>bytes>=1024*1024*1024?(bytes/1024/1024/1024).toFixed(2)+" GB":bytes>=1024*1024?(bytes/1024/1024).toFixed(1)+" MB":Math.ceil(bytes/1024)+" KB";
function operationName(item:VideoEditOperation){
 switch(item.type){
  case "trim":return "Trim · "+formatTime(item.startSeconds)+" – "+formatTime(item.endSeconds);
  case "aspect":return "Canvas · "+item.ratio;
  case "speed":return "Speed · "+item.factor+"×";
  case "mute":return "Mute original audio";
  case "fadeIn":return "Fade in · "+item.seconds+"s";
  case "volume":return "Audio level · "+Math.round(item.level*100)+"%";
 }
}
export default function VideoEditorPanel({models,selectedModelId,onModelChange,thinking,onThinkingChange,initialPrompt}:Props){
 const [toolchain,setToolchain]=useState<VideoToolchainStatus|null>(null),[asset,setAsset]=useState<VideoMediaAsset|null>(null);
 const [duration,setDuration]=useState(0),[playhead,setPlayhead]=useState(0),[isPlaying,setIsPlaying]=useState(false);
 const [operations,setOperations]=useState<VideoEditOperation[]>([]),[pendingPlan,setPendingPlan]=useState<VideoEditPlan|null>(null);
 const [messages,setMessages]=useState<ChatLine[]>([]),[prompt,setPrompt]=useState(initialPrompt??"");
 const [trimStart,setTrimStart]=useState("0"),[trimEnd,setTrimEnd]=useState("");
 const [speed,setSpeed]=useState("1"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
 const [outputPath,setOutputPath]=useState(""),[outputName,setOutputName]=useState("");
 const videoRef=useRef<HTMLVideoElement>(null),timelineRef=useRef<HTMLDivElement>(null);
 const model=models.find(item=>item.id===selectedModelId);
 const progress=duration>0?Math.max(0,Math.min(100,playhead/duration*100)):0;
 const operationSummary=useMemo(()=>operations.map(operationName),[operations]);
 useEffect(()=>{void window.mastergravity.videoToolchainStatus().then(setToolchain).catch((reason:unknown)=>setError(reason instanceof Error?reason.message:String(reason)));},[]);
 useEffect(()=>{if(initialPrompt?.trim())setPrompt(initialPrompt.trim());},[initialPrompt]);
 const importVideo=async()=>{
  setError("");setNotice("");
  try{const selected=await window.mastergravity.importVideo();if(selected){setAsset(selected);setDuration(0);setPlayhead(0);setOperations([]);setPendingPlan(null);setOutputPath("");setOutputName("");setMessages(old=>[...old,{role:"assistant",text:"Video imported. I can prepare a safe edit plan from your instructions. Review the proposed operations before applying or exporting."}]);}}
  catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
 };
 const seek=(time:number)=>{const video=videoRef.current;if(!video)return;video.currentTime=Math.max(0,Math.min(duration,time));setPlayhead(video.currentTime);};
 const seekFromTimeline=(event:MouseEvent<HTMLDivElement>)=>{
  if(!duration)return;const box=event.currentTarget.getBoundingClientRect(),ratio=Math.max(0,Math.min(1,(event.clientX-box.left)/box.width));seek(ratio*duration);
 };
 const askAI=async()=>{
  const value=prompt.trim();if(!value||busy)return;
  if(!asset){setError("Import a video before asking the editor to change it.");return;}
  setPrompt("");setError("");setNotice("");setPendingPlan(null);setMessages(old=>[...old,{role:"user",text:value}]);setBusy(true);
  try{
   const result=await window.mastergravity.planVideoEdit({prompt:value,assetName:asset.name,durationSeconds:duration,modelId:selectedModelId,thinking});
   setPendingPlan(result);setMessages(old=>[...old,{role:"assistant",text:result.reply,operations:result.operations}]);
   if(!result.operations.length)setNotice("The assistant did not propose an edit it can safely render in this version.");
  }catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
  finally{setBusy(false);}
 };
 const addOperation=(operation:VideoEditOperation)=>{
  setOperations(current=>operation.type==="mute"?current.some(item=>item.type==="mute")?current.filter(item=>item.type!=="mute"):[...current,operation]:[...current.filter(item=>item.type!==operation.type),operation]);
  setNotice("Edit added to the timeline. Original video remains unchanged.");
 };
 const applyPlan=()=>{
  if(!pendingPlan?.operations.length)return;
  setOperations(current=>{
   let next=[...current];
   for(const item of pendingPlan.operations)next=item.type==="mute"?(next.some(x=>x.type==="mute")?next: [...next,item]):[...next.filter(x=>x.type!==item.type),item];
   return next;
  });
  setNotice("AI edit plan added. Review the edit list, then export a new MP4.");
  setPendingPlan(null);
 };
 const addTrim=()=>{
  const start=Number(trimStart),end=Number(trimEnd);
  if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end>duration){setError("Enter a valid trim range inside the video duration.");return;}
  addOperation({type:"trim",startSeconds:start,endSeconds:end});
 };
 const render=async()=>{
  if(!asset||!operations.length||busy)return;
  if(!toolchain?.available){setError("FFmpeg is not available on this computer's PATH. Install FFmpeg and restart MASTERGRAVITY.");return;}
  setBusy(true);setError("");setNotice("Rendering a new MP4. Your source video will not be changed.");
  try{
   const result=await window.mastergravity.renderVideoEdit({assetId:asset.id,operations});
   setAsset(result);setOutputPath(result.path);setOutputName(result.name);setOperations([]);setDuration(0);setPlayhead(0);
   setMessages(old=>[...old,{role:"assistant",text:"Render completed: "+result.name+". The new MP4 is loaded in the viewer; the original source remains unchanged."}]);
   setNotice("Export complete · "+formatSize(result.size));
  }catch(reason){setError(reason instanceof Error?reason.message:String(reason));setNotice("");}
  finally{setBusy(false);}
 };
 const openOutput=async()=>{if(!outputPath)return;try{await window.mastergravity.openVideoOutput(outputPath);}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}};
 return <div className="video-editor">
  <header className="video-editor-header">
   <div className="video-editor-brand"><div className="video-brand-icon"><Film size={17}/></div><div><strong>VIDEO STUDIO</strong><small>CHAT-DRIVEN EDITING WORKSPACE</small></div></div>
   <div className="video-project-label"><span className="video-live-dot"/>{asset?asset.name:"No video imported"}<span className="video-project-sep">·</span><span>{asset?formatSize(asset.size):"Local project"}</span></div>
   <div className="video-header-actions"><span className={toolchain?.available?"video-ffmpeg-ready":"video-ffmpeg-missing"}>{toolchain?.available?"FFmpeg ready":toolchain?"FFmpeg required":"Checking FFmpeg…"}</span><button className="video-import-button" onClick={()=>void importVideo()} disabled={busy}><FolderOpen size={14}/> Import video</button></div>
  </header>
  <div className="video-editor-main">
   <aside className="video-ai-panel">
    <div className="video-panel-title"><div><MessageSquare size={15}/> **AI EDITOR**</div><span className="video-ai-active"><i/> {busy?"WORKING":"READY"}</span></div>
    <div className="video-ai-context"><span className="video-context-label">ACTIVE FOOTAGE</span><b>{asset?.name??"Waiting for a video"}</b><small>{asset?duration>0?formatTime(duration)+" total · "+formatSize(asset.size):formatSize(asset.size):"Import an MP4, MOV or WebM file to begin."}</small></div>
    <div className="video-chat-history">
     {!messages.length&&<div className="video-chat-welcome"><div className="video-chat-orb"><Sparkles size={19}/></div><b>What should I change?</b><p>Describe the edit in plain language. I'll prepare a reviewable plan before rendering anything.</p><div className="video-prompt-suggestions">{["Make this a vertical 9:16 short","Trim the first 3 seconds","Speed it up to 1.25×","Mute the original audio"].map(item=><button key={item} onClick={()=>setPrompt(item)} disabled={!asset}>{item}<ArrowUp size={11}/></button>)}</div></div>}
     {messages.map((line,index)=><div className={"video-chat-message "+line.role} key={index}><span className="video-chat-avatar">{line.role==="assistant"?<Sparkles size={13}/>:<span>YOU</span>}</span><div><b>{line.role==="assistant"?"MASTERGRAVITY":"You"}</b><p>{line.text}</p>{line.operations?.length? <div className="video-plan-inline">{line.operations.map((item,i)=><span key={i}>{operationName(item)}</span>)}</div>:null}</div></div>)}
     {busy&&<div className="video-thinking"><Loader2 size={13} className="spin"/> Planning your edit…</div>}
    </div>
    {pendingPlan?.operations.length? <div className="video-plan-card"><div className="video-plan-heading"><ShieldCheck size={14}/> Proposed edit · Review first</div>{pendingPlan.operations.map((item,index)=><div className="video-plan-operation" key={index}><Check size={12}/>{operationName(item)}</div>)}<div className="video-plan-actions"><button onClick={()=>setPendingPlan(null)} className="video-subtle-button">Discard</button><button onClick={applyPlan} className="video-apply-button"><Check size={13}/> Apply plan</button></div></div>:null}
    <div className="video-chat-composer"><textarea value={prompt} onChange={event=>setPrompt(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"&&!event.shiftKey){event.preventDefault();void askAI();}}} placeholder={asset?"Tell the editor what to do with this video…":"Import a video to start chatting"} rows={3} disabled={!asset||busy}/><div className="video-composer-footer"><div className="video-chat-selectors"><select aria-label="AI edit model" value={selectedModelId} onChange={event=>onModelChange(event.target.value)}><option value="">Auto · GLM-5.3</option>{models.map(item=><option key={item.id+item.providerId} value={item.id}>{item.name} · {item.providerId}</option>)}</select><select aria-label="Thinking level" value={thinking} onChange={event=>onThinkingChange(event.target.value)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="max">Master</option></select></div><button onClick={()=>void askAI()} disabled={!asset||!prompt.trim()||busy}><ArrowUp size={15}/></button></div></div>
   </aside>
   <section className="video-viewer-column">
    <div className="video-viewer-toolbar"><div><Video size={14}/> VIEWER</div><span>{asset?asset.name:"Preview monitor"}</span><button onClick={()=>void importVideo()} disabled={busy}><Plus size={13}/> Replace</button></div>
    <div className="video-viewer-stage">
     {asset?<video ref={videoRef} key={asset.id} src={asset.streamUrl} controls playsInline preload="metadata" onLoadedMetadata={event=>{const value=event.currentTarget.duration;setDuration(Number.isFinite(value)?value:0);setTrimEnd(Number.isFinite(value)?value.toFixed(2):"");}} onTimeUpdate={event=>setPlayhead(event.currentTarget.currentTime)} onPlay={()=>setIsPlaying(true)} onPause={()=>setIsPlaying(false)}/>:<div className="video-empty-state"><div className="video-empty-icon"><Film size={34}/></div><h2>Your footage, one conversation away.</h2><p>Import a video to preview it, plan edits with AI and export a new MP4.</p><button className="video-import-button large" onClick={()=>void importVideo()}><FolderOpen size={15}/> Choose video</button></div>}
    </div>
    <div className="video-player-footer"><span><Clock3 size={13}/>{formatTime(playhead)} <i>/</i> {formatTime(duration)}</span><div className="video-player-controls"><button title="Jump to start" onClick={()=>seek(0)} disabled={!asset}>↤</button><button title={isPlaying?"Pause":"Play"} onClick={()=>{if(videoRef.current){if(videoRef.current.paused)void videoRef.current.play();else videoRef.current.pause();}}} disabled={!asset}>{isPlaying?<Pause size={14}/>:<Play size={14}/>}</button><button title="Jump to end" onClick={()=>seek(duration)} disabled={!asset}>↦</button></div><span>{outputName?"Export · "+outputName:toolchain?.available?"H.264 · MP4":"Preview"}</span></div>
   </section>
   <aside className="video-inspector">
    <div className="video-panel-title"><div><Settings2 size={15}/> **EDIT CONTROLS**</div></div>
    <div className="video-inspector-section"><span className="video-context-label">TRIM RANGE</span><div className="video-trim-fields"><label>Start (sec)<input type="number" min="0" step="0.1" value={trimStart} onChange={e=>setTrimStart(e.target.value)}/></label><label>End (sec)<input type="number" min="0" step="0.1" value={trimEnd} onChange={e=>setTrimEnd(e.target.value)}/></label></div><button className="video-tool-button" disabled={!asset||!duration} onClick={addTrim}><Scissors size={13}/> Add trim to edit</button></div>
    <div className="video-inspector-section"><span className="video-context-label">CANVAS / ASPECT RATIO</span><div className="video-aspect-buttons">{(["16:9","9:16","1:1"] as const).map(ratio=><button key={ratio} onClick={()=>addOperation({type:"aspect",ratio})} disabled={!asset} className={operations.some(x=>x.type==="aspect"&&x.ratio===ratio)?"active":""}>{ratio}</button>)}</div></div>
    <div className="video-inspector-section"><span className="video-context-label">PLAYBACK SPEED</span><select className="video-speed-select" value={speed} onChange={e=>setSpeed(e.target.value)} disabled={!asset}><option value="0.5">0.5×</option><option value="0.75">0.75×</option><option value="1">1× Normal</option><option value="1.25">1.25×</option><option value="1.5">1.5×</option><option value="2">2×</option></select><button className="video-tool-button" disabled={!asset} onClick={()=>addOperation({type:"speed",factor:Number(speed)})}><Zap size={13}/> Add speed change</button></div>
    <div className="video-inspector-section"><span className="video-context-label">AUDIO</span><button className="video-tool-button" disabled={!asset} onClick={()=>addOperation({type:"mute"})}><VolumeX size={13}/> Toggle mute</button><button className="video-tool-button" disabled={!asset} onClick={()=>addOperation({type:"fadeIn",seconds:1})}><Volume2 size={13}/> Add 1s fade-in</button></div>
    <div className="video-inspector-section video-export-card"><span className="video-context-label">EXPORT</span><b>{operations.length} pending edit{operations.length===1?"":"s"}</b><small>Original video is never overwritten.</small><button className="video-export-button" onClick={()=>void render()} disabled={!asset||!operations.length||busy||!toolchain?.available}>{busy?<Loader2 size={14} className="spin"/>:<Download size={14}/>} Export new MP4</button>{outputPath&&<button className="video-subtle-button" onClick={()=>void openOutput()}>Open exported file</button>}</div>
   </aside>
  </div>
  <section className="video-timeline">
   <div className="video-timeline-top"><div><span><Layers3 size={14}/> TIMELINE</span><small>{asset?"Single-source edit lane":"No timeline source"}</small></div><div className="video-timeline-actions"><span>{operations.length} edit{operations.length===1?"":"s"} queued</span><button onClick={()=>setOperations([])} disabled={!operations.length||busy}><X size={12}/> Clear edits</button></div></div>
   <div className="video-ruler" ref={timelineRef} onClick={seekFromTimeline}><div className="video-ruler-ticks">{Array.from({length:9},(_,i)=><span key={i}>{formatTime(duration*i/8)}</span>)}</div><div className="video-ruler-line"><div className="video-ruler-progress" style={{width:progress+"%"}}/><div className="video-playhead" style={{left:progress+"%"}}/></div></div>
   <div className="video-track-row"><div className="video-track-label"><b>V1</b><span>VIDEO</span></div><div className="video-track-lane" onClick={seekFromTimeline}>{asset?<div className="video-clip-block" style={{width:"100%"}}><Film size={13}/><span>{asset.name}</span><small>{formatTime(duration)}</small></div>:<span className="video-track-empty">Import footage to populate the timeline</span>}</div></div>
   <div className="video-track-row"><div className="video-track-label audio"><b>A1</b><span>AUDIO</span></div><div className="video-track-lane audio-lane">{asset?<div className="video-audio-clip" style={{width:"100%"}}><Volume2 size={12}/><span>Original audio · linked to V1</span></div>:<span className="video-track-empty">Original audio appears with the imported video</span>}</div></div>
   {operationSummary.length?<div className="video-operation-strip">{operationSummary.map((name,index)=><span key={index}>{index+1}. {name}<button onClick={()=>setOperations(current=>current.filter((_,i)=>i!==index))} title="Remove edit"><X size={11}/></button></span>)}</div>:null}
  </section>
  {error&&<div className="video-toast error">{error}<button onClick={()=>setError("")}><X size={13}/></button></div>}
  {notice&&!error&&<div className="video-toast">{notice}<button onClick={()=>setNotice("")}><X size={13}/></button></div>}
 </div>;
}
