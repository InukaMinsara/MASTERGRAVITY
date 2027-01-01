import type {AgentRole,ChatMessage,ThinkingEffort} from "../types";
import {FallbackExecutor} from "../fallback/fallback-executor";

export type TeamRole="architect"|"planner"|"coder"|"reviewer";
export interface OrchestrationRequest{
  objective:string;
  context?:string;
  roles?:TeamRole[];
  reasoningEffort?:ThinkingEffort;
}
export interface AgentStepResult{
  role:TeamRole;
  modelId:string;
  providerId:string;
  content:string;
  completed:boolean;
  error?:string;
}
export interface OrchestrationResult{
  objective:string;
  steps:AgentStepResult[];
  completed:boolean;
  failedAt?:TeamRole;
}
const DEFAULT_ROLES:TeamRole[]=["architect","planner","coder","reviewer"];
const ROLE_PROMPTS:Record<TeamRole,string>={
  architect:"You are the software architect. Analyze the objective and existing context. Produce a clear system design, constraints, interfaces, risks and acceptance criteria. Do not write code yet.",
  planner:"You are the implementation planner. Turn the architecture into a small ordered task plan. Name the files/modules likely affected, dependencies, and validation steps. Do not claim files were inspected unless context includes them.",
  coder:"You are the implementation engineer. Produce concrete implementation guidance, code snippets or patch drafts that satisfy the plan. Preserve existing behavior and avoid unsafe assumptions. Do not claim the repository was changed.",
  reviewer:"You are an independent code reviewer. Critique the proposed design and implementation for correctness, security, maintainability and test coverage. Identify concrete fixes and release blockers. Do not invent test results."
};
export class AgentOrchestrator{
  constructor(private readonly executor:FallbackExecutor){}
  async run(request:OrchestrationRequest):Promise<OrchestrationResult>{
    const objective=request.objective?.trim();
    if(!objective||objective.length>20_000)throw new Error("Enter an objective between 1 and 20,000 characters.");
    if((request.context?.length??0)>20_000)throw new Error("Project context exceeds 20,000 characters.");
    const roles=request.roles?.length?request.roles:DEFAULT_ROLES;
    if(roles.length>4||roles.some(role=>!DEFAULT_ROLES.includes(role)))throw new Error("Choose only Architect, Planner, Coder and Reviewer roles.");
    const steps:AgentStepResult[]=[];
    for(const role of roles){
      const earlier=steps.map(step=>"\n\n--- "+step.role.toUpperCase()+" OUTPUT ("+step.modelId+") ---\n"+step.content).join("");
      const messages:ChatMessage[]=[
        {role:"system",content:ROLE_PROMPTS[role]+"\nWork only from the supplied objective/context and earlier agent outputs. Be specific. Never claim to have modified files or executed commands."},
        {role:"user",content:"OBJECTIVE:\n"+objective+"\n\nPROJECT CONTEXT:\n"+(request.context??"(No project files were supplied. State assumptions clearly.)")+earlier+"\n\nYour task: complete the "+role+" stage."}
      ];
      try{
        const result=await this.executor.execute(role,{messages,maxTokens:role==="coder"?3072:2048,reasoningEffort:request.reasoningEffort??(role==="planner"?"medium":"high")});
        steps.push({role,modelId:result.modelId,providerId:result.providerId,content:result.content,completed:true});
      }catch(error){
        steps.push({role,modelId:"",providerId:"",content:"",completed:false,error:error instanceof Error?error.message:String(error)});
        return {objective,steps,completed:false,failedAt:role};
      }
    }
    return {objective,steps,completed:steps.length===roles.length};
  }
}
