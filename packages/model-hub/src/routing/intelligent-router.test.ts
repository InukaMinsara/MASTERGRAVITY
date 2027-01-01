import {describe,expect,it} from "vitest";
import type {ModelRecord,ProviderAdapter,ProviderConfig} from "../types";
import {ModelRegistry} from "../registry/model-registry";
import {IntelligentRouter} from "./intelligent-router";
import {FallbackExecutor} from "../fallback/fallback-executor";
const model=(id:string,tools:boolean,reasoningEfforts?:ModelRecord["reasoningEfforts"]):ModelRecord=>({
  id,name:id,providerId:"openrouter",providerKind:"openrouter",contextWindow:128_000,
  capabilities:{tools,vision:false,structuredOutput:true,streaming:true},
  freeStatus:"verified-free",freeReason:"test free model",local:false,lastSeenAt:0,
  ...(reasoningEfforts?{reasoningEfforts}:{})
});
describe("IntelligentRouter",()=>{
  it("selects a tool-capable free model for coding",async()=>{
    const config:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true};
    const adapter:ProviderAdapter={
      config,
      discoverModels:async()=>[model("vendor/no-tools:free",false,["low"]),model("vendor/coder:free",true,["low","high"]),model("vendor/paid",true,["high"])],
      chat:async()=>({content:"",toolCalls:[],modelId:"",providerId:""})
    };
    const registry=new ModelRegistry([adapter]);await registry.refresh();
    expect(new IntelligentRouter(registry).select("coder").model.id).toBe("vendor/coder:free");
  });
  it("does not route a request to a model that lacks the selected thinking effort",async()=>{
    const config:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true};
    const adapter:ProviderAdapter={
      config,
      discoverModels:async()=>[model("vendor/no-effort:free",true,[]),model("vendor/high-effort:free",true,["high"])],
      chat:async()=>({content:"",toolCalls:[],modelId:"",providerId:""})
    };
    const registry=new ModelRegistry([adapter]);await registry.refresh();
    expect(new IntelligentRouter(registry).rank("coder",{reasoningEffort:"high"}).map(x=>x.model.id)).toEqual(["vendor/high-effort:free"]);
  });

  it("maps Master to the highest reasoning effort supported by a free model",async()=>{
    const config:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true};
    let usedEffort:string|undefined;
    const supported=model("vendor/high-only:free",true,["low","medium","high"]);
    const adapter:ProviderAdapter={
      config,
      discoverModels:async()=>[supported],
      chat:async(request)=>{usedEffort=request.reasoningEffort;return {content:"ok",toolCalls:[],modelId:supported.id,providerId:"openrouter"};}
    };
    const registry=new ModelRegistry([adapter]);await registry.refresh();
    const executor=new FallbackExecutor(registry,new IntelligentRouter(registry));
    await executor.execute("coder",{messages:[{role:"user",content:"test"}],reasoningEffort:"max"});
    expect(usedEffort).toBe("high");
  });
});