import type {AgentAssignment,AgentProfile,AgentRole,ModelRecord,RankedModel,ThinkingEffort} from "../types";
import {ModelRegistry} from "../registry/model-registry";
import {DEFAULT_AGENT_PROFILES} from "./agent-profiles";
import {isFreeOnlyEligible} from "../security/free-only";
export interface RouteOptions{assignment?:AgentAssignment;minimumContextWindow?:number;requiredCapabilities?:Partial<ModelRecord["capabilities"]>;reasoningEffort?:ThinkingEffort;}
export class IntelligentRouter{
  constructor(private readonly registry:ModelRegistry,private readonly profiles:Record<AgentRole,AgentProfile>=DEFAULT_AGENT_PROFILES){}
  rank(role:AgentRole,options:RouteOptions={}):RankedModel[]{
    const profile=this.profiles[role],required={...profile.requiredCapabilities,...options.requiredCapabilities};
    const minimum=options.minimumContextWindow??profile.minimumContextWindow,assignment=options.assignment;
    const ranked:RankedModel[]=[];
    for(const model of this.registry.getModels()){
      const provider=this.registry.getProviderConfig(model.providerId);
      if(!provider||!isFreeOnlyEligible(model,provider))continue;
      if(model.contextWindow>0&&model.contextWindow<minimum)continue;
      if(model.contextWindow===0&&!model.local)continue;
      if(Object.entries(required).some(([key,value])=>value===true&&model.capabilities[key as keyof typeof model.capabilities]!==true))continue;
      const requested=options.reasoningEffort??assignment?.reasoningEffort;
      // Master (max) may use a model's highest supported effort when it has no explicit max tier.
      // Other tiers remain strict; unknown effort metadata remains eligible without a provider effort parameter.
      if(requested&&requested!=="none"&&model.reasoningEfforts!==undefined&&!model.reasoningEfforts.includes(requested)&&!(requested==="max"&&model.reasoningEfforts.length>0))continue;
      let score=100,reasons=["Passed live free-only eligibility"];
      const preference=profile.preferredProviderKinds.indexOf(model.providerKind);
      if(preference>=0){score+=Math.max(0,20-preference*3);reasons.push("Preferred provider for "+role);}
      score+=Math.min(20,Math.floor(model.contextWindow/32_000));
      if(model.capabilities.tools)score+=8;
      if(model.capabilities.vision)score+=8;
      if(model.capabilities.structuredOutput)score+=4;
      score+=provider.priority??0;
      if(assignment?.primaryModelId===model.id){score+=10_000;reasons.unshift("Configured primary model");}
      const fallbackIndex=assignment?.fallbackModelIds.indexOf(model.id)??-1;
      if(fallbackIndex>=0){score+=500-fallbackIndex;reasons.unshift("Configured fallback order");}
      if(assignment?.preferredProviderIds?.includes(model.providerId)){score+=100;reasons.push("Preferred provider in agent configuration");}
      ranked.push({model,score,reasons});
    }
    return ranked.sort((a,b)=>b.score-a.score);
  }
  select(role:AgentRole,options:RouteOptions={}):RankedModel{
    const candidates=this.rank(role,options);
    if(!candidates.length)throw new Error("No eligible free model available for agent role: "+role);
    return candidates[0]!;
  }
}