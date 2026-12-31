import type {CreativeModality} from "./types";
/** Ordered preferences, not entitlements: live free=true discovery is the sole allow-list. */
export const CREATIVE_MODEL_PREFERENCES:Record<Exclude<CreativeModality,"text">,string[]>={
  image:["black-forest-labs/flux.1-schnell","tongyi-mai/z-image-turbo","prunaai/p-image","stability-ai/stable-diffusion-3.5-large"],
  video:["google/veo-3.1-fast","bytedance/seedance-2.5-flash","alibaba/wan-2.7","lightricks/ltx-2.5-fast"],
  audio:["hexgrad/kokoro-82m","qwen/qwen-audio-3.1-tts-flash","google/gemini-3.8-flash-tts","elevenlabs/eleven-flash-v2.5"],
  realtime:["google/gemini-3.8-live","openai/gpt-realtime-2.1-mini","elevenlabs/scribe-v3-live","google/gemini-3.5-transcribe-live"],
  "3d":["sandflow/sand3d-instant-v1","sandflow/dust-v1-9b"],
  embedding:["google/gemini-embedding-2","qwen/qwen3-embedding-8b","openai/text-embedding-3-small","cohere/embed-v4.0"]
};
export const AUDIO_TASK_PREFERENCES={
  textToSpeech:["hexgrad/kokoro-82m","qwen/qwen-audio-3.1-tts-flash","google/gemini-3.8-flash-tts","elevenlabs/eleven-flash-v2.5"],
  transcription:["openai/whisper-large-v3-turbo","microsoft/mai-transcribe-2.5","google/gemini-3.5-transcribe"],
  music:["google/lyria-3.5","elevenlabs/music-v2.5","stability-ai/stable-audio-3"]
};
export const LOCAL_EMBEDDING_FALLBACK={providerId:"ollama-local",modelId:"qwen3-embedding:0.6b",modality:"embedding" as const};
export const DEFAULT_MODALITY_PROVIDER_ORDER:Record<Exclude<CreativeModality,"text">,string[]>={
  image:["pollinations"],
  video:["nvidia","pollinations"],
  audio:["pollinations"],
  realtime:["pollinations"],
  "3d":["pollinations"],
  embedding:["pollinations","openrouter","ollama-local"]
};
export const NVIDIA_COSMOS_VIDEO_MODELS={
  requested:{id:"nvidia/cosmos3-super-64b",name:"NVIDIA Cosmos3-Super (64B)",availability:"self-host-only" as const,hostedApi:false,reason:"No managed NVIDIA hosted API endpoint for Super 64B is listed in NVIDIA's current Model Reference."},
  hostedPreview:{id:"nvidia/cosmos3-nano",name:"NVIDIA Cosmos3-Nano (16B)",availability:"trial-only" as const,hostedApi:true,endpoint:"https://ai.api.nvidia.com/v1/cosmos/nvidia/cosmos3-nano",freeOnlyEligible:false,reason:"Official managed Preview API, but trial-credit access is not verified zero-cost. Excluded from strict free-only routing."}
};
