import type {AgentRole,ChatRequest,ChatResponse,AgentAssignment,ProviderAdapter} from "../types";
import type {AgentAssignmentManager} from "../agents/assignments";
import {ModelRegistry} from "../registry/model-registry";
import {IntelligentRouter} from "../routing/intelligent-router";
import {assertFreeOnlyEligible} from "../security/free-only";
import {InMemoryQuotaGuard,FreeQuotaExceededError,type QuotaGuard} from "../security/quota-guard";
import {ProviderHttpError} from "../providers/provider-base";
export interface ExecuteOptions{assignment?:AgentAssignment;minimumContextWindow?:number;}
export class FallbackExecutor{
  constructor(
    private readonly registry:ModelRegistry,
    private readonly router:IntelligentRouter,
    private readonly quota:QuotaGuard=new InMemoryQuotaGuard(),
    private readonly assignments?:AgentAssignmentManager
  ){}
  async execute(role:AgentRole,request:Omit<ChatRequest,"modelId">,options:ExecuteOptions={}):Promise<ChatResponse>{
    const assignment=options.assignment??this.assignments?.get(role);
    const effort=request.reasoningEffort??assignment?.reasoningEffort;
    const candidates=this.router.rank(role,{...options,assignment,reasoningEffort:effort});
    if(!candidates.length)throw new Error("No eligible free model for "+role);
    const failures:string[]=[];
    for(const candidate of candidates){
      const model=candidate.model,provider=this.registry.getProviderConfig(model.providerId);
      const adapter:ProviderAdapter|undefined=this.registry.getAdapter(model.providerId);
      if(!provider||!adapter)continue;
      try{
        assertFreeOnlyEligible(model,provider);
        await this.quota.reserve(model,provider);
        // Do not send unsupported thinking-level parameters to models whose API metadata
        // does not advertise a supported effort list.
        const selectedEffort=effort==="max"?(["max","high","medium","low"] as const).find(level=>model.reasoningEfforts?.includes(level)):effort&&model.reasoningEfforts?.includes(effort)?effort:undefined;
        return await adapter.chat({...request,reasoningEffort:selectedEffort,modelId:model.id});
      }catch(error){
        failures.push(model.id+": "+(error instanceof Error?error.message:String(error)));
        if(error instanceof FreeQuotaExceededError)continue;
        if(error instanceof ProviderHttpError){if(error.retryable)continue;throw error;}
        throw error;
      }
    }
    throw new Error("All eligible free model attempts failed. "+failures.join(" | "));
  }
}