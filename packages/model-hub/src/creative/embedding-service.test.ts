import {describe,expect,it,vi,afterEach} from "vitest";
import {EmbeddingService} from "./embedding-service";
describe("EmbeddingService",()=>{
  afterEach(()=>vi.unstubAllGlobals());
  it("falls back to an already-installed local Ollama embedding model when no cloud-free model is listed",async()=>{
    const catalog={discover:vi.fn().mockResolvedValue([]),choose:vi.fn().mockReturnValue({modality:"embedding",preferredIds:[],available:[],blockedReason:"No free cloud embedding model"})};
    const media={embed:vi.fn()};
    const fetchMock=vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({models:[{name:"qwen3-embedding:0.6b"}]}),{status:200,headers:{"Content-Type":"application/json"}}))
      .mockResolvedValueOnce(new Response(JSON.stringify({embeddings:[[0.1,0.2,0.3]]}),{status:200,headers:{"Content-Type":"application/json"}}));
    vi.stubGlobal("fetch",fetchMock);
    const service=new EmbeddingService(catalog as never,media as never);
    const result=await service.embed("MASTERGRAVITY test");
    expect(result.provider).toBe("ollama");
    expect(result.modelId).toBe("qwen3-embedding:0.6b");
    expect(media.embed).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});