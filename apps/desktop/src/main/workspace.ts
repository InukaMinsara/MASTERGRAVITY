import {dialog,BrowserWindow} from "electron";
import {readdir,readFile,writeFile,mkdir,stat,realpath} from "node:fs/promises";
import {resolve,relative,sep,extname,dirname} from "node:path";
import type {WorkspaceNode} from "../shared/types";
const IGNORED=new Set([".git","node_modules","dist","out","release",".next","coverage",".turbo"]);
const MAX_FILES=1800;
export class WorkspaceService{
  private root:string|null=null;
  getRoot(){return this.root;}
  async open(parent:BrowserWindow){
    const result=await dialog.showOpenDialog(parent,{properties:["openDirectory","createDirectory"]});
    if(result.canceled||!result.filePaths[0])return null;
    this.root=await realpath(result.filePaths[0]);
    return {root:this.root,tree:await this.listTree()};
  }
  private async safePath(input:string):Promise<string>{
    if(!this.root)throw new Error("Open a workspace first.");
    const target=resolve(this.root,input||".");
    const lexical=relative(this.root,target);
    if(lexical===".."||lexical.startsWith(".."+sep)||resolve(target)!==target)throw new Error("Path is outside the active workspace.");
    // Resolve the nearest existing ancestor so a not-yet-created file cannot escape
    // through an existing symlinked parent directory.
    let ancestor=target,actual:string|undefined;
    while(!actual){
      try{actual=await realpath(ancestor);}
      catch(error){
        if((error as NodeJS.ErrnoException).code!=="ENOENT")throw error;
        const parent=dirname(ancestor);
        if(parent===ancestor)throw new Error("Could not validate workspace path.");
        ancestor=parent;
      }
    }
    const actualRel=relative(this.root,actual);
    if(actualRel===".."||actualRel.startsWith(".."+sep))throw new Error("Workspace path escapes through a symbolic link.");
    return target;
  }
  async listTree():Promise<WorkspaceNode[]>{
    if(!this.root)return [];
    let count=0;
    const walk=async(folder:string,depth:number):Promise<WorkspaceNode[]>=>{
      if(depth>5||count>=MAX_FILES)return [];
      const items=await readdir(folder,{withFileTypes:true});
      const nodes:WorkspaceNode[]=[];
      for(const item of items.sort((a,b)=>Number(b.isDirectory())-Number(a.isDirectory())||a.name.localeCompare(b.name))){
        if(IGNORED.has(item.name)||(item.name.startsWith(".")&&item.name!==".github"))continue;
        count++;if(count>MAX_FILES)break;
        const full=resolve(folder,item.name),path=relative(this.root!,full).split(sep).join("/");
        if(item.isDirectory())nodes.push({name:item.name,path,type:"directory",children:await walk(full,depth+1)});
        else if(item.isFile())nodes.push({name:item.name,path,type:"file",extension:extname(item.name).slice(1)});
      }
      return nodes;
    };
    return walk(this.root,0);
  }
  async read(input:string):Promise<{path:string;content:string}>{
    const target=await this.safePath(input),info=await stat(target);
    if(!info.isFile()||info.size>2_000_000)throw new Error("File is not readable or exceeds the 2 MB editor limit.");
    return {path:input,content:await readFile(target,"utf8")};
  }
  async save(input:string,content:string):Promise<void>{
    if(content.length>2_000_000)throw new Error("File exceeds the 2 MB editor limit.");
    const target=await this.safePath(input);
    await mkdir(dirname(target),{recursive:true});
    await this.safePath(input);
    await writeFile(target,content,"utf8");
  }
  async createFile(input:string):Promise<void>{
    const target=await this.safePath(input);
    await mkdir(dirname(target),{recursive:true});
    await this.safePath(input);
    await writeFile(target,"",{flag:"wx"});
  }
}
