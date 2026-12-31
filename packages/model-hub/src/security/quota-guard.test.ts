import {describe,expect,it} from "vitest";
import {InMemoryQuotaGuard,FreeQuotaExceededError} from "./quota-guard";
describe("shared Pollinations free quota",()=>{
  it("enforces the account-wide 20 starts per minute across model IDs",async()=>{
    const guard=new InMemoryQuotaGuard();
    for(let i=0;i<20;i++)await guard.runPollinations("image/model-"+i,async()=>undefined,1_000);
    await expect(guard.runPollinations("video/other-model",async()=>undefined,1_001)).rejects.toBeInstanceOf(FreeQuotaExceededError);
  });
  it("enforces Sandflow's per-model minute limit and shared two-start limit",async()=>{
    const guard=new InMemoryQuotaGuard();
    await guard.runPollinations("sandflow/sand3d-instant-v1",async()=>undefined,10_000);
    await expect(guard.runPollinations("sandflow/sand3d-instant-v1",async()=>undefined,10_001)).rejects.toBeInstanceOf(FreeQuotaExceededError);
    await guard.runPollinations("sandflow/dust-v1-9b",async()=>undefined,10_002);
    await expect(guard.runPollinations("sandflow/sand3d-instant-v1",async()=>undefined,10_003)).rejects.toBeInstanceOf(FreeQuotaExceededError);
  });
});