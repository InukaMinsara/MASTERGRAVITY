import type {ModelRecord,ProviderConfig} from "../types";
import {assertTrustedEndpoint} from "../providers/provider-base";
export class FreeOnlyPolicyError extends Error{constructor(message:string){super(message);this.name="FreeOnlyPolicyError";}}
const NVIDIA_FREE_MODELS=new Set(["nvidia/nemotron-3.5-super-vl-120b-a12b"]);
export function isLoopbackUrl(value:string):boolean{
  try{const host=new URL(value).hostname.toLowerCase();return host==="localhost"||host==="127.0.0.1"||host==="::1"||host==="[::1]";}catch{return false;}
}
export function isFreeOnlyEligible(model:ModelRecord,provider:ProviderConfig):boolean{
  if(!provider.enabled||model.providerId!==provider.id||model.providerKind!==provider.kind)return false;
  try{assertTrustedEndpoint(provider,provider.baseUrl??defaultBaseUrl(provider.kind));}catch{return false;}
  const zeroPrice=(model.pricing?.inputUsdPerMillion===undefined||model.pricing.inputUsdPerMillion===0)&&
    (model.pricing?.outputUsdPerMillion===undefined||model.pricing.outputUsdPerMillion===0);
  if(provider.kind==="openrouter")return model.id.endsWith(":free")&&model.freeStatus==="verified-free"&&zeroPrice;
  if(provider.kind==="pollinations")return model.freeStatus==="verified-free"&&zeroPrice;
  if(provider.kind==="ollama"||provider.kind==="lmstudio")return model.local&&model.freeStatus==="verified-free";
  if(provider.kind==="nvidia")return NVIDIA_FREE_MODELS.has(model.id)&&model.freeStatus==="verified-free"&&zeroPrice&&provider.freeTierConfirmed===true&&
    (provider.limits?.requestsPerMinute??0)>0&&(provider.limits?.requestsPerDay??0)>0;
  if(provider.kind==="groq"||provider.kind==="gemini")return model.freeStatus==="attested-free"&&zeroPrice&&provider.freeTierConfirmed===true&&
    (provider.limits?.requestsPerMinute??0)>0&&(provider.limits?.requestsPerDay??0)>0;
  return false;
}
function defaultBaseUrl(kind:ProviderConfig["kind"]):string{
  switch(kind){
    case "openrouter":return "https://openrouter.ai/api/v1";
    case "groq":return "https://api.groq.com/openai/v1";
    case "gemini":return "https://generativelanguage.googleapis.com/v1beta";
    case "nvidia":return "https://integrate.api.nvidia.com/v1";
    case "pollinations":return "https://gen.pollinations.ai/v1";
    case "ollama":return "http://127.0.0.1:11434";
    case "lmstudio":return "http://127.0.0.1:1234/v1";
  }
}
export function assertFreeOnlyEligible(model:ModelRecord,provider:ProviderConfig):void{
  if(isFreeOnlyEligible(model,provider))return;
  throw new FreeOnlyPolicyError("Blocked by free-only policy: "+provider.kind+"/"+model.id);
}