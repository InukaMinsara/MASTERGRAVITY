import {afterEach,describe,expect,it,vi} from "vitest";
import type {SecretStore} from "../types";
import {PollinationsCatalog} from "./pollinations-catalog";
import {PollinationsMediaClient} from "./pollinations-media-client";

const secrets:SecretStore={getSecret:async()=> "test-pollinations-key"};
afterEach(()=>{vi.unstubAllGlobals();});

describe("PollinationsMediaClient audio",()=>{
  it("sends only the music parameters supported by an ElevenLabs Music model",async()=>{
    const requests:Array<{url:string;init?:RequestInit}>=[];
    const fakeFetch=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
      const url=String(input);
      requests.push({url,init});
      if(url.includes("/models?category=audio")){
        return new Response(JSON.stringify({data:[{id:"elevenlabs/music-v2",paid_only:false}]}),{status:200,headers:{"content-type":"application/json"}});
      }
      return new Response(new Uint8Array([1,2,3]),{status:200,headers:{"content-type":"audio/mpeg"}});
    });
    vi.stubGlobal("fetch",fakeFetch);
    const catalog=new PollinationsCatalog(secrets);
    const client=new PollinationsMediaClient(secrets,catalog);
    const result=await client.generateAudio("Warm cinematic orchestral theme","elevenlabs/music-v2",undefined,{
      music:true,duration:45,instrumental:true
    });
    expect(result.contentType).toBe("audio/mpeg");
    expect(result.data.byteLength).toBe(3);
    const body=JSON.parse(String(requests[1]?.init?.body));
    expect(body).toMatchObject({model:"elevenlabs/music-v2",input:"Warm cinematic orchestral theme",duration:45,instrumental:true});
    expect(body).not.toHaveProperty("seconds");
    expect(body).not.toHaveProperty("response_format");
  });

  it("uses seconds for Stable Audio and does not send the ElevenLabs duration field",async()=>{
    const requests:Array<{url:string;init?:RequestInit}>=[];
    const fakeFetch=vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
      const url=String(input);requests.push({url,init});
      if(url.includes("/models?category=audio"))return new Response(JSON.stringify({data:[{id:"stability-ai/stable-audio-3",paid_only:false}]}),{status:200,headers:{"content-type":"application/json"}});
      return new Response(new Uint8Array([4,5]),{status:200,headers:{"content-type":"audio/mpeg"}});
    });
    vi.stubGlobal("fetch",fakeFetch);
    const client=new PollinationsMediaClient(secrets,new PollinationsCatalog(secrets));
    await client.generateAudio("Ambient electronic track","stability-ai/stable-audio-3",undefined,{music:true,seconds:75});
    const body=JSON.parse(String(requests[1]?.init?.body));
    expect(body).toMatchObject({model:"stability-ai/stable-audio-3",seconds:75});
    expect(body).not.toHaveProperty("duration");
  });

  it("blocks an audio model missing from the live free catalogue before generation",async()=>{
    const fakeFetch=vi.fn(async()=>new Response(JSON.stringify({data:[]}),{status:200,headers:{"content-type":"application/json"}}));
    vi.stubGlobal("fetch",fakeFetch);
    const client=new PollinationsMediaClient(secrets,new PollinationsCatalog(secrets));
    await expect(client.generateAudio("A song","paid-only/music",undefined,{music:true})).rejects.toThrow(/live Pollinations free=true catalogue/i);
    expect(fakeFetch).toHaveBeenCalledTimes(1);
  });
});
