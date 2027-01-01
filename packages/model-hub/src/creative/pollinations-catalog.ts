import type {SecretStore} from "../types";
import type {CreativeDiscoveryResult,CreativeModel,CreativeModality,CreativeModelChoice} from "./types";
import {AUDIO_TASK_PREFERENCES,CREATIVE_MODEL_PREFERENCES} from "./model-preferences";
const BASE="https://gen.pollinations.ai";
const CATEGORIES:CreativeModality[]=["text","image","video","audio","realtime","3d","embedding"];
type RawModel={id?:string;model?:string;name?:string;title?:string;category?:string;publisher?:string;paid_only?:boolean;input_modalities?:string[];output_modalities?:string[];capabilities?:string[];context_length?:number;context_window?:number;voices?:string[];};
function records(payload:unknown):RawModel[]{
  if(Array.isArray(payload))return payload as RawModel[];
  if(payload&&typeof payload==="object"){
    const obj=payload as {data?:unknown;models?:unknown};
    if(Array.isArray(obj.data))return obj.data as RawModel[];
    if(Array.isArray(obj.models))return obj.models as RawModel[];
  }
  return [];
}
function selectPreferred(category:CreativeModel[],preferences:string[]):CreativeModel|undefined{
  for(const id of preferences){
    const match=category.find(model=>model.id===id);
    if(match)return match;
  }
  return category[0];
}
export type AudioTask="textToSpeech"|"transcription"|"music";
export class PollinationsCatalog{
  constructor(private readonly secrets:SecretStore){}
  private async headers():Promise<Record<string,string>>{
    const key=await this.secrets.getSecret("mastergravity.pollinations.api-key");
    return key?{Authorization:"Bearer "+key}:{};
  }
  async discover(modality:CreativeModality):Promise<CreativeModel[]>{
    const response=await fetch(BASE+"/models?category="+encodeURIComponent(modality)+"&free=true&limit=500",{headers:await this.headers(),signal:AbortSignal.timeout(25_000)});
    if(!response.ok)throw new Error("Pollinations catalogue HTTP "+response.status);
    const payload=await response.json() as unknown;
    return records(payload).filter(item=>item.paid_only===false).map(item=>{
      const id=item.id??item.model??"";
      return {
        id,name:item.title??item.name??id,providerId:"pollinations" as const,modality,
        free:true,freeProof:"pollinations-free-filter" as const,availability:"available" as const,
        inputModalities:item.input_modalities??[],outputModalities:item.output_modalities??[],
        ...(typeof item.context_length==="number"?{contextWindow:item.context_length}:typeof item.context_window==="number"?{contextWindow:item.context_window}:{}),
        capabilities:item.capabilities??[],...(item.voices?{voices:item.voices}:{}),
        priceDescription:"Included in the live free=true catalogue with paid_only:false. Pollinations may still consume Pollen balance or enforce account quotas.",
        notes:"Pollinations free models share account-wide rate limits and may have additional model-specific restrictions.",discoveredAt:Date.now()
      } satisfies CreativeModel;
    }).filter(model=>model.id.length>0);
  }
  async discoverAll():Promise<CreativeDiscoveryResult>{
    const settled=await Promise.all(CATEGORIES.map(async modality=>{
      try{return {modality,models:await this.discover(modality)} as const;}
      catch(error){return {modality,error:error instanceof Error?error.message:String(error)} as const;}
    }));
    const models:CreativeModel[]=[];
    const issues:CreativeDiscoveryResult["issues"]=[];
    for(const result of settled){
      if("models" in result)models.push(...(result.models??[]));
      else issues.push({modality:result.modality,message:result.error});
    }
    return {models,issues};
  }
  choose(modality:CreativeModality,available:CreativeModel[]):CreativeModelChoice{
    const category=available.filter(x=>x.modality===modality&&x.free&&x.availability==="available");
    const preferences=modality==="text"?[]:CREATIVE_MODEL_PREFERENCES[modality];
    const selected=selectPreferred(category,preferences);
    return {modality,preferredIds:preferences,available:category,...(selected?{selected}:{}),...(!selected?{blockedReason:"No model in the current live Pollinations free=true catalogue. No generation request will be sent."}:{})};
  }
  chooseAudioTask(task:AudioTask,available:CreativeModel[]):CreativeModelChoice{
    const category=available.filter(x=>x.modality==="audio"&&x.free&&x.availability==="available");
    const preferred=AUDIO_TASK_PREFERENCES[task],selected=selectPreferred(category,preferred);
    return {modality:"audio",preferredIds:preferred,available:category,...(selected?{selected}:{}),...(!selected?{blockedReason:"No free Pollinations audio model is listed for "+task+". Generation is disabled."}:{})};
  }
}