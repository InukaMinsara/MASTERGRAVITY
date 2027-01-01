import {afterEach,describe,expect,it,vi} from "vitest";
import type {ProviderConfig,SecretStore} from "../types";
import {OpenAICompatibleAdapter} from "./openai-compatible";

const secrets:SecretStore={getSecret:async()=> "test-pollinations-key"};
const config:ProviderConfig={
  id:"pollinations",
  kind:"pollinations",
  enabled:true,
  baseUrl:"https://gen.pollinations.ai/v1",
  apiKeyRef:"mastergravity.pollinations.api-key"
};
afterEach(()=>vi.unstubAllGlobals());

describe("Pollinations text model discovery",()=>{
  it("uses the modality-specific free catalogue and requires paid_only=false",async()=>{
    let requestedUrl="";
    const fakeFetch=vi.fn(async(input:RequestInfo|URL)=>{
      requestedUrl=String(input);
      return new Response(JSON.stringify({data:[
        {id:"publisher/free-text-model",paid_only:false,context_length:32000,capabilities:["tool_calling"]},
        {id:"publisher/paid-text-model",paid_only:true,context_length:64000,capabilities:["tool_calling"]},
        {id:"publisher/unknown-entitlement",context_length:64000}
      ]}),{status:200,headers:{"content-type":"application/json"}});
    });
    vi.stubGlobal("fetch",fakeFetch);
    const adapter=new OpenAICompatibleAdapter(config,secrets);
    const models=await adapter.discoverModels();
    expect(requestedUrl).toBe("https://gen.pollinations.ai/models?category=text&free=true&limit=500");
    expect(models.map(model=>model.id)).toEqual(["publisher/free-text-model"]);
    expect(models[0]?.freeStatus).toBe("verified-free");
    expect(models[0]?.capabilities.tools).toBe(true);
  });

  it("does not expose unknown or paid-only models to free routing",async()=>{
    const fakeFetch=vi.fn(async()=>new Response(JSON.stringify({data:[
      {id:"publisher/unknown-model"},
      {id:"publisher/paid-model",paid_only:true}
    ]}),{status:200,headers:{"content-type":"application/json"}}));
    vi.stubGlobal("fetch",fakeFetch);
    const adapter=new OpenAICompatibleAdapter(config,secrets);
    await expect(adapter.discoverModels()).resolves.toEqual([]);
  });
});
