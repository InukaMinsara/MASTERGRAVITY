import {app,dialog,protocol,type BrowserWindow} from "electron";
import {createReadStream} from "node:fs";
import {mkdir,stat} from "node:fs/promises";
import {Readable} from "node:stream";
import {extname,join} from "node:path";
import {randomUUID} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
import {buildFfmpegArgs,validateVideoEditOperations,type VideoEditOperation} from "./video-edit-operations";
const execFileAsync=promisify(execFile);
export interface VideoMediaAsset{id:string;name:string;size:number;kind:"video";streamUrl:string;durationSeconds?:number;isOutput?:boolean;path?:string;}
type RegisteredFile={path:string;name:string;size:number;contentType:string;};
const mediaFiles=new Map<string,RegisteredFile>();
function contentType(path:string){
 const ext=extname(path).toLowerCase();
 return ({".mp4":"video/mp4",".m4v":"video/mp4",".mov":"video/quicktime",".webm":"video/webm",".mkv":"video/x-matroska",".avi":"video/x-msvideo"} as Record<string,string>)[ext]??"application/octet-stream";
}
function registerFile(path:string,name:string,size:number,isOutput=false):VideoMediaAsset{
 const id=randomUUID(),mime=contentType(path);mediaFiles.set(id,{path,name,size,contentType:mime});
 return {id,name,size,kind:"video",streamUrl:"mgmedia://media/"+id,...(isOutput?{isOutput:true}:{})};
}
export function registerVideoMediaProtocol(){
 protocol.handle("mgmedia",async request=>{
  try{
   const url=new URL(request.url),id=url.pathname.split("/").filter(Boolean)[0]??"",file=mediaFiles.get(id);
   if(url.hostname!=="media"||!file)return new Response("Media not found",{status:404});
   const info=await stat(file.path),size=info.size,range=request.headers.get("range");
   const headers:Record<string,string>={"Content-Type":file.contentType,"Accept-Ranges":"bytes","Cache-Control":"no-store"};
   if(request.method==="HEAD")return new Response(null,{status:200,headers:{...headers,"Content-Length":String(size)}});
   if(range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(!match)return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
    const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]||0));
    const end=match[2]&&match[1]?Math.min(size-1,Number(match[2])):size-1;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=size||end<start)return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+size}});
    const stream=Readable.toWeb(createReadStream(file.path,{start,end})) as ReadableStream<Uint8Array>;
    return new Response(stream,{status:206,headers:{...headers,"Content-Length":String(end-start+1),"Content-Range":"bytes "+start+"-"+end+"/"+size}});
   }
   const stream=Readable.toWeb(createReadStream(file.path)) as ReadableStream<Uint8Array>;
   return new Response(stream,{status:200,headers:{...headers,"Content-Length":String(size)}});
  }catch{return new Response("Unable to read selected media",{status:500});}
 });
}
export async function chooseVideoFile(parent:BrowserWindow):Promise<VideoMediaAsset|null>{
 const result=await dialog.showOpenDialog(parent,{title:"Import video",properties:["openFile"],filters:[{name:"Video files",extensions:["mp4","m4v","mov","webm","mkv","avi"]}]});
 if(result.canceled||!result.filePaths[0])return null;
 const path=result.filePaths[0],info=await stat(path);
 if(!info.isFile()||info.size>8*1024*1024*1024)throw new Error("Choose a video file smaller than 8 GB.");
 return registerFile(path,path.split(/[\\/]/).pop()??"Video",info.size);
}
export async function checkVideoToolchain(){
 try{
  const result=await execFileAsync("ffmpeg",["-version"],{windowsHide:true,timeout:10_000,maxBuffer:128_000});
  const first=String(result.stdout??"").split(/\r?\n/)[0]??"FFmpeg available";
  return {available:true,version:first.replace(/^ffmpeg version\s*/i,"").slice(0,90)};
 }catch{return {available:false,version:null};}
}
export async function renderVideoEdit(assetId:string,rawOperations:unknown){
 const input=mediaFiles.get(assetId);
 if(!input)throw new Error("The selected video is no longer available. Import it again.");
 const operations:VideoEditOperation[]=validateVideoEditOperations(rawOperations);
 const root=join(app.getPath("downloads"),"MASTERGRAVITY","VideoEdits");
 await mkdir(root,{recursive:true});
 const name="mastergravity-edit-"+new Date().toISOString().replace(/[:.]/g,"-")+"-"+randomUUID().slice(0,6)+".mp4";
 const output=join(root,name),args=buildFfmpegArgs(input.path,output,operations);
 try{
  await execFileAsync("ffmpeg",args,{windowsHide:true,timeout:15*60_000,maxBuffer:8*1024*1024});
 }catch(error){
  const fail=error as NodeJS.ErrnoException&{stderr?:string};
  const detail=String(fail.stderr??fail.message??"").trim().split(/\r?\n/).slice(-8).join("\n");
  throw new Error("FFmpeg could not render this edit. "+(detail||"Check that FFmpeg is installed and the source video is supported."));
 }
 const result=await stat(output);
 if(!result.isFile()||result.size===0)throw new Error("The render did not produce a valid output file.");
 const asset=registerFile(output,name,result.size,true);
 return {...asset,path:output};
}
