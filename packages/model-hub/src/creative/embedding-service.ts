import {PollinationsCatalog} from "./pollinations-catalog";
import {PollinationsMediaClient} from "./pollinations-media-client";
import {isLoopbackUrl} from "../security/free-only";
export interface EmbeddingResult{
  provider:"pollinations"|"ollama";
  modelId:string;
  result:unknown;
  fallbackReason?:string;
}
/**
 * Prefer a currently listed Pollinations free embedding model. If the live free
 * catalogue is empty/unreachable, use an already-installed local Ollama embedding
 * model on loopback. It never downloads a local model or uses a paid API.
 */
export class EmbeddingService{
  constructor(
    private readonly catalog:PollinationsCatalog,
    private readonly media:PollinationsMediaClient,
    private readonly ollamaBaseUrl="http://127.0.0.1:11434",
    private readonly localModelId="qwen3-embedding:0.6b"
  ){}
  async embed(input:string|string[]):Promise<EmbeddingResult>{
    let pollinationsError:string|undefined;
    try{
      const choices=await this.catalog.discover("embedding");
      const selected=this.catalog.choose("embedding",choices);
      if(selected.selected){
        const result=await this.media.embed(input,selected.selected.id);
        return {provider:"pollinations",modelId:selected.selected.id,result};
      }
      pollinationsError=selected.blockedReason;
    }catch(error){pollinationsError=error instanceof Error?error.message:String(error);}
    if(!isLoopbackUrl(this.ollamaBaseUrl))throw new Error("Local embedding fallback permits only a loopback Ollama address.");
    const tagsResponse=await fetch(this.ollamaBaseUrl.replace(/\/+$/,"")+"/api/tags",{signal:AbortSignal.timeout(10_000)});
    if(!tagsResponse.ok)throw new Error("No free Pollinations embedding model is available, and local Ollama is unreachable. "+(pollinationsError??""));
    const tags=await tagsResponse.json() as {models?:Array<{name?:string;model?:string}>};
    const installed=(tags.models??[]).some(model=>(model.name??model.model)===this.localModelId);
    if(!installed)throw new Error("No free Pollinations embedding model is available, and local model "+this.localModelId+" is not installed. "+(pollinationsError??""));
    const response=await fetch(this.ollamaBaseUrl.replace(/\/+$/,"")+"/api/embed",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({model:this.localModelId,input}),
      signal:AbortSignal.timeout(60_000)
    });
    if(!response.ok)throw new Error("Local Ollama embedding failed (HTTP "+response.status+"): "+(await response.text().catch(()=>"")).slice(0,300));
    return {provider:"ollama",modelId:this.localModelId,result:await response.json(),fallbackReason:pollinationsError};
  }
}
