import {describe,expect,it} from "vitest";
import {buildFfmpegArgs,validateVideoEditOperations} from "./video-edit-operations";
describe("video edit validation",()=>{
 it("accepts a bounded trim and portrait crop",()=>{
  expect(validateVideoEditOperations([{type:"trim",startSeconds:2,endSeconds:12},{type:"aspect",ratio:"9:16"}],30)).toEqual([
   {type:"trim",startSeconds:2,endSeconds:12},{type:"aspect",ratio:"9:16"}
  ]);
 });
 it("rejects invalid times and unsupported operations",()=>{
  expect(()=>validateVideoEditOperations([{type:"trim",startSeconds:8,endSeconds:4}],12)).toThrow();
  expect(()=>validateVideoEditOperations([{type:"shell",command:"anything"}])).toThrow();
 });
 it("builds a non-shell FFmpeg argument list for the approved edits",()=>{
  const args=buildFfmpegArgs("source clip.mp4","new-output.mp4",[
   {type:"trim",startSeconds:1,endSeconds:9},{type:"aspect",ratio:"9:16"},{type:"speed",factor:1.5},{type:"mute"}
  ]);
  expect(args).toContain("source clip.mp4");
  expect(args).toContain("new-output.mp4");
  expect(args).toContain("-an");
  expect(args).toContain("-vf");
  expect(args.join(" ")).toContain("crop=1080:1920");
  expect(args).not.toContain("shell");
 });
});
