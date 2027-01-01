import { useEffect, useState } from "react";
import { Activity, Check, ChevronDown, CircleAlert, Cpu, KeyRound, Loader2, RefreshCw, ShieldCheck, Wifi, X, SlidersHorizontal } from "lucide-react";
import type { DesktopSettings, ModelRefreshResult } from "../../../shared/types";
type ProviderConfig={id:string;kind:string;enabled:boolean;freeTierConfirmed?:boolean;limits?:{requestsPerMinute:number;requestsPerDay:number};};
interface Props{settings:DesktopSettings|null;modelData:ModelRefreshResult|null;loading:boolean;onRefresh:()=>Promise<void>;onSettingsSaved:()=>Promise<void>;onModelsChanged:(result:ModelRefreshResult)=>void;}
const PROVIDERS=[
{id:"openrouter",name:"OpenRouter",note:"GLM-5.3 Free · primary chat & coding",docs:"https://openrouter.ai/keys"},
{id:"groq",name:"Groq",note:"GPT-OSS 120B / 20B · Qwen coding fallbacks",docs:"https://console.groq.com/keys"},
{id:"nvidia",name:"NVIDIA NIM",note:"Nemotron reasoning · Cosmos3-Nano 16B",docs:"https://build.nvidia.com/"},
{id:"pollinations",name:"Pollinations AI",note:"FLUX Schnell · video · 3D · audio · realtime · embeddings",docs:"https://enter.pollinations.ai/"},
{id:"gemini",name:"Google Gemini",note:"Optional account-verified free-tier fallback",docs:"https://aistudio.google.com/app/apikey"},
{id:"ollama-local",name:"Ollama Local",note:"Local inference · loopback only",docs:"https://ollama.com/"},
{id:"lmstudio-local",name:"LM Studio",note:"Local OpenAI-compatible inference",docs:"https://lmstudio.ai/"}
];
export default function ModelHubPanel({settings,modelData,loading,onRefresh,onSettingsSaved}:Props){
const [keys,setKeys]=useState<Record<string,string>>({}),[keyStatus,setKeyStatus]=useState<Record<string,boolean>>({}),[busy,setBusy]=useState<string|null>(null),[notice,setNotice]=useState(""),[expanded,setExpanded]=useState("openrouter");
const [theme,setTheme]=useState<"midnight"|"graphite">(settings?.theme??"midnight");
const [defaultThinking,setDefaultThinking]=useState<"low"|"medium"|"high"|"max">(settings?.defaultThinking??"high");
const [autoRefreshModels,setAutoRefreshModels]=useState(settings?.autoRefreshModels??true);
const [preferencesBusy,setPreferencesBusy]=useState(false);
useEffect(()=>{if(settings){setTheme(settings.theme);setDefaultThinking(settings.defaultThinking);setAutoRefreshModels(settings.autoRefreshModels);}},[settings?.theme,settings?.defaultThinking,settings?.autoRefreshModels]);
useEffect(()=>{let alive=true;Promise.all(PROVIDERS.map(async item=>[item.id,await window.mastergravity.hasProviderKey(item.id)] as const)).then(values=>{if(alive)setKeyStatus(Object.fromEntries(values));}).catch(()=>undefined);return()=>{alive=false;};},[]);
const provider=(id:string)=>settings?.providers.find(item=>item.id===id) as ProviderConfig|undefined;
const saveKey=async(id:string)=>{setBusy(id);setNotice("");try{await window.mastergravity.saveProviderKey(id,keys[id]??"");setKeys(current=>({...current,[id]:""}));setKeyStatus(current=>({...current,[id]:true}));setNotice(PROVIDERS.find(item=>item.id===id)?.name+" key encrypted in Windows secure storage.");}catch(error){setNotice(error instanceof Error?error.message:String(error));}finally{setBusy(null);}};
const savePreferences=async()=>{
setPreferencesBusy(true);setNotice("");
try{await window.mastergravity.savePreferences({theme,defaultThinking,autoRefreshModels});await onSettingsSaved();setNotice("Application preferences saved.");}
catch(error){setNotice(error instanceof Error?error.message:String(error));}
finally{setPreferencesBusy(false);}
};
const updateProvider=async(id:string,updates:Record<string,unknown>)=>{const current=provider(id);if(!current)return;setBusy(id);setNotice("");try{await window.mastergravity.saveProvider({...current,...updates} as Record<string,unknown>);await onSettingsSaved();setNotice(id+" settings saved.");}catch(error){setNotice(error instanceof Error?error.message:String(error));}finally{setBusy(null);}};
return <div className="modelhub-page">
<div className="page-heading"><div><div className="eyebrow"><Cpu size={13}/> INTELLIGENCE INFRASTRUCTURE</div><h1>Model Hub</h1><p>One unified gateway for chat, coding, reasoning and local AI.</p></div><button className="primary-button" onClick={()=>void onRefresh()} disabled={loading}><RefreshCw size={15} className={loading?"spin":""}/>{loading?"Discovering…":"Discover models"}</button></div>
<section className="preferences-card">
 <div className="preferences-title"><div><h3><SlidersHorizontal size={14}/> Application preferences</h3><p>Saved on this device and applied on next launch.</p></div><button className="primary-button" onClick={()=>void savePreferences()} disabled={preferencesBusy}>{preferencesBusy?<Loader2 size={13} className="spin"/>:<Check size={13}/>}Save preferences</button></div>
 <div className="preferences-fields">
  <label>Appearance<select value={theme} onChange={event=>setTheme(event.target.value as "midnight"|"graphite")}><option value="midnight">Midnight</option><option value="graphite">Graphite</option></select></label>
  <label>Default thinking<select value={defaultThinking} onChange={event=>setDefaultThinking(event.target.value as "low"|"medium"|"high"|"max")}><option value="low">Low</option><option value="medium">Balanced (mapped per model)</option><option value="high">High</option><option value="max">Max</option></select></label>
  <label className="preference-checkbox"><input type="checkbox" checked={autoRefreshModels} onChange={event=>setAutoRefreshModels(event.target.checked)}/> Refresh free model catalog on startup</label>
 </div>
</section>
<div className="model-hero"><div className="model-hero-left"><div className="glm-mark">GLM</div><div><span className="hero-overline">DEFAULT CHAT & CODING MODEL</span><h2>GLM-5.3 <span>Free</span></h2><p>OpenRouter · z-ai/glm-5.3:free</p><div className="hero-tags"><span><ShieldCheck size={12}/> Free variant</span><span><Activity size={12}/> Low / High / Max</span><span><Wifi size={12}/> Tool calling</span></div></div></div><div className="hero-status"><span className={provider("openrouter")?.enabled?"status-dot":"status-dot muted"}/>{provider("openrouter")?.enabled?"Provider enabled":"Connect OpenRouter"}</div></div>
<div className="modelhub-grid"><section className="hub-section"><div className="section-heading"><div><h3>Provider connections</h3><p>API keys stay encrypted on this Windows device.</p></div><span className="section-count">{PROVIDERS.length} providers</span></div><div className="provider-list">
{PROVIDERS.map(item=>{const p=provider(item.id),isOpen=expanded===item.id,local=item.id.endsWith("-local");return <article className={"provider-card "+(p?.enabled?"provider-enabled":"")} key={item.id}>
<button className="provider-summary" onClick={()=>setExpanded(isOpen?"":item.id)}><div className={"provider-icon "+item.id}><span>{item.id==="openrouter"?"OR":item.id==="groq"?"G":item.id==="nvidia"?"N":item.id==="pollinations"?"P":item.id==="gemini"?"✦":item.id==="ollama-local"?"O":"LM"}</span></div><div className="provider-title"><b>{item.name}</b><small>{item.note}</small></div><span className={"connection-state "+(p?.enabled?"connected":"")}>{p?.enabled?"Enabled":"Disabled"}</span><ChevronDown size={15} className={isOpen?"rotate":""}/></button>
{isOpen&&<div className="provider-config">{!local&&<div className="credential-row"><label><KeyRound size={13}/> API key <small>{keyStatus[item.id]?"Saved securely":"Not configured"}</small></label><div className="key-entry"><input type="password" autoComplete="off" value={keys[item.id]??""} onChange={event=>setKeys(current=>({...current,[item.id]:event.target.value}))} placeholder={keyStatus[item.id]?"Key saved · enter a replacement":"Paste API key locally"}/><button className="secondary-button" disabled={busy===item.id||!(keys[item.id]??"").trim()} onClick={()=>void saveKey(item.id)}>{busy===item.id?<Loader2 size={13} className="spin"/>:"Save key"}</button></div></div>}
{(item.id==="groq"||item.id==="gemini")&&<label className="acknowledgement"><input type="checkbox" checked={Boolean(p?.freeTierConfirmed)} onChange={event=>void updateProvider(item.id,{freeTierConfirmed:event.target.checked})}/><span>I verified this account is on a no-billing free tier. This is my attestation; the API cannot prove billing state.</span></label>}
{item.id==="nvidia"&&<label className="acknowledgement"><input type="checkbox" checked={Boolean(p?.freeTierConfirmed)} onChange={event=>void updateProvider(item.id,{freeTierConfirmed:event.target.checked})}/><span>I accept NVIDIA API Trial Terms and allow only documented zero-price endpoints with local request caps.</span></label>}
{item.id==="pollinations"&&<div className="provider-note"><CircleAlert size={14}/> Zero-price free models can still require positive eligible Quest or plan balance. Paid-only models are blocked.</div>}
<div className="provider-footer"><a href={item.docs} target="_blank" rel="noreferrer">Provider dashboard ↗</a><button className={p?.enabled?"secondary-button":"primary-button"} disabled={busy===item.id||(!local&&!keyStatus[item.id]&&!Boolean((keys[item.id]??"").trim())&&!p?.enabled)} onClick={()=>void updateProvider(item.id,{enabled:!p?.enabled})}>{p?.enabled?"Disable provider":"Enable provider"}</button></div>
</div>}</article>;})}</div>{notice&&<div className="inline-notice"><Check size={14}/>{notice}<button onClick={()=>setNotice("")}><X size={13}/></button></div>}</section>
<section className="hub-section catalog-section"><div className="section-heading"><div><h3>Live model catalog</h3><p>Only models passing the free-only gate can be routed.</p></div><span className="section-count">{modelData?.models.length??0} eligible</span></div><div className="catalog-list">{(modelData?.models??[]).map(model=><div className="catalog-model" key={model.providerId+model.id}><div><b>{model.id}</b><small>{model.providerId} · {(model.contextWindow/1000).toFixed(0)}K context · {model.capabilities.tools?"Tool calling":"Text model"}</small></div><span className="free-tag">FREE</span></div>)}{!modelData?.models.length&&<div className="catalog-empty"><Cpu size={24}/><b>No eligible models discovered yet</b><span>Connect a provider, then run discovery.</span></div>}</div><div className="catalog-foot"><ShieldCheck size={14}/> Unknown and paid models are rejected before routing.</div></section></div>
<div className="modelhub-footnote"><CircleAlert size={14}/> Free provider quotas and billing rules can change. Account billing state cannot be independently checked by model discovery.</div></div>;
}
