import {afterEach,describe,expect,it,vi} from "vitest";
import type {ProviderConfig,SecretStore} from "../types";
import {NvidiaCosmosNanoClient} from "./nvidia-cosmos-nano-client";
describe("NvidiaCosmosNanoClient",()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it("calls only the documented Nano free endpoint and decodes MP4 output",async()=>{
    const provider:ProviderConfig={id:"nvidia",kind:"nvidia",enabled:true,freeTierConfirmed:true,apiKeyRef:"mastergravity.nvidia.api-key",limits:{requestsPerMinute:5,requestsPerDay:50}};
    const secrets:SecretStore={getSecret:async()=> "test-key"};
    const quota={reserve:vi.fn().mockResolvedValue(undefined)};
    const fetchMock=vi.fn().mockResolvedValue(new Response(JSON.stringify({b64_video:"AQIDBA=="}),{status:200,headers:{"Content-Type":"application/json"}}));
    vi.stubGlobal("fetch",fetchMock);
    const client=new NvidiaCosmosNanoClient(secrets,provider,quota as never);
    const result=await client.generateVideo("A tiny robot exploring a garden");
    expect(fetchMock.mock.calls[0]?.[0]).toBe("https://ai.api.nvidia.com/v1/cosmos/nvidia/cosmos3-nano");
    const request=JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body));
    expect(request.model_mode).toBe("text2video");
    expect(request.resolution).toBe("480_16_9");
    expect(result.modelId).toBe("nvidia/cosmos3-nano");
    expect([...new Uint8Array(result.data)]).toEqual([1,2,3,4]);
    expect(quota.reserve).toHaveBeenCalledOnce();
  });
  it("refuses to call NVIDIA while the provider is disabled",async()=>{
    const provider:ProviderConfig={id:"nvidia",kind:"nvidia",enabled:false,limits:{requestsPerMinute:5,requestsPerDay:50}};
    const client=new NvidiaCosmosNanoClient({getSecret:async()=>"test-key"},provider,{reserve:vi.fn()} as never);
    await expect(client.generateVideo("test")).rejects.toThrow("Enable NVIDIA in MASTERGRAVITY Settings");
  });
});