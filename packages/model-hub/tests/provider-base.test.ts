import {describe,expect,it} from "vitest";
import {serializeChatMessages,assertTrustedEndpoint} from "../src/providers/provider-base";
import type {ChatMessage,ProviderConfig} from "../src/types";
describe("provider request helpers",()=>{
 it("serializes assistant tool calls in OpenAI-compatible format",()=>{
  const messages:ChatMessage[]=[{role:"assistant",content:"",toolCalls:[{id:"call-1",name:"read_project_file",arguments:"{\"path\":\"README.md\"}"}]}];
  expect(serializeChatMessages(messages)).toEqual([{role:"assistant",content:"",tool_calls:[{id:"call-1",type:"function",function:{name:"read_project_file",arguments:"{\"path\":\"README.md\"}"}}]}]);
 });
 it("blocks untrusted provider endpoints and embedded secrets",()=>{
  const config:ProviderConfig={id:"openrouter",kind:"openrouter",enabled:true,baseUrl:"https://openrouter.ai/api/v1"};
  expect(()=>assertTrustedEndpoint(config,"https://attacker.example/api/v1")).toThrow(/Untrusted provider endpoint/);
  expect(()=>assertTrustedEndpoint(config,"https://user:pass@openrouter.ai/api/v1")).toThrow(/embedded credentials/);
  expect(()=>assertTrustedEndpoint(config,"https://openrouter.ai/api/v1")).not.toThrow();
 });
});
