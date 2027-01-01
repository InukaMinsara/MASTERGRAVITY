import {describe,expect,it} from "vitest";
import type {ModelRecord,ProviderConfig} from "../src/types";
import {FreeQuotaExceededError,InMemoryQuotaGuard} from "../src/security/quota-guard";
const model:ModelRecord={id:"test:free",name:"Test",providerId:"openrouter",providerKind:"openrouter",contextWindow:32000,capabilities:{tools:false,vision:false,structuredOutput:false,streaming:true},pricing:{inputUsdPerMillion:0,outputUsdPerMillion:0},freeStatus:"verified-free",freeReason:"test",local:false,lastSeenAt:0};
const openrouter:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true,baseUrl:"https://openrouter.ai/api/v1",priority:1};
describe("local free quota guard",()=>{
 it("allows requests below the OpenRouter safety cap",async()=>{
  const guard=new InMemoryQuotaGuard();
  for(let i=0;i<20;i++)await guard.reserve(model,openrouter,1000+i);
  await expect(guard.reserve(model,openrouter,2000)).rejects.toBeInstanceOf(FreeQuotaExceededError);
 });
 it("does not rate-limit a local model",async()=>{
  const guard=new InMemoryQuotaGuard();
  const local={...model,providerId:"ollama-local",providerKind:"ollama" as const,local:true};
  const config:ProviderConfig={id:"ollama-local",kind:"ollama",enabled:true,baseUrl:"http://127.0.0.1:11434"};
  for(let i=0;i<50;i++)await guard.reserve(local,config,1000+i);
 });
 it("limits Sandflow account and per-model starts",async()=>{
  const guard=new InMemoryQuotaGuard();
  let release:()=>void=()=>undefined;
  const blocker=new Promise<void>(resolve=>{release=resolve;});
  const first=guard.runPollinations("sandflow/sand3d-instant-v1",async()=>{await blocker;return true;},1000);
  await expect(guard.runPollinations("sandflow/sand3d-instant-v1",async()=>true,1001)).rejects.toBeInstanceOf(FreeQuotaExceededError);
  release();
  await expect(first).resolves.toBe(true);
 });
});
