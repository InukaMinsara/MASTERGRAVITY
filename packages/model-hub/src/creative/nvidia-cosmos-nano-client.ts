import type {ProviderConfig,SecretStore} from "../types";
import {InMemoryQuotaGuard} from "../security/quota-guard";

export interface CosmosNanoVideoOptions{
  resolution?:"256_16_9"|"256_1_1"|"256_9_16"|"256_4_3"|"256_3_4"|"480_16_9"|"480_1_1"|"480_9_16"|"480_4_3"|"480_3_4"|"720_16_9"|"720_1_1"|"720_9_16"|"720_4_3"|"720_3_4";
  numFrames?:number;
  numInferenceSteps?:number;
  fps?:number;
  negativePrompt?:string;
  guidanceScale?:number;
}
export interface GeneratedMedia{
  data:ArrayBuffer;
  contentType:"video/mp4"|"image/jpeg";
  provider:"nvidia";
  modelId:"nvidia/cosmos3-nano";
  modelLabel:"Cosmos3 Nano 16B";
}
interface CosmosResponse{b64_video?:string|null;b64_image?:string|null;error?:{message?:string;type?:string;code?:number};}
function decodeBase64(value:string):ArrayBuffer{
  const binary=atob(value);
  const bytes=new Uint8Array(binary.length);
  for(let i=0;i<binary.length;i++)bytes[i]=binary.charCodeAt(i);
  return bytes.buffer;
}
/**
 * NVIDIA's documented hosted free endpoint for Cosmos3-Nano (16B).
 * This is NOT Cosmos3-Super (64B). It is a separate 16B model and the hosted API
 * is governed by NVIDIA's API Trial Terms. No paid endpoint or automatic paid fallback exists.
 */
export class NvidiaCosmosNanoClient{
  private readonly model={
    id:"nvidia/cosmos3-nano",name:"Cosmos3 Nano 16B",providerId:"nvidia",
    providerKind:"nvidia" as const,contextWindow:0,
    capabilities:{tools:false,vision:true,structuredOutput:false,streaming:false},
    pricing:{inputUsdPerMillion:0,outputUsdPerMillion:0},
    freeStatus:"verified-free" as const,
    freeReason:"Official NVIDIA Build endpoint is listed as a Free API Endpoint; API Trial Terms apply.",
    local:false,lastSeenAt:Date.now()
  };
  private readonly endpoint="https://ai.api.nvidia.com/v1/cosmos/nvidia/cosmos3-nano";
  constructor(
    private readonly secrets:SecretStore,
    private readonly provider:ProviderConfig,
    private readonly quota:InMemoryQuotaGuard
  ){}
  private async request(body:Record<string,unknown>):Promise<CosmosResponse>{
    if(this.provider.kind!=="nvidia"||!this.provider.enabled)throw new Error("Enable the NVIDIA provider in MASTERGRAVITY Settings first.");
    const key=await this.secrets.getSecret("mastergravity.nvidia.api-key");
    if(!key)throw new Error("Add your NVIDIA API key in MASTERGRAVITY Settings.");
    await this.quota.reserve(this.model,this.provider);
    const response=await fetch(this.endpoint,{
      method:"POST",
      headers:{Authorization:"Bearer "+key,"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify(body),
      signal:AbortSignal.timeout(600_000)
    });
    const payload=await response.json().catch(()=>({})) as CosmosResponse;
    if(!response.ok)throw new Error("NVIDIA Cosmos3-Nano request failed (HTTP "+response.status+"): "+(payload.error?.message??"No media returned."));
    return payload;
  }
  async generateVideo(prompt:string,options:CosmosNanoVideoOptions={}):Promise<GeneratedMedia>{
    if(!prompt.trim())throw new Error("A non-empty text-to-video prompt is required.");
    if(prompt.length>20_000)throw new Error("NVIDIA Cosmos prompt exceeds the 20,000 character limit.");
    const resolution=options.resolution??"480_16_9";
    const tier=Number(resolution.slice(0,3));
    const maximum=tier===256?397:tier===480?297:197;
    const numFrames=options.numFrames??25;
    if(!Number.isInteger(numFrames)||numFrames<25||numFrames>maximum)throw new Error("Invalid Cosmos3-Nano frame count for the selected resolution.");
    const steps=options.numInferenceSteps??35;
    if(!Number.isInteger(steps)||steps<1||steps>100)throw new Error("Cosmos3-Nano inference steps must be between 1 and 100.");
    const fps=options.fps??24;
    if(!Number.isFinite(fps)||fps<1||fps>60)throw new Error("Cosmos3-Nano FPS must be between 1 and 60.");
    const payload=await this.request({
      model_mode:"text2video",prompt,resolution,num_frames:numFrames,
      num_inference_steps:steps,fps,
      ...(options.negativePrompt?{negative_prompt:options.negativePrompt}:{}),
      ...(options.guidanceScale===undefined?{}:{guidance_scale:options.guidanceScale})
    });
    if(!payload.b64_video)throw new Error(payload.error?.message??"NVIDIA Cosmos3-Nano returned no video.");
    return {data:decodeBase64(payload.b64_video),contentType:"video/mp4",provider:"nvidia",modelId:"nvidia/cosmos3-nano",modelLabel:"Cosmos3 Nano 16B"};
  }
  async generateImage(prompt:string,negativePrompt?:string):Promise<GeneratedMedia>{
    if(!prompt.trim())throw new Error("A non-empty text-to-image prompt is required.");
    const payload=await this.request({model_mode:"text2image",prompt,resolution:"720_1_1",...(negativePrompt?{negative_prompt:negativePrompt}:{})});
    if(!payload.b64_image)throw new Error(payload.error?.message??"NVIDIA Cosmos3-Nano returned no image.");
    return {data:decodeBase64(payload.b64_image),contentType:"image/jpeg",provider:"nvidia",modelId:"nvidia/cosmos3-nano",modelLabel:"Cosmos3 Nano 16B"};
  }
  async generateImageToVideo(imageReference:string,options:CosmosNanoVideoOptions={}):Promise<GeneratedMedia>{
    if(!imageReference.trim())throw new Error("An image reference URL or data URI is required.");
    const payload=await this.request({
      model_mode:"image2video",input_reference:imageReference,resolution:options.resolution??"480_16_9",
      num_frames:options.numFrames??25,num_inference_steps:options.numInferenceSteps??35,fps:options.fps??24,
      ...(options.negativePrompt?{negative_prompt:options.negativePrompt}:{}),
      ...(options.guidanceScale===undefined?{}:{guidance_scale:options.guidanceScale})
    });
    if(!payload.b64_video)throw new Error(payload.error?.message??"NVIDIA Cosmos3-Nano returned no video.");
    return {data:decodeBase64(payload.b64_video),contentType:"video/mp4",provider:"nvidia",modelId:"nvidia/cosmos3-nano",modelLabel:"Cosmos3 Nano 16B"};
  }
}