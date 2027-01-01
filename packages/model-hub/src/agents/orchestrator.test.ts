import {describe,expect,it,vi} from "vitest";
import type {AgentRole,ChatMessage} from "../types";
import type {FallbackExecutor} from "../fallback/fallback-executor";
import {AgentOrchestrator} from "./orchestrator";

function fakeExecutor(failAt?:AgentRole){
  const calls:Array<{role:AgentRole;messages:ChatMessage[]}>=[];
  const execute=vi.fn(async(role:AgentRole,request:{messages:ChatMessage[]})=>{
    calls.push({role,messages:request.messages});
    if(role===failAt)throw new Error("simulated provider failure");
    return {content:"output from "+role,modelId:"model-"+role,providerId:"openrouter",toolCalls:[]};
  });
  return {executor:{execute} as unknown as FallbackExecutor,calls,execute};
}
describe("AgentOrchestrator",()=>{
  it("runs specialist stages in order and passes previous outputs forward",async()=>{
    const fake=fakeExecutor();
    const result=await new AgentOrchestrator(fake.executor).run({objective:"Build a notes app",context:"React and TypeScript"});
    expect(result.completed).toBe(true);
    expect(result.steps.map(step=>step.role)).toEqual(["architect","planner","coder","reviewer"]);
    expect(fake.calls).toHaveLength(4);
    expect(fake.calls[1]?.messages[1]?.content).toContain("output from architect");
    expect(fake.calls[2]?.messages[1]?.content).toContain("output from planner");
    expect(fake.calls[3]?.messages[1]?.content).toContain("output from coder");
  });
  it("stops after a failed stage but returns completed stage output",async()=>{
    const fake=fakeExecutor("planner");
    const result=await new AgentOrchestrator(fake.executor).run({objective:"Review this project"});
    expect(result.completed).toBe(false);
    expect(result.failedAt).toBe("planner");
    expect(result.steps.map(step=>step.completed)).toEqual([true,false]);
    expect(fake.calls).toHaveLength(2);
  });
  it("rejects empty or oversized objectives",async()=>{
    const fake=fakeExecutor();
    const orchestrator=new AgentOrchestrator(fake.executor);
    await expect(orchestrator.run({objective:"  "})).rejects.toThrow(/objective/i);
    await expect(orchestrator.run({objective:"x".repeat(20_001)})).rejects.toThrow(/objective/i);
    expect(fake.execute).not.toHaveBeenCalled();
  });
  it("rejects unknown specialist roles",async()=>{
    const fake=fakeExecutor();
    await expect(new AgentOrchestrator(fake.executor).run({
      objective:"Do work",roles:["architect","unknown"] as never
    })).rejects.toThrow(/Choose only/);
  });
});
