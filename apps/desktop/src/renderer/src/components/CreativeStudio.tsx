import { useEffect, useMemo, useState } from "react";import { AudioLines, Box, CheckCircle2, Download, Image as ImageIcon, Loader2, Mic2, Play, Radio, RefreshCw, ShieldCheck, Sparkles, Video, Waves } from "lucide-react";
import type { DesktopSettings } from "../../../shared/types";
type Tab="image"|"video"|"3d"|"audio"|"realtime"|"embedding";type AudioTask="tts"|"transcription"|"music";
type CreativeModel={id:string;name:string;providerId:string;modality:string;free:boolean;availability:string;discoveredAt:number;};
interface Props{models:CreativeModel[];settings:DesktopSettings|null;onRefresh:()=>Promise<void>;refreshing:boolean;initialRequest?:string;}
interface Output{path?:string;filename?:string;previewDataUrl?:string;modelId?:string;provider?:string;dimensions?:number;}
const TABS:{id:Tab;label:string;icon:typeof ImageIcon;description:string}[]=[
{id:"image",label:"Image",icon:ImageIcon,description:"Image creation with FLUX.1 Schnell when listed by the live free catalogue."},
{id:"video",label:"Video",icon:Video,description:"Video generation through free Pollinations models or NVIDIA Cosmos3-Nano."},
{id:"3d",label:"3D Assets",icon:Box,description:"Image-to-3D generation through live free Sandflow models."},
{id:"audio",label:"Audio",icon:AudioLines,description:"Text-to-speech and transcription with live free audio models."},
{id:"realtime",label:"Realtime",icon:Radio,description:"Realtime text sessions with free realtime-capable models."},
{id:"embedding",label:"Embeddings",icon:Waves,description:"Vector embeddings for semantic search and project memory."}
];
export default function CreativeStudio({models,settings,onRefresh,refreshing,initialRequest}:Props){
const [tab,setTab]=useState<Tab>("image"),[prompt,setPrompt]=useState(""),[modelId,setModelId]=useState(""),[imageUrl,setImageUrl]=useState(""),[duration,setDuration]=useState(5),[voice,setVoice]=useState("");
const [output,setOutput]=useState<Output|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[audioTask,setAudioTask]=useState<AudioTask>("tts"),[audioDuration,setAudioDuration]=useState(60),[instrumental,setInstrumental]=useState(true);
const [realtimeText,setRealtimeText]=useState(""),[realtimeConnected,setRealtimeConnected]=useState(false),[realtimeLog,setRealtimeLog]=useState<string[]>([]);
useEffect(()=>{if(!initialRequest?.trim())return;const value=initialRequest.trim(),lower=value.toLowerCase();setPrompt(value);setOutput(null);setError("");setNotice("Request received from AI Chat. Review the prompt and press Generate.");if(/\b(video|clip|movie)\b|වීඩියෝ/i.test(lower)){setTab("video");setAudioTask("tts");}else if(/\b(image|picture|photo)\b|පින්තූර|ඡායාරූප/i.test(lower)){setTab("image");}else if(/\b(3d|three[- ]?d|model asset)\b/i.test(lower)){setTab("3d");setNotice("3D request opened. Current free 3D workflow requires a reference image URL; text-to-3D is not currently available.");}else if(/\b(music|song)\b|ගීත|සින්දුව|සංගීත/i.test(lower)){setTab("audio");setAudioTask("music");}else{setTab("audio");setAudioTask("tts");}},[initialRequest]);
const nvidiaAvailable=Boolean(settings?.providers.some(p=>p.id==="nvidia"&&p.enabled&&p.freeTierConfirmed));
const modality:Record<Tab,string>={image:"image",video:"video","3d":"3d",audio:"audio",realtime:"realtime",embedding:"embedding"};
const catalogModels=useMemo(()=>models.filter(item=>item.providerId==="pollinations"&&item.modality===modality[tab]&&item.free&&item.availability==="available"),[models,tab]);
const selectedModels=useMemo(()=>{
const preference:Record<Tab,string[]>={image:["black-forest-labs/flux.1-schnell"],video:[],"3d":["sandflow/sand3d-instant-v1","sandflow/dust-v1-9b"],audio:[],realtime:[],embedding:[]};
return [...catalogModels].sort((a,b)=>{const x=preference[tab].indexOf(a.id),y=preference[tab].indexOf(b.id);return (x<0?99:x)-(y<0?99:y);});
},[catalogModels,tab]);
const videoModels:CreativeModel[]=[...selectedModels,...(nvidiaAvailable?[{id:"nvidia/cosmos3-nano",name:"NVIDIA Cosmos3-Nano 16B (API Trial)",providerId:"nvidia",modality:"video",free:true,availability:"trial-only",discoveredAt:Date.now()}]:[])];
const ttsModels=models.filter(item=>item.providerId==="pollinations"&&item.modality==="audio"&&item.free&&item.availability==="available"&&!/whisper|transcrib|scribe|music|lyria|stable-audio|stem|separation|isolator|sfx/i.test(item.id));
const transcriptionModels=models.filter(item=>item.providerId==="pollinations"&&item.modality==="audio"&&item.free&&item.availability==="available"&&/whisper|transcrib|scribe/i.test(item.id));
const musicModels=models.filter(item=>item.providerId==="pollinations"&&item.modality==="audio"&&item.free&&item.availability==="available"&&/music|lyria|stable-audio/i.test(item.id));
const visibleModels=tab==="video"?videoModels:tab==="audio"&&audioTask==="transcription"?transcriptionModels:tab==="audio"&&audioTask==="music"?musicModels:tab==="audio"?ttsModels:selectedModels;
const selectedModel=visibleModels.find(item=>item.id===modelId)??visibleModels[0];
const noModels=tab!=="embedding"&&tab!=="realtime"&&visibleModels.length===0;
const runGeneration=async()=>{
if(tab==="realtime"||tab==="audio"&&audioTask==="transcription")return;
setBusy(true);setError("");setOutput(null);setNotice("");
try{
if(tab!=="embedding"&&!selectedModel)throw new Error("No eligible free model is currently available. Refresh the catalogue or enable a provider.");
let request:Record<string,unknown>;
if(tab==="image")request={modality:"image",prompt,modelId:selectedModel!.id,width:1024,height:1024};
else if(tab==="video")request={modality:"video",prompt,modelId:selectedModel!.id,durationSeconds:duration};
else if(tab==="3d")request={modality:"3d",prompt:"",modelId:selectedModel!.id,imageUrl};
else if(tab==="audio")request={modality:"audio",prompt,modelId:selectedModel!.id,voice:audioTask==="tts"?voice||undefined:undefined,audioOptions:audioTask==="music"?{music:true,...(selectedModel!.id.startsWith("elevenlabs/music")?{duration:audioDuration}:{}),...(selectedModel!.id.startsWith("stability-ai/stable-audio")?{seconds:audioDuration}:{}),instrumental}:undefined};
else request={modality:"embedding",prompt};
const result=await window.mastergravity.generateMedia(request);setOutput(result as Output);setNotice("Completed. Output saved to Downloads/MASTERGRAVITY.");
}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy(false);}
};
const connectRealtime=async()=>{
setBusy(true);setError("");
try{
const live=models.find(item=>item.modality==="realtime"&&item.providerId==="pollinations"&&item.free);
if(!live)throw new Error("No realtime model is listed in Pollinations' live free catalogue.");
await window.mastergravity.startRealtime(live.id);setRealtimeConnected(true);setNotice("Connected: "+live.id);
const dispose=window.mastergravity.onRealtimeMessage((message:string)=>setRealtimeLog(current=>[...current,message].slice(-60)));
window.addEventListener("beforeunload",dispose,{once:true});
}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy(false);}
};
const sendRealtimeText=async()=>{
if(!realtimeText.trim())return;const text=realtimeText.trim();setRealtimeText("");setRealtimeLog(current=>[...current,"You: "+text]);
try{await window.mastergravity.sendRealtime({type:"conversation.item.create",item:{type:"message",role:"user",content:[{type:"input_text",text}]}});await window.mastergravity.sendRealtime({type:"response.create"});}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
};
const stopRealtime=async()=>{try{await window.mastergravity.stopRealtime();setRealtimeConnected(false);setNotice("Realtime session stopped.");}catch(reason){setError(String(reason));}};
return <div className="creative-page"><div className="page-heading"><div><div className="eyebrow"><Sparkles size={13}/> MULTIMODAL GENERATION</div><h1>Creative Studio</h1><p>Image, video, 3D, audio, realtime and embedding workflows.</p></div><button className="secondary-button" onClick={()=>void onRefresh()} disabled={refreshing}><RefreshCw size={14} className={refreshing?"spin":""}/> Refresh catalogs</button></div>
<div className="creative-tabs">{TABS.map(item=><button key={item.id} className={tab===item.id?"creative-tab active":"creative-tab"} onClick={()=>{setTab(item.id);setOutput(null);setError("");setModelId("");}}><item.icon size={16}/><span>{item.label}</span></button>)}</div>
<div className="creative-layout"><section className="creative-workspace"><div className="studio-description"><div className="studio-icon"><Sparkles size={18}/></div><div><h2>{TABS.find(item=>item.id===tab)?.label} workspace</h2><p>{TABS.find(item=>item.id===tab)?.description}</p></div></div>
{tab==="realtime"?<div className="realtime-panel"><div className="realtime-status"><span className={realtimeConnected?"status-dot":"status-dot muted"}/>{realtimeConnected?"Connected":"Not connected"}<span className="realtime-hint">Session runs in desktop main process.</span></div><div className="realtime-log">{realtimeLog.length?realtimeLog.map((line,index)=><pre key={index}>{line}</pre>):<span>Realtime events will appear here.</span>}</div><div className="realtime-input"><input value={realtimeText} onChange={event=>setRealtimeText(event.target.value)} onKeyDown={event=>event.key==="Enter"&&void sendRealtimeText()} placeholder="Send a realtime text message..."/><button className="primary-button" disabled={!realtimeConnected||!realtimeText.trim()} onClick={()=>void sendRealtimeText()}>Send</button></div><div className="studio-actions"><button className="primary-button" disabled={busy||realtimeConnected} onClick={()=>void connectRealtime()}>{busy?<Loader2 size={14} className="spin"/>:<Radio size={14}/>}Connect</button><button className="secondary-button" disabled={!realtimeConnected} onClick={()=>void stopRealtime()}>Stop</button></div><p className="studio-disclaimer">This milestone provides realtime text events. Microphone capture and speaker playback are not yet implemented.</p></div>
:<div className="generation-form">
{tab==="audio"&&<label className="field-label">AUDIO TASK<select value={audioTask} onChange={event=>{setAudioTask(event.target.value as AudioTask);setModelId("");}}><option value="tts">Text to speech</option><option value="transcription">Transcribe an audio file</option><option value="music">Music generation</option></select></label>}
{(tab==="image"||tab==="video"||tab==="audio"&&(audioTask==="tts"||audioTask==="music"))&&<label className="field-label">PROMPT<textarea value={prompt} onChange={event=>setPrompt(event.target.value)} placeholder={tab==="image"?"A cinematic photorealistic scene...":tab==="video"?"Describe the action, camera movement and scene...":audioTask==="music"?"Describe music style, mood, instruments and structure...":"Text to speak aloud..."} rows={5}/></label>}
{tab==="3d"&&<label className="field-label">IMAGE REFERENCE URL<input value={imageUrl} onChange={event=>setImageUrl(event.target.value)} placeholder="https://example.com/reference-image.png"/><small>Free Sandflow image-to-3D models require a public HTTPS image URL.</small></label>}
{tab==="embedding"&&<label className="field-label">TEXT TO EMBED<textarea value={prompt} onChange={event=>setPrompt(event.target.value)} rows={5} placeholder="Paste text or project content to create a vector..."/></label>}
{tab==="video"&&<label className="field-label">DURATION<select value={String(duration)} onChange={event=>setDuration(Number(event.target.value))}><option value="5">5 seconds</option><option value="10">10 seconds</option><option value="15">15 seconds</option><option value="20">20 seconds</option></select></label>}
{tab==="audio"&&audioTask==="music"&&<><label className="field-label">REQUESTED MUSIC LENGTH<select value={String(audioDuration)} onChange={event=>setAudioDuration(Number(event.target.value))}><option value="30">30 seconds</option><option value="60">60 seconds</option><option value="90">90 seconds</option><option value="120">120 seconds</option><option value="180">180 seconds</option><option value="240">240 seconds</option></select></label><label className="preference-checkbox"><input type="checkbox" checked={instrumental} onChange={event=>setInstrumental(event.target.checked)}/> Instrumental music (no vocals)</label></>}
{tab==="audio"&&audioTask==="transcription"&&<TranscriptionUploader models={transcriptionModels}/>}
{tab!=="embedding"&&!(tab==="audio"&&audioTask==="transcription")&&<label className="field-label">MODEL<select value={modelId||selectedModel?.id||""} onChange={event=>setModelId(event.target.value)}><option value="">Choose live free model</option>{visibleModels.map(item=><option key={item.providerId+item.id} value={item.id}>{item.name} · {item.providerId}</option>)}</select><small>Only models in the current live free catalogue can be selected.</small></label>}
{tab==="video"&&<div className="model-note"><span className="note-icon">!</span>Cosmos3-Super (64B) has no hosted NVIDIA API listed. Cosmos3-Nano (16B) is a separate trial endpoint, not the Super model.</div>}
{tab==="3d"&&<div className="model-note"><span className="note-icon">!</span>Sandflow free 3D models have strict per-model rate and concurrency limits.</div>}
{tab==="audio"&&audioTask==="music"&&<div className="model-note"><span className="note-icon">!</span>Only models present in the current live free=true audio catalogue can run. Some providers may still require eligible Quest balance; no paid model is selected automatically.</div>}
<div className="generation-footer"><span><span className="shield-icon">✓</span> Strict free-only routing</span><button className="primary-button generate-button" onClick={()=>void runGeneration()} disabled={busy||noModels||tab==="audio"&&audioTask==="transcription"||(!prompt.trim()&&tab!=="3d")||(tab==="3d"&&!imageUrl.trim())}><>{busy?<Loader2 size={15} className="spin"/>:<Play size={15}/>}</> {busy?"Generating…":tab==="embedding"?"Create embedding":"Generate"}</button></div>
</div>}
{error&&<div className="creative-error">{error}</div>}{notice&&<div className="creative-success"><CheckCircle2 size={15}/>{notice}</div>}
{output&&<div className="creative-result">{output.previewDataUrl&&<img src={output.previewDataUrl} alt="Generated result"/>}{output.dimensions!==undefined&&<div className="embedding-result"><Waves size={25}/><b>{output.dimensions} dimensions</b><span>{output.modelId}</span></div>}<div className="result-meta"><div><b>{output.filename??"Embedding result"}</b><small>{output.provider} · {output.modelId}</small>{output.path&&<small>{output.path}</small>}</div>{output.path&&<button className="secondary-button" onClick={()=>void window.mastergravity.openOutput(output.path!)}><Download size={14}/> Open output</button>}</div></div>}
</section><aside className="creative-side"><div className="side-section-title"><span>MODEL AVAILABILITY</span><span className="live-pill"><i/> Live catalog</span></div><div className="availability-card"><div className="availability-number">{models.length}</div><div><b>Creative models found</b><small>Current free=true catalogue</small></div></div>
{visibleModels.slice(0,9).map(item=><div className="available-model" key={item.providerId+item.id}><div className="model-status-dot"/><div><b>{item.name}</b><small>{item.id}</small></div><span className="free-tag">{item.providerId==="nvidia"?"TRIAL":"FREE"}</span></div>)}
{noModels&&<div className="no-model-note">No eligible model in this category. Connect the provider or refresh the live catalog.</div>}<div className="model-policy"><ShieldCheck size={15}/><div><b>No paid fallback</b><p>Every generation checks the live free catalogue. Paid-only models are blocked.</p></div></div></aside></div></div>;
}
function TranscriptionUploader({models}:{models:CreativeModel[]}){
const [modelId,setModelId]=useState(models[0]?.id??""),[filename,setFilename]=useState(""),[busy,setBusy]=useState(false),[transcript,setTranscript]=useState(""),[error,setError]=useState("");
const transcribe=async(file:File)=>{if(!modelId){setError("No free transcription model is currently listed.");return;}setBusy(true);setFilename(file.name);setError("");setTranscript("");try{const result=await window.mastergravity.transcribeAudio(file.name,await file.arrayBuffer(),modelId);setTranscript(String(result.text??JSON.stringify(result)));}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}finally{setBusy(false);}};
return <div className="transcription-box"><label className="field-label">TRANSCRIPTION MODEL<select value={modelId} onChange={event=>setModelId(event.target.value)}>{models.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label className="upload-control"><Mic2 size={15}/><span>{filename||"Choose an audio file"}</span><input type="file" accept="audio/*" disabled={!models.length||busy} onChange={event=>{const file=event.target.files?.[0];if(file)void transcribe(file);}}/></label>{busy&&<span className="small-loading"><Loader2 size={13} className="spin"/>Transcribing…</span>}{transcript&&<pre className="transcript-output">{transcript}</pre>}{error&&<span className="creative-error">{error}</span>}{!models.length&&<span className="no-model-note">No free transcription model in the live catalog.</span>}</div>;
}
