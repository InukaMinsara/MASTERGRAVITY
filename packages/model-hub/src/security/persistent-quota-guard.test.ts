import {afterEach,describe,expect,it} from "vitest";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import type {ModelRecord,ProviderConfig} from "../types";
import {FreeQuotaExceededError} from "./quota-guard";
import {PersistentQuotaGuard} from "./persistent-quota-guard";

const model:ModelRecord={
  id:"z-ai/glm-5.3:free",name:"GLM Free",providerId:"openrouter",providerKind:"openrouter",
  contextWindow:128000,capabilities:{tools:true,vision:false,structuredOutput:true,streaming:true},
  pricing:{inputUsdPerMillion:0,outputUsdPerMillion:0},freeStatus:"verified-free",
  freeReason:"Explicit free variant",local:false,lastSeenAt:0
};
const provider:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true,baseUrl:"https://openrouter.ai/api/v1"};
let temporary:string|undefined;
afterEach(()=>{if(temporary)rmSync(temporary,{recursive:true,force:true});temporary=undefined;});

describe("PersistentQuotaGuard",()=>{
  it("keeps cloud request caps after a new guard instance is created",async()=>{
    temporary=mkdtempSync(join(tmpdir(),"mastergravity-quota-"));
    const path=join(temporary,"quota-ledger.json");
    const first=new PersistentQuotaGuard(path);
    const now=Date.now();
    for(let i=0;i<20;i++)await first.reserve(model,provider,now+i);
    const restarted=new PersistentQuotaGuard(path);
    await expect(restarted.reserve(model,provider,now+30)).rejects.toBeInstanceOf(FreeQuotaExceededError);
  });
  it("fails closed when a quota ledger is malformed",()=>{
    temporary=mkdtempSync(join(tmpdir(),"mastergravity-quota-"));
    const path=join(temporary,"quota-ledger.json");
    require("node:fs").writeFileSync(path,"not-json","utf8");
    expect(()=>new PersistentQuotaGuard(path)).toThrow(/quota ledger could not be read/i);
  });
});
