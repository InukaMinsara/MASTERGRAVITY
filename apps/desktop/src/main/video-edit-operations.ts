export type VideoAspectRatio="16:9"|"9:16"|"1:1";
export type VideoEditOperation=
 |{type:"trim";startSeconds:number;endSeconds:number}
 |{type:"aspect";ratio:VideoAspectRatio}
 |{type:"speed";factor:number}
 |{type:"mute"}
 |{type:"fadeIn";seconds:number}
 |{type:"volume";level:number};
const finite=(value:unknown):value is number=>typeof value==="number"&&Number.isFinite(value);
export function validateVideoEditOperations(value:unknown,durationLimit=86_400):VideoEditOperation[]{
 if(!Array.isArray(value)||value.length>8)throw new Error("A video edit can contain up to 8 operations.");
 const seen=new Set<string>();
 return value.map((raw,index)=>{
  if(!raw||typeof raw!=="object"||Array.isArray(raw))throw new Error("Invalid video edit operation #"+(index+1)+".");
  const item=raw as Record<string,unknown>,type=item.type;
  if(typeof type!=="string")throw new Error("Video edit operation type is missing.");
  if(type!=="mute"&&seen.has(type))throw new Error("A video edit can contain only one "+type+" operation.");
  seen.add(type);
  if(type==="trim"){
   if(!finite(item.startSeconds)||!finite(item.endSeconds)||item.startSeconds<0||item.endSeconds<=item.startSeconds||item.endSeconds>durationLimit)throw new Error("Trim range is invalid. Use a start and end time within the video.");
   return {type,startSeconds:item.startSeconds,endSeconds:item.endSeconds};
  }
  if(type==="aspect"){
   if(item.ratio!=="16:9"&&item.ratio!=="9:16"&&item.ratio!=="1:1")throw new Error("Aspect ratio must be 16:9, 9:16 or 1:1.");
   return {type,ratio:item.ratio};
  }
  if(type==="speed"){
   if(!finite(item.factor)||item.factor<0.5||item.factor>2)throw new Error("Playback speed must be between 0.5× and 2×.");
   return {type,factor:item.factor};
  }
  if(type==="mute")return {type};
  if(type==="fadeIn"){
   if(!finite(item.seconds)||item.seconds<0.1||item.seconds>10)throw new Error("Fade-in duration must be between 0.1 and 10 seconds.");
   return {type,seconds:item.seconds};
  }
  if(type==="volume"){
   if(!finite(item.level)||item.level<0||item.level>2)throw new Error("Audio volume must be between 0 and 2.");
   return {type,level:item.level};
  }
  throw new Error("Unsupported video edit operation: "+type);
 });
}
export function buildFfmpegArgs(inputPath:string,outputPath:string,operations:VideoEditOperation[]):string[]{
 const trim=operations.find((item):item is Extract<VideoEditOperation,{type:"trim"}>=>item.type==="trim");
 const aspect=operations.find((item):item is Extract<VideoEditOperation,{type:"aspect"}>=>item.type==="aspect");
 const speed=operations.find((item):item is Extract<VideoEditOperation,{type:"speed"}>=>item.type==="speed");
 const fade=operations.find((item):item is Extract<VideoEditOperation,{type:"fadeIn"}>=>item.type==="fadeIn");
 const volume=operations.find((item):item is Extract<VideoEditOperation,{type:"volume"}>=>item.type==="volume");
 const muted=operations.some(item=>item.type==="mute");
 const args=["-hide_banner","-y"];
 if(trim)args.push("-ss",String(trim.startSeconds),"-t",String(trim.endSeconds-trim.startSeconds));
 args.push("-i",inputPath,"-map","0:v:0","-map","0:a?");
 const vf:string[]=[];
 if(aspect){
  const [w,h]=aspect.ratio==="9:16"?[1080,1920]:aspect.ratio==="1:1"?[1080,1080]:[1920,1080];
  vf.push("scale="+w+":"+h+":force_original_aspect_ratio=increase","crop="+w+":"+h,"setsar=1");
 }
 if(speed)vf.push("setpts=PTS/"+speed.factor);
 if(fade)vf.push("fade=t=in:st=0:d="+fade.seconds);
 if(vf.length)args.push("-vf",vf.join(","));
 if(muted)args.push("-an");
 else{
  const af:string[]=[];
  if(speed)af.push("atempo="+speed.factor);
  if(fade)af.push("afade=t=in:st=0:d="+fade.seconds);
  if(volume)af.push("volume="+volume.level);
  if(af.length)args.push("-af",af.join(","));
  args.push("-c:a","aac","-b:a","192k");
 }
 args.push("-c:v","libx264","-preset","medium","-crf","19","-pix_fmt","yuv420p","-movflags","+faststart",outputPath);
 return args;
}
