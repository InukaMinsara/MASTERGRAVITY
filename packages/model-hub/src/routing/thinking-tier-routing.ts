import type {AgentRole,ProviderKind,ThinkingEffort} from "../types";
import {ModelRegistry} from "../registry/model-registry";
import {isFreeOnlyEligible} from "../security/free-only";
export type ThinkingTier="low"|"medium"|"high"|"max";
export interface ThinkingCandidate{providerId:string;providerKind:ProviderKind;modelId:string;effort:ThinkingEffort;label:string;}
export const THINKING_TIER_ORDER:Record<ThinkingTier,ThinkingCandidate[]>={
  low:[
    {providerId:"openrouter",providerKind:"openrouter",modelId:"z-ai/glm-5.3:free",effort:"low",label:"GLM-5.3 Free · Low"},
    {providerId:"groq",providerKind:"groq",modelId:"openai/gpt-oss-20b",effort:"low",label:"GPT-OSS 20B · Low"},
    {providerId:"groq",providerKind:"groq",modelId:"qwen/qwen3.8-27b",effort:"low",label:"Qwen 3.8 27B · Low"},
    {providerId:"nvidia",providerKind:"nvidia",modelId:"nvidia/nemotron-3.5-super-vl-120b-a12b",effort:"low",label:"Nemotron 3.5 Super VL · Low"}
  ],
  medium:[
    {providerId:"openrouter",providerKind:"openrouter",modelId:"recursive/flint-v1.1:free",effort:"medium",label:"Flint 1.1 Free · Medium"},
    {providerId:"groq",providerKind:"groq",modelId:"qwen/qwen3.8-27b",effort:"medium",label:"Qwen 3.8 27B · Medium"},
    {providerId:"groq",providerKind:"groq",modelId:"openai/gpt-oss-20b",effort:"medium",label:"GPT-OSS 20B · Medium"}
  ],
  high:[
    {providerId:"openrouter",providerKind:"openrouter",modelId:"z-ai/glm-5.3:free",effort:"high",label:"GLM-5.3 Free · High"},
    {providerId:"openrouter",providerKind:"openrouter",modelId:"recursive/flint-v1.1:free",effort:"high",label:"Flint 1.1 Free · High"},
    {providerId:"groq",providerKind:"groq",modelId:"openai/gpt-oss-120b",effort:"high",label:"GPT-OSS 120B · High"},
    {providerId:"groq",providerKind:"groq",modelId:"qwen/qwen3.8-27b",effort:"high",label:"Qwen 3.8 27B · High"},
    {providerId:"nvidia",providerKind:"nvidia",modelId:"nvidia/nemotron-3.5-super-vl-120b-a12b",effort:"high",label:"Nemotron 3.5 Super VL · High"}
  ],
  max:[
    {providerId:"openrouter",providerKind:"openrouter",modelId:"z-ai/glm-5.3:free",effort:"max",label:"GLM-5.3 Free · Max"},
    {providerId:"groq",providerKind:"groq",modelId:"openai/gpt-oss-120b",effort:"high",label:"GPT-OSS 120B · High fallback"},
    {providerId:"nvidia",providerKind:"nvidia",modelId:"nvidia/nemotron-3.5-super-vl-120b-a12b",effort:"high",label:"Nemotron 3.5 Super VL · High fallback"}
  ]
};
export const DEFAULT_TEXT_MODEL={providerId:"openrouter",modelId:"z-ai/glm-5.3:free",reasoningEfforts:["low","high","max"] as ThinkingEffort[]};
export function getAvailableThinkingCandidates(tier:ThinkingTier,registry:ModelRegistry){
  return THINKING_TIER_ORDER[tier].filter(candidate=>{
    const provider=registry.getProviderConfig(candidate.providerId),model=registry.getModel(candidate.providerId,candidate.modelId);
    return Boolean(provider&&model&&isFreeOnlyEligible(model,provider)&&model.reasoningEfforts?.includes(candidate.effort));
  });
}
export function getDefaultTextRole():AgentRole{return "coder";}
