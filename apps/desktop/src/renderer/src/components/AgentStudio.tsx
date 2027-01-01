import {useMemo,useState} from "react";
import {Bot,CheckCircle2,ChevronDown,CircleAlert,Code2,FileCode2,Loader2,Play,ShieldCheck,Sparkles,Workflow} from "lucide-react";
import type {AgentTeamResult,AgentTeamStep} from "../../../shared/types";
type Role="architect"|"planner"|"coder"|"reviewer";
interface Props{workspaceRoot:string|null;activeFile:{path:string;content:string}|null;}
const ROLES:{id:Role;label:string;detail:string;icon:typeof Bot}[]=[
{id:"architect",label:"Architect",detail:"Design, boundaries, risks and acceptance criteria.",icon:Workflow},
{id:"planner",label:"Planner",detail:"Break the objective into ordered implementation tasks.",icon:FileCode2},
{id:"coder",label:"Coder",detail:"Draft implementation guidance and code changes.",icon:Code2},
{id:"reviewer",label:"Reviewer",detail:"Review correctness, security and test coverage.",icon:ShieldCheck}
];
const TITLES:Record<Role,string>={architect:"System architecture",planner:"Implementation plan",coder:"Implementation draft",reviewer:"Independent review"};
export default function AgentStudio({workspaceRoot,activeFile}:Props){
const [objective,setObjective]=useState(""),[context,setContext]=useState(""),[roles,setRoles]=useState<Role[]>(["architect","planner","coder","reviewer"]);
const [busy,setBusy]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<AgentTeamResult|null>(null);
const selected=useMemo(()=>ROLES.filter(role=>roles.includes(role.id)),[roles]);
const toggle=(role:Role)=>setRoles(current=>current.includes(role)?current.filter(item=>item!==role):[...current,role]);
const run=async()=>{
if(!objective.trim()||!roles.length||busy)return;
setBusy(true);setError("");setResult(null);
try{
const projectContext=[workspaceRoot?"Workspace: "+workspaceRoot:"",activeFile?"Active file: "+activeFile.path+"\n\n"+activeFile.content.slice(0,12000):"",context.trim()].filter(Boolean).join("\n\n");
const response=await window.mastergravity.orchestrateAgents({objective:objective.trim(),context:projectContext,roles,reasoningEffort:"high"});
setResult(response);
}catch(reason){setError(reason instanceof Error?reason.message:String(reason));}
finally{setBusy(false);}
};
return <div className="agent-studio-page">
<div className="page-heading"><div><div className="eyebrow"><Sparkles size={13}/> MULTI-AGENT ORCHESTRATION</div><h1>Agent Studio</h1><p>Delegate one objective through specialist agents with sequential hand-offs and model fallback.</p></div><span className="team-tag"><Bot size={13}/> {roles.length} agents selected</span></div>
<div className="agent-layout">
<section className="agent-brief-card">
<div className="agent-section-heading"><div><h2>New team task</h2><p>Agents work in sequence and receive previous stage outputs.</p></div><span className="agent-mode">SEQUENTIAL PIPELINE</span></div>
<label className="agent-field">OBJECTIVE<textarea value={objective} onChange={event=>setObjective(event.target.value)} rows={5} placeholder="Describe what you want the agent team to design, build or review..."/></label>
<label className="agent-field">ADDITIONAL CONTEXT <span className="optional-text">Optional</span><textarea value={context} onChange={event=>setContext(event.target.value)} rows={4} placeholder="Constraints, requirements, errors, preferred stack, acceptance criteria..."/></label>
{activeFile&&<div className="context-attached"><FileCode2 size={14}/><span>Active editor file included: <b>{activeFile.path}</b></span></div>}
<div className="agent-role-list"><div className="agent-section-heading compact"><div><h3>Specialist agents</h3><p>Select which stages to run.</p></div></div>
{ROLES.map(role=><button className={"agent-role-option "+(roles.includes(role.id)?"selected":"")} key={role.id} onClick={()=>toggle(role.id)}>
<div className="role-check">{roles.includes(role.id)&&<CheckCircle2 size={15}/>}</div><div className="role-icon"><role.icon size={16}/></div><div className="role-copy"><b>{role.label}</b><small>{role.detail}</small></div><span className="role-order">{roles.includes(role.id)?String(roles.indexOf(role.id)+1).padStart(2,"0"):"—"}</span></button>)}
</div>
<div className="agent-run-footer"><span><ShieldCheck size={13}/> Free-only model routing · no automatic file writes</span><button className="primary-button" disabled={busy||!objective.trim()||roles.length===0} onClick={()=>void run()}>{busy?<Loader2 size={15} className="spin"/>:<Play size={15}/>} {busy?"Running team…":"Run agent team"}</button></div>
</section>
<section className="agent-results-card"><div className="agent-section-heading"><div><h2>Team output</h2><p>Architecture → plan → code draft → review.</p></div>{result&&<span className={result.completed?"team-state done":"team-state partial"}>{result.completed?"All stages complete":"Partial result"}</span>}</div>
{!result&&!busy&&<div className="agent-results-empty"><div className="team-orbit"><Workflow size={27}/></div><b>Your team is ready.</b><span>Enter an objective and run the selected specialists.</span></div>}
{busy&&<div className="agent-running"><Loader2 size={20} className="spin"/><b>Agent pipeline running</b><span>Each stage receives the previous agent's output.</span></div>}
{result?.steps.map((step,index)=><AgentStep key={step.role} step={step} index={index}/>)}
{result&&!result.completed&&result.failedAt&&<div className="agent-failure"><CircleAlert size={15}/> Pipeline stopped at {result.failedAt}. Review completed stages and retry after resolving the provider issue.</div>}
</section>
</div>
{error&&<div className="agent-error"><CircleAlert size={14}/>{error}</div>}
<div className="agent-footnote"><ShieldCheck size={14}/> Agent Studio produces plans and code drafts only. To modify files, use Agent Workspace and approve each proposed operation.</div>
</div>;
}
function AgentStep({step,index}:{step:AgentTeamStep;index:number}){
const [expanded,setExpanded]=useState(index===0),role=step.role as Role;
return <article className={"agent-step "+(step.completed?"complete":"failed")}>
<button className="agent-step-head" onClick={()=>setExpanded(value=>!value)}><span className="agent-step-number">{String(index+1).padStart(2,"0")}</span><span className="agent-step-title"><b>{TITLES[role]??role}</b><small>{step.completed?step.providerId+" · "+step.modelId:step.error??"Failed"}</small></span><span className={"agent-step-status "+(step.completed?"":"failed")}>{step.completed?"Complete":"Failed"}</span><ChevronDown size={15} className={expanded?"expanded-chevron":""}/></button>
{expanded&&<div className="agent-step-content">{step.completed?<pre>{step.content}</pre>:<p>{step.error}</p>}</div>}
</article>;
}
