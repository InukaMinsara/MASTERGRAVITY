import type {ModelRecord,ProviderConfig} from "../types";
export class FreeQuotaExceededError extends Error{constructor(message:string){super(message);this.name="FreeQuotaExceededError";}}
/** Shared process-local quota guard. Persist this ledger in SQLite before production release. */
export class InMemoryQuotaGuard{
  private readonly timestamps=new Map<string,number[]>();
  private readonly sandflowStarts:number[]=[];
  private readonly sandflowModelStarts=new Map<string,number[]>();
  private readonly activeSandflowModels=new Set<string>();
  private activeSandflow=0;
  async reserve(model:ModelRecord,provider:ProviderConfig,now=Date.now()):Promise<void>{
    if(model.local)return;
    const configured=provider.limits;
    const limits=provider.kind==="openrouter"
      ?{requestsPerMinute:20,requestsPerDay:50}
      :provider.kind==="pollinations"
        ?{requestsPerMinute:Math.min(20,configured?.requestsPerMinute??20),requestsPerDay:Math.min(2000,configured?.requestsPerDay??2000)}
        :configured;
    if(!limits||limits.requestsPerMinute<=0||limits.requestsPerDay<=0)throw new FreeQuotaExceededError("No conservative free-tier caps configured for "+provider.id);
    const key=provider.kind==="pollinations"||provider.kind==="openrouter"?provider.id:provider.id+"::"+model.id;
    this.reserveWindow(key,limits.requestsPerMinute,limits.requestsPerDay,provider.id,now);
  }
  async runPollinations<T>(modelId:string,work:()=>Promise<T>,now=Date.now()):Promise<T>{
    this.prune(now);
    const sandflow=modelId==="sandflow/sand3d-instant-v1"||modelId==="sandflow/dust-v1-9b";
    if(sandflow){
      const modelHistory=this.sandflowModelStarts.get(modelId)??[];
      if(modelHistory.length>=1||this.activeSandflowModels.has(modelId))throw new FreeQuotaExceededError("Sandflow free models allow one active generation and one new start per minute per model.");
      if(this.sandflowStarts.length>=2)throw new FreeQuotaExceededError("Sandflow free models allow two generations per minute across the account.");
      if(this.activeSandflow>=2)throw new FreeQuotaExceededError("Sandflow free 3D concurrency limit reached.");
    }
    this.reserveWindow("pollinations",20,2000,"Pollinations",now);
    if(sandflow){
      const history=this.sandflowModelStarts.get(modelId)??[];
      history.push(now);this.sandflowModelStarts.set(modelId,history);
      this.sandflowStarts.push(now);this.activeSandflow++;this.activeSandflowModels.add(modelId);
    }
    try{return await work();}
    finally{if(sandflow){this.activeSandflow--;this.activeSandflowModels.delete(modelId);}}
  }
  private reserveWindow(key:string,rpm:number,rpd:number,label:string,now:number):void{
    this.prune(now);
    const history=(this.timestamps.get(key)??[]).filter(t=>now-t<86_400_000);
    if(history.filter(t=>now-t<60_000).length>=rpm)throw new FreeQuotaExceededError("Per-minute free request cap reached for "+label+".");
    if(history.length>=rpd)throw new FreeQuotaExceededError("Rolling 24-hour free request cap reached for "+label+".");
    history.push(now);this.timestamps.set(key,history);
  }
  private prune(now:number):void{
    for(const [key,history] of this.timestamps)this.timestamps.set(key,history.filter(t=>now-t<86_400_000));
    while(this.sandflowStarts.length&&now-this.sandflowStarts[0]!>=60_000)this.sandflowStarts.shift();
    for(const [key,history] of this.sandflowModelStarts)this.sandflowModelStarts.set(key,history.filter(t=>now-t<60_000));
  }
}