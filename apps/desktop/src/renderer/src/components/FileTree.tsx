import { ChevronDown, ChevronRight, File, Folder, FolderOpen } from "lucide-react";
import { useState } from "react";
import type { WorkspaceNode } from "../../../shared/types";
interface Props { nodes: WorkspaceNode[]; selectedPath: string | null; onOpen: (path: string) => void; }
export default function FileTree({nodes,selectedPath,onOpen}:Props){
  return <div className="tree-list">{nodes.map(node=><TreeNode key={node.path} node={node} depth={0} selectedPath={selectedPath} onOpen={onOpen}/>)}</div>;
}
function TreeNode({node,depth,selectedPath,onOpen}:{node:WorkspaceNode;depth:number;selectedPath:string|null;onOpen:(path:string)=>void}){
  const [expanded,setExpanded]=useState(depth<1),active=selectedPath===node.path;
  return <div><button className={"tree-row "+(active?"active":"")} style={{paddingLeft:10+depth*14}} onClick={()=>node.type==="directory"?setExpanded(value=>!value):onOpen(node.path)}>
    {node.type==="directory"?<>{expanded?<ChevronDown size={13}/>:<ChevronRight size={13}/>} {expanded?<FolderOpen size={15}/>:<Folder size={15}/>}</>:<><span className="tree-spacer"/><File size={14}/></>}
    <span>{node.name}</span>
  </button>{node.type==="directory"&&expanded&&node.children?.length?node.children.map(child=><TreeNode key={child.path} node={child} depth={depth+1} selectedPath={selectedPath} onOpen={onOpen}/>):null}</div>;
}