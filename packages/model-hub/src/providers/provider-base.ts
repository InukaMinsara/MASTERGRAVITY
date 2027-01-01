import type {ChatMessage,ProviderConfig,SecretStore} from "../types";
export class ProviderHttpError extends Error {
  readonly retryable:boolean;
  constructor(message:string,readonly status?:number){super(message);this.name="ProviderHttpError";this.retryable=status===undefined||status===402||status===408||status===409||status===429||status>=500;}
}
export function endpoint(baseUrl:string,path:string):string{return baseUrl.replace(/\/+$/,"")+"/"+path.replace(/^\/+/, "");}
export function serializeChatMessages(messages:ChatMessage[]):Record<string,unknown>[] {
  return messages.map(message=>({
    role:message.role,content:message.content,
    ...(message.name?{name:message.name}:{}),
    ...(message.toolCallId?{tool_call_id:message.toolCallId}:{}),
    ...(message.toolCalls?.length?{tool_calls:message.toolCalls.map(call=>({id:call.id,type:"function",function:{name:call.name,arguments:call.arguments}}))}:{})
  }));
}
export function assertTrustedEndpoint(config:ProviderConfig,value:string):void{
  let url:URL;try{url=new URL(value);}catch{throw new Error("Invalid provider endpoint URL.");}
  if(url.username||url.password||url.search||url.hash)throw new Error("Provider endpoints cannot contain embedded credentials, queries or fragments.");
  const path=url.pathname.replace(/\/+$/,"")||"/",host=url.hostname.toLowerCase();
  const localHost=host==="localhost"||host==="127.0.0.1"||host==="::1"||host==="[::1]";
  const trusted=
    (config.kind==="openrouter"&&url.protocol==="https:"&&host==="openrouter.ai"&&path==="/api/v1")||
    (config.kind==="groq"&&url.protocol==="https:"&&host==="api.groq.com"&&path==="/openai/v1")||
    (config.kind==="gemini"&&url.protocol==="https:"&&host==="generativelanguage.googleapis.com"&&path==="/v1beta")||
    (config.kind==="nvidia"&&url.protocol==="https:"&&host==="integrate.api.nvidia.com"&&path==="/v1")||
    (config.kind==="pollinations"&&url.protocol==="https:"&&host==="gen.pollinations.ai"&&path==="/v1")||
    (config.kind==="ollama"&&url.protocol==="http:"&&localHost&&path==="/")||
    (config.kind==="lmstudio"&&url.protocol==="http:"&&localHost&&path==="/v1");
  if(!trusted)throw new Error("Untrusted provider endpoint blocked by MASTERGRAVITY security policy.");
}
export async function readSecret(config:ProviderConfig,secrets:SecretStore):Promise<string>{
  if(!config.apiKeyRef)throw new Error("Missing API key reference for provider "+config.id);
  const value=await secrets.getSecret(config.apiKeyRef);if(!value)throw new Error("No credential stored for reference "+config.apiKeyRef);return value;
}
export async function requestJson<T>(url:string,init:RequestInit,providerName:string):Promise<T>{
  let response:Response;
  try{response=await fetch(url,{...init,signal:init.signal??AbortSignal.timeout(30_000)});}
  catch(error){throw new ProviderHttpError(providerName+" network request failed: "+String(error));}
  if(!response.ok){const body=(await response.text().catch(()=>"")).slice(0,400).replace(/Bearer\s+\S+/gi,"Bearer [redacted]");throw new ProviderHttpError(providerName+" HTTP "+response.status+(body?": "+body:""),response.status);}
  return await response.json() as T;
}
export function asNumber(value:unknown,fallback=0):number{const parsed=typeof value==="number"?value:Number(value);return Number.isFinite(parsed)?parsed:fallback;}
export function asString(value:unknown,fallback=""):string{return typeof value==="string"?value:fallback;}
