import {describe,expect,it} from "vitest";
import type {CreativeModel} from "./types";
import {PollinationsCatalog} from "./pollinations-catalog";
function model(id:string,modality:CreativeModel["modality"]="image"):CreativeModel{
  return {id,name:id,providerId:"pollinations",modality,free:true,freeProof:"pollinations-free-filter",availability:"available",inputModalities:["text"],outputModalities:[modality],capabilities:[],priceDescription:"zero price",discoveredAt:0};
}
describe("Pollinations free model choices",()=>{
  const catalog=new PollinationsCatalog({getSecret:async()=>null});
  it("marks only explicitly non-paid models from the live API as free",async()=>{
    const original=globalThis.fetch;
    globalThis.fetch=async()=>new Response(JSON.stringify({data:[
      {id:"free/image-model",paid_only:false},
      {id:"paid/image-model",paid_only:true},
      {id:"unknown/image-model"}
    ]}),{status:200,headers:{"content-type":"application/json"}});
    try{
      const models=await catalog.discover("image");
      expect(models.map(item=>item.id)).toEqual(["free/image-model"]);
      expect(models[0]?.free).toBe(true);
    }finally{globalThis.fetch=original;}
  });
  it("prefers FLUX.1 Schnell only when the live free catalog contains it",()=>{
    const result=catalog.choose("image",[model("other-free"),model("black-forest-labs/flux.1-schnell")]);
    expect(result.selected?.id).toBe("black-forest-labs/flux.1-schnell");
  });
  it("never selects an unavailable paid-only model",()=>{
    const result=catalog.choose("video",[]);
    expect(result.selected).toBeUndefined();
    expect(result.blockedReason).toContain("free=true");
  });
  it("selects the preferred 3D free Sandflow model",()=>{
    const result=catalog.choose("3d",[model("sandflow/dust-v1-9b","3d"),model("sandflow/sand3d-instant-v1","3d")]);
    expect(result.selected?.id).toBe("sandflow/sand3d-instant-v1");
  });
  it("chooses a free TTS model from the audio task list",()=>{
    const result=catalog.chooseAudioTask("textToSpeech",[model("elevenlabs/eleven-flash-v2.5","audio"),model("hexgrad/kokoro-82m","audio")]);
    expect(result.selected?.id).toBe("hexgrad/kokoro-82m");
  });
});