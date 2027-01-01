import {describe,expect,it} from "vitest";
import type {ModelRecord,ProviderConfig} from "../src/types";
import {assertFreeOnlyEligible,isFreeOnlyEligible,isLoopbackUrl} from "../src/security/free-only";

function provider(overrides:Partial<ProviderConfig>={}):ProviderConfig{
 return {id:"openrouter",kind:"openrouter",enabled:true,baseUrl:"https://openrouter.ai/api/v1",apiKeyRef:"test-key",priority:1,...overrides};
}
function model(overrides:Partial<ModelRecord>={}):ModelRecord{
 return {id:"z-ai/glm-5.3:free",name:"GLM",providerId:"openrouter",providerKind:"openrouter",contextWindow:128000,
  capabilities:{tools:true,vision:false,structuredOutput:true,streaming:true},pricing:{inputUsdPerMillion:0,outputUsdPerMillion:0},
  freeStatus:"verified-free",freeReason:"Explicit free variant",local:false,lastSeenAt:0,...overrides};
}
describe("free-only model policy",()=>{
 it("accepts an explicit zero-price OpenRouter :free variant",()=>expect(isFreeOnlyEligible(model(),provider())).toBe(true));
 it("rejects a paid OpenRouter model even when pricing metadata is missing",()=>expect(isFreeOnlyEligible(model({id:"vendor/model",freeStatus:"unknown"}),provider())).toBe(false));
 it("rejects a model assigned to another provider",()=>expect(isFreeOnlyEligible(model({providerId:"groq"}),provider())).toBe(false));
 it("rejects all cloud models when provider is disabled",()=>expect(isFreeOnlyEligible(model(),provider({enabled:false}))).toBe(false));
 it("requires a trial acknowledgement and caps for NVIDIA",()=>{
  const nvidia=provider({id:"nvidia",kind:"nvidia",baseUrl:"https://integrate.api.nvidia.com/v1",freeTierConfirmed:true,limits:{requestsPerMinute:5,requestsPerDay:50}});
  const candidate=model({id:"nvidia/nemotron-3.5-super-vl-120b-a12b",providerId:"nvidia",providerKind:"nvidia",freeReason:"known endpoint"});
  expect(isFreeOnlyEligible(candidate,nvidia)).toBe(true);
  expect(isFreeOnlyEligible(candidate,{...nvidia,freeTierConfirmed:false})).toBe(false);
  expect(isFreeOnlyEligible(candidate,{...nvidia,limits:undefined})).toBe(false);
 });
 it("allows only loopback endpoints for local services",()=>{
  expect(isLoopbackUrl("http://127.0.0.1:11434")).toBe(true);
  expect(isLoopbackUrl("http://localhost:1234")).toBe(true);
  expect(isLoopbackUrl("http://192.168.1.5:11434")).toBe(false);
  expect(isLoopbackUrl("https://example.com")).toBe(false);
 });
 it("throws an explicit policy error for an ineligible model",()=>expect(()=>assertFreeOnlyEligible(model({id:"paid/model",freeStatus:"paid"}),provider())).toThrow(/Blocked by free-only policy/));
});
