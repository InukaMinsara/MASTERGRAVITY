import type {SecretStore} from "../types";
import type {CreativeModality} from "./types";
import {PollinationsCatalog} from "./pollinations-catalog";
import {InMemoryQuotaGuard} from "../security/quota-guard";
const BASE="https://gen.pollinations.ai";
/** Main-process-only client. Never pass API keys or realtime Authorization headers to the renderer. */
export class PollinationsMediaClient{
  constructor(private readonly secrets:SecretStore,private readonly catalog:PollinationsCatalog,private readonly quota:InMemoryQuotaGuard=new InMemoryQuotaGuard()){}
  private async authHeaders():Promise<Record<string,string>>{
    const key=await this.secrets.getSecret("mastergravity.pollinations.api-key");
    if(!key)throw new Error("Add a Pollinations API key in MASTERGRAVITY Settings first.");
    return {Authorization:"Bearer "+key};
  }
  private async assertFree(modality:CreativeModality,modelId:string):Promise<void>{
    const models=await this.catalog.discover(modality);
    if(!models.some(m=>m.id===modelId&&m.free&&m.availability==="available"))throw new Error("Model "+modelId+" is not in Pollinations' live free=true catalogue for "+modality+". Generation blocked by free-only mode.");
  }
  private async binary(url:string,method="GET",body?:BodyInit):Promise<{data:ArrayBuffer;contentType:string}>{
    const response=await fetch(url,{method,headers:{...(await this.authHeaders()),...(body?{"Content-Type":"application/json"}:{})},body,signal:AbortSignal.timeout(180_000)});
    if(!response.ok)throw new Error("Pollinations generation failed (HTTP "+response.status+"): "+(await response.text().catch(()=> " ")).slice(0,500));
    return {data:await response.arrayBuffer(),contentType:response.headers.get("content-type")??"application/octet-stream"};
  }
  async generateImage(prompt:string,modelId="black-forest-labs/flux.1-schnell",width=1024,height=1024):Promise<{data:ArrayBuffer;contentType:string}>{
    await this.assertFree("image",modelId);
    return this.quota.runPollinations(modelId,()=>this.binary(BASE+"/image/"+encodeURIComponent(prompt)+"?model="+encodeURIComponent(modelId)+"&width="+width+"&height="+height));
  }
  async generateVideo(prompt:string,modelId:string,durationSeconds?:number):Promise<{data:ArrayBuffer;contentType:string}>{
    await this.assertFree("video",modelId);
    return this.quota.runPollinations(modelId,()=>this.binary(BASE+"/video/"+encodeURIComponent(prompt)+"?model="+encodeURIComponent(modelId)+(durationSeconds?"&duration="+durationSeconds:"")));
  }
  async generateAudio(input:string,modelId:string,voice?:string):Promise<{data:ArrayBuffer;contentType:string}>{
    await this.assertFree("audio",modelId);
    return this.quota.runPollinations(modelId,()=>this.binary(BASE+"/v1/audio/speech","POST",JSON.stringify({model:modelId,input,...(voice?{voice}:{}),response_format:"mp3"})));
  }
  async transcribeAudio(audio:Blob,filename:string,modelId:string):Promise<unknown>{
    await this.assertFree("audio",modelId);
    return this.quota.runPollinations(modelId,async()=>{
      const form=new FormData();form.append("file",audio,filename);form.append("model",modelId);
      const response=await fetch(BASE+"/v1/audio/transcriptions",{method:"POST",headers:await this.authHeaders(),body:form,signal:AbortSignal.timeout(120_000)});
      if(!response.ok)throw new Error("Pollinations transcription failed (HTTP "+response.status+"): "+(await response.text().catch(()=> " ")).slice(0,400));
      return await response.json();
    });
  }
  async generate3dFromImage(referenceImageUrl:string,modelId="sandflow/sand3d-instant-v1"):Promise<{data:ArrayBuffer;contentType:string}>{
    if(!/^https:\/\//i.test(referenceImageUrl))throw new Error("Free Sandflow models require a public HTTPS reference image URL.");
    await this.assertFree("3d",modelId);
    const url=BASE+"/3d/no_prompt_for_trellis_needed?model="+encodeURIComponent(modelId)+"&image="+encodeURIComponent(referenceImageUrl);
    return this.quota.runPollinations(modelId,()=>this.binary(url));
  }
  async embed(input:string|string[],modelId="google/gemini-embedding-2",taskType?:string):Promise<unknown>{
    await this.assertFree("embedding",modelId);
    return this.quota.runPollinations(modelId,async()=>{
      const response=await fetch(BASE+"/v1/embeddings",{method:"POST",headers:{...(await this.authHeaders()),"Content-Type":"application/json"},body:JSON.stringify({model:modelId,input,...(taskType?{task_type:taskType}:{})}),signal:AbortSignal.timeout(60_000)});
      if(!response.ok)throw new Error("Pollinations embeddings failed (HTTP "+response.status+"): "+(await response.text().catch(()=> " ")).slice(0,400));
      return await response.json();
    });
  }
  async buildRealtimeSession(modelId="google/gemini-3.8-live"):Promise<{url:string;headers:Record<string,string>;modelId:string}>{
    await this.assertFree("realtime",modelId);
    return {url:"wss://gen.pollinations.ai/realtime?model="+encodeURIComponent(modelId),headers:await this.authHeaders(),modelId};
  }
}