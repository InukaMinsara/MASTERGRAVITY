import {existsSync,mkdirSync,readFileSync,renameSync,writeFileSync} from "node:fs";
import {dirname} from "node:path";
import type {ModelRecord,ProviderConfig} from "../types";
import {InMemoryQuotaGuard,type QuotaSnapshot} from "./quota-guard";

/** Atomically persists quota reservations before cloud requests are allowed to start. */
export class PersistentQuotaGuard extends InMemoryQuotaGuard {
  constructor(private readonly filePath:string) {
    super();
    if(existsSync(filePath)){
      let snapshot:QuotaSnapshot;
      try{snapshot=JSON.parse(readFileSync(filePath,"utf8")) as QuotaSnapshot;}
      catch(error){throw new Error("The local quota ledger could not be read. Cloud requests are blocked to avoid bypassing free-tier limits: "+String(error));}
      this.restore(snapshot);
    }else{
      mkdirSync(dirname(filePath),{recursive:true});
      this.persist();
    }
  }
  private persist():void{
    mkdirSync(dirname(this.filePath),{recursive:true});
    const temp=this.filePath+"."+process.pid+".tmp";
    writeFileSync(temp,JSON.stringify(this.snapshot()),{encoding:"utf8",mode:0o600});
    renameSync(temp,this.filePath);
  }
  override async reserve(model:ModelRecord,provider:ProviderConfig,now=Date.now()):Promise<void>{
    await super.reserve(model,provider,now);
    this.persist();
  }
  override async runPollinations<T>(modelId:string,work:()=>Promise<T>,now=Date.now()):Promise<T>{
    return super.runPollinations(modelId,async()=>{
      this.persist();
      return work();
    },now);
  }
}
