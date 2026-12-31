export type CreativeModality="text"|"image"|"video"|"audio"|"realtime"|"3d"|"embedding";
export type CreativeAvailability="available"|"not-in-free-catalog"|"trial-only"|"self-host-only"|"unsupported";
export interface CreativeModel{
  id:string;name:string;providerId:"pollinations"|"nvidia"|"openrouter"|"groq";
  modality:CreativeModality;free:boolean;freeProof:"pollinations-free-filter"|"nvidia-free-endpoint"|"owner-attested"|"none";
  availability:CreativeAvailability;inputModalities:string[];outputModalities:string[];
  contextWindow?:number;capabilities:string[];voices?:string[];priceDescription:string;notes?:string;
  discoveredAt:number;
}
export interface CreativeDiscoveryResult{models:CreativeModel[];issues:{modality:CreativeModality;message:string}[];}
export interface CreativeModelChoice{modality:CreativeModality;preferredIds:string[];selected?:CreativeModel;available:CreativeModel[];blockedReason?:string;}
export interface CreativeGenerationOptions{width?:number;height?:number;durationSeconds?:number;voice?:string;referenceImageUrl?:string;}
