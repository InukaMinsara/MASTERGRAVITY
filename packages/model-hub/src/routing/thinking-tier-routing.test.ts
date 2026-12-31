import {describe,expect,it} from "vitest";
import type {ModelRecord,ProviderAdapter,ProviderConfig} from "../types";
import {ModelRegistry} from "../registry/model-registry";
import {getAvailableThinkingCandidates} from "./thinking-tier-routing";
const glm:ModelRecord={id:"z-ai/glm-5.3:free",name:"GLM-5.3 Free",providerId:"openrouter",providerKind:"openrouter",contextWindow:1_000_000,capabilities:{tools:true,vision:false,structuredOutput:true,streaming:true},freeStatus:"verified-free",freeReason:"free",local:false,lastSeenAt:0,reasoningEfforts:["low","high","max"]};
describe("thinking tier order",()=>{
  it("keeps GLM-5.3 as the primary free candidate for low/high/max tiers",async()=>{
    const config:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true};
    const adapter:ProviderAdapter={config,discoverModels:async()=>[glm],chat:async()=>({content:"",toolCalls:[],modelId:glm.id,providerId:"openrouter"})};
    const registry=new ModelRegistry([adapter]);await registry.refresh();
    expect(getAvailableThinkingCandidates("low",registry)[0]?.modelId).toBe(glm.id);
    expect(getAvailableThinkingCandidates("high",registry)[0]?.modelId).toBe(glm.id);
    expect(getAvailableThinkingCandidates("max",registry)[0]?.effort).toBe("max");
  });
});