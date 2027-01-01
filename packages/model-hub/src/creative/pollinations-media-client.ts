import type {SecretStore} from "../types";
import type {CreativeModality} from "./types";
import {PollinationsCatalog} from "./pollinations-catalog";
import {InMemoryQuotaGuard,type QuotaGuard} from "../security/quota-guard";
const BASE="https://gen.pollinations.ai";
export interface AudioGenerationOptions {
  music?: boolean;
  duration?: number;
  seconds?: number;
  steps?: number;
  instrumental?: boolean;
  negativePrompt?: string;
  seed?: number;
}
type Job={id?:string;job_id?:string;status?:string;url?:string;result_url?:string;output_url?:string;result?:{url?:string};error?:string|{message?:string}};
export class PollinationsMediaClient{
  constructor(private readonly secrets:SecretStore,private readonly catalog:PollinationsCatalog,private readonly quota:QuotaGuard=new InMemoryQuotaGuard()){}
  private async auth():Promise<Record<string,string>>{
    const key=await this.secrets.getSecret("mastergravity.pollinations.api-key");
    if(!key)throw new Error("Add a Pollinations API key in Settings first.");
    return {Authorization:"Bearer "+key};
  }
  private async assertFree(category:CreativeModality,id:string):Promise<void>{
    const list=await this.catalog.discover(category);
    if(!list.some(item=>item.id===id&&item.free&&item.availability==="available"))throw new Error("Model "+id+" is not in the live Pollinations free=true catalogue.");
  }
  private async binary(url:string,method="GET",body?:BodyInit,headers:Record<string,string>={}):Promise<{data:ArrayBuffer;contentType:string}>{
    const response=await fetch(url,{method,headers:{...(await this.auth()),...headers,...(body?{"Content-Type":"application/json"}:{})},body,signal:AbortSignal.timeout(180_000)});
    if(!response.ok)throw new Error("Pollinations HTTP "+response.status+": "+(await response.text().catch(()=>"")).slice(0,400));
    return {data:await response.arrayBuffer(),contentType:response.headers.get("content-type")??"application/octet-stream"};
  }
  async generateImage(prompt:string,modelId="black-forest-labs/flux.1-schnell",width=1024,height=1024){
    await this.assertFree("image",modelId);
    return this.quota.runPollinations(modelId,()=>this.binary(BASE+"/image/"+encodeURIComponent(prompt)+"?model="+encodeURIComponent(modelId)+"&width="+width+"&height="+height));
  }
  private async videoJob(prompt:string,modelId:string,duration?:number){
    const url=BASE+"/video/"+encodeURIComponent(prompt)+"?model="+encodeURIComponent(modelId)+(duration?"&duration="+duration:"");
    const response=await fetch(url,{headers:{...(await this.auth()),Prefer:"respond-async"},signal:AbortSignal.timeout(180_000)});
    const contentType=response.headers.get("content-type")??"";
    if(!response.ok)throw new Error("Pollinations video HTTP "+response.status+": "+(await response.text().catch(()=>"")).slice(0,400));
    if(contentType.startsWith("video/")||contentType==="application/octet-stream")return {data:await response.arrayBuffer(),contentType};
    const first=await response.json() as Job,id=first.id??first.job_id;
    if(!id){
      const resultUrl=first.result_url??first.output_url??first.result?.url??first.url;
      if(resultUrl)return this.downloadResult(resultUrl);
      throw new Error("Pollinations returned no video job ID or result URL.");
    }
    const deadline=Date.now()+10*60_000;
    while(Date.now()<deadline){
      await new Promise(resolve=>setTimeout(resolve,3000));
      const check=await fetch(BASE+"/v1/jobs/"+encodeURIComponent(id),{headers:await this.auth(),signal:AbortSignal.timeout(30_000)});
      if(!check.ok)throw new Error("Pollinations job status HTTP "+check.status);
      const job=await check.json() as Job,state=(job.status??"").toLowerCase();
      if(["failed","cancelled","canceled","error"].includes(state))throw new Error(typeof job.error==="string"?job.error:job.error?.message??"Video job failed.");
      const resultUrl=job.result_url??job.output_url??job.result?.url??(["completed","complete","succeeded","success","finished"].includes(state)?job.url:undefined);
      if(resultUrl)return this.downloadResult(resultUrl);
    }
    throw new Error("Video generation timed out. Check provider history before retrying.");
  }
  private async downloadResult(value:string){
    const url=new URL(value,BASE);
    if(url.protocol!=="https:")throw new Error("Unsafe non-HTTPS video result URL.");
    // Job output URLs can be signed: never forward the API bearer token.
    const response=await fetch(url,{signal:AbortSignal.timeout(180_000)});
    if(!response.ok)throw new Error("Video result download HTTP "+response.status);
    return {data:await response.arrayBuffer(),contentType:response.headers.get("content-type")??"video/mp4"};
  }
  async generateVideo(prompt:string,modelId:string,duration?:number){
    await this.assertFree("video",modelId);
    return this.quota.runPollinations(modelId,()=>this.videoJob(prompt,modelId,duration));
  }
  async generateAudio(text:string,modelId:string,voice?:string,options:AudioGenerationOptions={}){
    await this.assertFree("audio",modelId);
    if(!text.trim())throw new Error("Audio prompt or text cannot be empty.");
    const duration=options.duration===undefined?undefined:Math.max(3,Math.min(300,Math.round(options.duration)));
    const seconds=options.seconds===undefined?undefined:Math.max(1,Math.min(380,Math.round(options.seconds)));
    const steps=options.steps===undefined?undefined:Math.max(1,Math.min(100,Math.round(options.steps)));
    const body={
      model:modelId,
      input:text,
      ...(voice&&!options.music?{voice}:{}),
      ...(!options.music?{response_format:"mp3"}:{}),
      ...(duration===undefined?{}:{duration}),
      ...(seconds===undefined?{}:{seconds}),
      ...(steps===undefined?{}:{steps}),
      ...(options.instrumental===undefined?{}:{instrumental:options.instrumental}),
      ...(options.negativePrompt?{negative_prompt:options.negativePrompt}:{}),
      ...(options.seed===undefined?{}:{seed:options.seed})
    };
    return this.quota.runPollinations(modelId,()=>this.binary(BASE+"/v1/audio/speech","POST",JSON.stringify(body)));
  }
  async transcribeAudio(audio:Blob,filename:string,modelId:string){
    await this.assertFree("audio",modelId);
    return this.quota.runPollinations(modelId,async()=>{
      const form=new FormData();form.append("file",audio,filename);form.append("model",modelId);
      const response=await fetch(BASE+"/v1/audio/transcriptions",{method:"POST",headers:await this.auth(),body:form,signal:AbortSignal.timeout(120_000)});
      if(!response.ok)throw new Error("Transcription HTTP "+response.status+": "+(await response.text().catch(()=>"")).slice(0,400));
      return response.json();
    });
  }
  async generate3dFromImage(imageUrl:string,modelId="sandflow/sand3d-instant-v1"){
    if(!/^https:\/\//i.test(imageUrl))throw new Error("Sandflow requires a public HTTPS image URL.");
    await this.assertFree("3d",modelId);
    const url=BASE+"/3d/no_prompt_for_trellis_needed?model="+encodeURIComponent(modelId)+"&image="+encodeURIComponent(imageUrl);
    return this.quota.runPollinations(modelId,()=>this.binary(url));
  }
  async embed(input:string|string[],modelId="google/gemini-embedding-2",taskType?:string){
    await this.assertFree("embedding",modelId);
    return this.quota.runPollinations(modelId,async()=>{
      const response=await fetch(BASE+"/v1/embeddings",{method:"POST",headers:{...(await this.auth()),"Content-Type":"application/json"},body:JSON.stringify({model:modelId,input,...(taskType?{task_type:taskType}:{})}),signal:AbortSignal.timeout(60_000)});
      if(!response.ok)throw new Error("Embedding HTTP "+response.status+": "+(await response.text().catch(()=>"")).slice(0,400));
      return response.json();
    });
  }
  async buildRealtimeSession(modelId="google/gemini-3.8-live"){
    await this.assertFree("realtime",modelId);
    return this.quota.runPollinations(modelId,async()=>{
      return {url:"wss://gen.pollinations.ai/realtime?model="+encodeURIComponent(modelId),headers:await this.auth(),modelId};
    });
  }
}
