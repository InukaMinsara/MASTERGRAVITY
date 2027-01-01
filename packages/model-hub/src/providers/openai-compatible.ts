import type {ChatRequest,ChatResponse,ModelRecord,ProviderAdapter,ProviderConfig,SecretStore,ThinkingEffort} from "../types";
import {assertTrustedEndpoint,endpoint,readSecret,requestJson,asNumber,asString} from "./provider-base";
import {assertFreeOnlyEligible} from "../security/free-only";
interface ListedModel{id?:string;context_window?:number;context_length?:number;supported_parameters?:string[];capabilities?:string[];pricing?:{prompt?:number|string;completion?:number|string};}
type ModelList={data?:ListedModel[];models?:ListedModel[]}|ListedModel[];
interface Completion{model?:string;choices?:Array<{message?:{content?:string|Array<{text?:string}>;tool_calls?:Array<{id?:string;function?:{name?:string;arguments?:string}}>}}>;usage?:{prompt_tokens?:number;completion_tokens?:number};}
const GROQ_FREE_PLAN_MODELS=new Set(["openai/gpt-oss-120b","openai/gpt-oss-20b","qwen/qwen3.8-27b"]);
const NVIDIA_FREE_ENDPOINT_MODELS=new Set(["nvidia/nemotron-3.5-super-vl-120b-a12b"]);
const KNOWN_TOOLS=new Set([...GROQ_FREE_PLAN_MODELS,...NVIDIA_FREE_ENDPOINT_MODELS]);
const KNOWN_VISION=new Set(["nvidia/nemotron-3.5-super-vl-120b-a12b"]);
const REASONING:Record<string,ThinkingEffort[]>={"qwen/qwen3.8-27b":["low","medium","high"],"openai/gpt-oss-120b":["low","medium","high"],"openai/gpt-oss-20b":["low","medium","high"],"nvidia/nemotron-3.5-super-vl-120b-a12b":["low","high"]};
export class OpenAICompatibleAdapter implements ProviderAdapter{
  constructor(readonly config:ProviderConfig,private readonly secrets:SecretStore){
    if(!["groq","lmstudio","nvidia","pollinations"].includes(config.kind))throw new Error("Unsupported OpenAI-compatible provider: "+config.kind);
  }
  private get baseUrl():string{
    if(this.config.baseUrl)return this.config.baseUrl;
    switch(this.config.kind){
      case "groq":return "https://api.groq.com/openai/v1";
      case "lmstudio":return "http://127.0.0.1:1234/v1";
      case "nvidia":return "https://integrate.api.nvidia.com/v1";
      case "pollinations":return "https://gen.pollinations.ai/v1";
      default:throw new Error("Missing provider URL.");
    }
  }
  async discoverModels():Promise<ModelRecord[]>{
    assertTrustedEndpoint(this.config,this.baseUrl);
    const headers:Record<string,string>={};
    if(this.config.kind!=="lmstudio")headers.Authorization="Bearer "+await readSecret(this.config,this.secrets);
    const url=this.config.kind==="pollinations"
      ?endpoint(this.baseUrl.replace(/\/v1\/?$/,""),"text/models?free=true&limit=500")
      :endpoint(this.baseUrl,"models");
    const payload=await requestJson<ModelList>(url,{method:"GET",headers},this.config.kind);
    const items=Array.isArray(payload)?payload:(payload.data??payload.models??[]);
    return items.filter(item=>item.id).map(item=>{
      const id=asString(item.id),local=this.config.kind==="lmstudio",polli=this.config.kind==="pollinations";
      const ownerConfirmed=this.config.freeTierConfirmed===true&&(this.config.limits?.requestsPerMinute??0)>0&&(this.config.limits?.requestsPerDay??0)>0;
      const attestedGroq=ownerConfirmed&&GROQ_FREE_PLAN_MODELS.has(id);
      const verifiedNvidia=this.config.kind==="nvidia"&&NVIDIA_FREE_ENDPOINT_MODELS.has(id);
      const input=item.pricing?.prompt===undefined?undefined:asNumber(item.pricing.prompt)*1_000_000;
      const output=item.pricing?.completion===undefined?undefined:asNumber(item.pricing.completion)*1_000_000;
      const pricingZero=(input===undefined||input===0)&&(output===undefined||output===0);
      const pollinationsFree=polli&&pricingZero;
      return {
        id,name:id,providerId:this.config.id,providerKind:this.config.kind,contextWindow:asNumber(item.context_window??item.context_length),
        capabilities:{tools:Boolean(item.supported_parameters?.includes("tools")||item.capabilities?.includes("tool_calling")||KNOWN_TOOLS.has(id)),vision:Boolean(item.capabilities?.includes("vision")||KNOWN_VISION.has(id)),structuredOutput:Boolean(item.supported_parameters?.includes("response_format")||KNOWN_TOOLS.has(id)),streaming:true},
        pricing:{...(input===undefined?{}:{inputUsdPerMillion:input}),...(output===undefined?{}:{outputUsdPerMillion:output})},
        freeStatus:local||pollinationsFree||verifiedNvidia?"verified-free":attestedGroq?"attested-free":"unknown",
        freeReason:local?"Local LM Studio inference.":pollinationsFree?"Returned by Pollinations' live free=true catalogue; positive eligible balance may still be required.":verifiedNvidia?"Official NVIDIA free serverless endpoint model; Trial Terms opt-in and local caps are still required.":attestedGroq?"Groq free-plan model with owner confirmation and local caps.":"No verified no-billing entitlement for this model.",
        local,lastSeenAt:Date.now(),...(REASONING[id]?{reasoningEfforts:REASONING[id]}:{})
      };
    });
  }
  async chat(request:ChatRequest):Promise<ChatResponse>{
    assertTrustedEndpoint(this.config,this.baseUrl);
    const liveModel=(await this.discoverModels()).find(model=>model.id===request.modelId);
    if(!liveModel)throw new Error(this.config.kind+" model is not in the live catalogue.");
    assertFreeOnlyEligible(liveModel,this.config);
    if(request.reasoningEffort&&request.reasoningEffort!=="none"&&liveModel.reasoningEfforts?.length&&!liveModel.reasoningEfforts.includes(request.reasoningEffort)){
      throw new Error("Model does not support the requested reasoning effort.");
    }
    const local=this.config.kind==="lmstudio",headers:Record<string,string>={"Content-Type":"application/json"};
    if(!local)headers.Authorization="Bearer "+await readSecret(this.config,this.secrets);
    const body:Record<string,unknown>={model:request.modelId,messages:request.messages,temperature:request.temperature,max_tokens:request.maxTokens,tools:request.tools,stream:false};
    if(request.reasoningEffort&&request.reasoningEffort!=="none"){
      if(this.config.kind==="nvidia"){
        // NVIDIA Nemotron uses chat_template_kwargs.enable_thinking, not reasoning_effort.
        body.extra_body={chat_template_kwargs:{enable_thinking:true}};
      }else if(this.config.kind==="groq"||this.config.kind==="pollinations"){
        body.reasoning_effort=request.reasoningEffort;
      }else if(this.config.kind==="lmstudio"){
        // Local runtimes may ignore unsupported reasoning controls; never send a guessed schema.
      }
    }else if(this.config.kind==="nvidia"){
      body.extra_body={chat_template_kwargs:{enable_thinking:false}};
    }
    const payload=await requestJson<Completion>(endpoint(this.baseUrl,"chat/completions"),{method:"POST",headers,body:JSON.stringify(body),signal:request.signal},this.config.kind);
    const msg=payload.choices?.[0]?.message,content=Array.isArray(msg?.content)?msg.content.map(p=>p.text??"").join(""):asString(msg?.content);
    return {content,toolCalls:(msg?.tool_calls??[]).map(c=>({id:asString(c.id,crypto.randomUUID()),name:asString(c.function?.name),arguments:asString(c.function?.arguments,"{}")})),modelId:asString(payload.model,request.modelId),providerId:this.config.id,usage:{...(payload.usage?.prompt_tokens===undefined?{}:{inputTokens:payload.usage.prompt_tokens}),...(payload.usage?.completion_tokens===undefined?{}:{outputTokens:payload.usage.completion_tokens})}};
  }
}