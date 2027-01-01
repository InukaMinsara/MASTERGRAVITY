import {describe,expect,it} from "vitest";
import type {ModelRecord,ProviderConfig} from "../types";
import {isFreeOnlyEligible} from "./free-only";
const model=(overrides:Partial<ModelRecord>):ModelRecord=>({
  id:"candidate",name:"candidate",providerId:"openrouter",providerKind:"openrouter",contextWindow:32_000,
  capabilities:{tools:true,vision:false,structuredOutput:false,streaming:true},freeStatus:"unknown",freeReason:"",local:false,lastSeenAt:0,...overrides
});
describe("free-only policy",()=>{
  it("accepts OpenRouter :free variants and rejects paid/unknown IDs",()=>{
    const p:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true};
    expect(isFreeOnlyEligible(model({id:"vendor/model:free",freeStatus:"verified-free"}),p)).toBe(true);
    expect(isFreeOnlyEligible(model({id:"vendor/model",freeStatus:"unknown"}),p)).toBe(false);
  });
  it("rejects provider URLs outside official hosts",()=>{
    const p:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true,baseUrl:"https://proxy.example/api/v1"};
    expect(isFreeOnlyEligible(model({id:"vendor/model:free",freeStatus:"verified-free"}),p)).toBe(false);
  });
  it("requires Groq no-billing attestation and caps",()=>{
    const m=model({id:"openai/gpt-oss-120b",providerId:"groq",providerKind:"groq",freeStatus:"attested-free"});
    expect(isFreeOnlyEligible(m,{id:"groq",kind:"groq",enabled:true})).toBe(false);
    expect(isFreeOnlyEligible(m,{id:"groq",kind:"groq",enabled:true,freeTierConfirmed:true,limits:{requestsPerMinute:10,requestsPerDay:100}})).toBe(true);
    expect(isFreeOnlyEligible(model({...m,pricing:{inputUsdPerMillion:0.33}}),{id:"groq",kind:"groq",enabled:true,freeTierConfirmed:true,limits:{requestsPerMinute:10,requestsPerDay:100}})).toBe(false);
  });
  it("accepts NVIDIA's explicitly listed free serverless model with conservative local caps",()=>{
    const m=model({id:"nvidia/nemotron-3.5-super-vl-120b-a12b",providerId:"nvidia",providerKind:"nvidia",freeStatus:"verified-free"});
    const p:ProviderConfig={id:"nvidia",kind:"nvidia",enabled:true,baseUrl:"https://integrate.api.nvidia.com/v1",freeTierConfirmed:true,limits:{requestsPerMinute:5,requestsPerDay:50}};
    expect(isFreeOnlyEligible(m,p)).toBe(true);
    expect(isFreeOnlyEligible(model({...m,pricing:{inputUsdPerMillion:0.01}}),p)).toBe(false);
  });
  it("allows only Pollinations models discovered through free=true zero-price catalogue",()=>{
    const p:ProviderConfig={id:"pollinations",kind:"pollinations",enabled:true,baseUrl:"https://gen.pollinations.ai/v1"};
    expect(isFreeOnlyEligible(model({id:"black-forest-labs/flux.1-schnell",providerId:"pollinations",providerKind:"pollinations",freeStatus:"verified-free"}),p)).toBe(true);
    expect(isFreeOnlyEligible(model({id:"paid-model",providerId:"pollinations",providerKind:"pollinations",freeStatus:"unknown"}),p)).toBe(false);
  });
  it("requires Groq and Gemini account attestation",()=>{
    const groq=model({id:"openai/gpt-oss-20b",providerId:"groq",providerKind:"groq",freeStatus:"attested-free"});
    const p:ProviderConfig={id:"groq",kind:"groq",enabled:true,freeTierConfirmed:false,limits:{requestsPerMinute:10,requestsPerDay:100}};
    expect(isFreeOnlyEligible(groq,p)).toBe(false);
  });
  it("permits local models only through loopback endpoints",()=>{
    const m=model({id:"qwen:3b",providerId:"ollama",providerKind:"ollama",freeStatus:"verified-free",local:true});
    expect(isFreeOnlyEligible(m,{id:"ollama",kind:"ollama",enabled:true,baseUrl:"http://127.0.0.1:11434"})).toBe(true);
    expect(isFreeOnlyEligible(m,{id:"ollama",kind:"ollama",enabled:true,baseUrl:"https://remote.example"})).toBe(false);
  });
});