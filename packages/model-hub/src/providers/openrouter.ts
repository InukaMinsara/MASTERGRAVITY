import type {ChatRequest,ChatResponse,ModelRecord,ProviderAdapter,ProviderConfig,SecretStore,ThinkingEffort} from "../types";
import {assertTrustedEndpoint,endpoint,readSecret,requestJson,asNumber,asString} from "./provider-base";
import {assertFreeOnlyEligible} from "../security/free-only";
interface ORModel{id?:string;name?:string;context_length?:number;supported_parameters?:string[];architecture?:{input_modalities?:string[]};pricing?:{prompt?:string|number;completion?:string|number};}
interface ORList{data?:ORModel[];}
interface ORCompletion{model?:string;choices?:Array<{message?:{content?:string|Array<{text?:string}>;tool_calls?:Array<{id?:string;function?:{name?:string;arguments?:string}}>}}>;usage?:{prompt_tokens?:number;completion_tokens?:number};}
const EFFORTS:Record<string,ThinkingEffort[]>={"z-ai/glm-5.3:free":["low","high","max"],"recursive/flint-v1.1:free":["low","medium","high"],"nvidia/nemotron-3.5-super-vl:free":["low","medium","high"]};
export class OpenRouterAdapter implements ProviderAdapter{
  constructor(readonly config:ProviderConfig,private readonly secrets:SecretStore){}
  private get baseUrl():string{return this.config.baseUrl??"https://openrouter.ai/api/v1";}
  async discoverModels():Promise<ModelRecord[]>{
    assertTrustedEndpoint(this.config,this.baseUrl);
    const payload=await requestJson<ORList>(endpoint(this.baseUrl,"models"),{method:"GET"},"OpenRouter");
    return (payload.data??[]).filter(m=>m.id).map(m=>{
      const id=asString(m.id),free=id.endsWith(":free");
      const input=m.pricing?.prompt===undefined?undefined:asNumber(m.pricing.prompt)*1_000_000;
      const output=m.pricing?.completion===undefined?undefined:asNumber(m.pricing.completion)*1_000_000;
      return {
        id,name:asString(m.name,id),providerId:this.config.id,providerKind:"openrouter",contextWindow:asNumber(m.context_length),
        capabilities:{tools:m.supported_parameters?.includes("tools")??false,vision:m.architecture?.input_modalities?.includes("image")??false,structuredOutput:m.supported_parameters?.includes("response_format")??false,streaming:true},
        pricing:{...(input===undefined?{}:{inputUsdPerMillion:input}),...(output===undefined?{}:{outputUsdPerMillion:output})},
        freeStatus:free?"verified-free":"unknown",freeReason:free?"Explicit OpenRouter :free model variant.":"Not an explicit :free model variant.",
        local:false,lastSeenAt:Date.now(),...(EFFORTS[id]?{reasoningEfforts:EFFORTS[id]}:{})
      };
    });
  }
  async chat(request:ChatRequest):Promise<ChatResponse>{
    assertTrustedEndpoint(this.config,this.baseUrl);
    const liveModel=(await this.discoverModels()).find(model=>model.id===request.modelId);
    if(!liveModel)throw new Error("OpenRouter model is not in the live catalogue.");
    assertFreeOnlyEligible(liveModel,this.config);
    const key=await readSecret(this.config,this.secrets);
    const body:Record<string,unknown>={model:request.modelId,messages:request.messages,temperature:request.temperature,max_tokens:request.maxTokens,tools:request.tools,stream:false};
    if(request.reasoningEffort&&request.reasoningEffort!=="none"){
      if(!liveModel.reasoningEfforts?.includes(request.reasoningEffort))throw new Error("Model does not support the requested reasoning effort.");
      body.reasoning={effort:request.reasoningEffort};
    }
    const payload=await requestJson<ORCompletion>(endpoint(this.baseUrl,"chat/completions"),{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify(body),signal:request.signal},"OpenRouter");
    const msg=payload.choices?.[0]?.message,content=Array.isArray(msg?.content)?msg.content.map(p=>p.text??"").join(""):asString(msg?.content);
    return {content,toolCalls:(msg?.tool_calls??[]).map(c=>({id:asString(c.id,crypto.randomUUID()),name:asString(c.function?.name),arguments:asString(c.function?.arguments,"{}")})),modelId:asString(payload.model,request.modelId),providerId:this.config.id,usage:{...(payload.usage?.prompt_tokens===undefined?{}:{inputTokens:payload.usage.prompt_tokens}),...(payload.usage?.completion_tokens===undefined?{}:{outputTokens:payload.usage.completion_tokens})}};
  }
}