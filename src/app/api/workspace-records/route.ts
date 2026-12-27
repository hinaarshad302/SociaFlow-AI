import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireWorkspaceAccess } from "@/lib/supabase/workspace-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const types=["draft","approval","scheduled_post","analytics_import","campaign"] as const;
const statuses=["draft","pending","approved","changes_requested","scheduled","cancelled","completed"] as const;
const payloadSchema=z.unknown().refine(v=>{try{return new TextEncoder().encode(JSON.stringify(v)).byteLength<=1_000_000}catch{return false}},"Payload must be valid JSON under 1 MB.");
function fail(error:string,status:number){return NextResponse.json({error},{status,headers:{"Cache-Control":"no-store",Vary:"Cookie"}})}
export async function GET(request:Request){
 const u=new URL(request.url),workspaceId=u.searchParams.get("workspaceId")||"",type=u.searchParams.get("type"),rawLimit=Number(u.searchParams.get("limit")||"100");
 if(!z.string().uuid().safeParse(workspaceId).success)return fail("A valid workspaceId is required.",400);
 if(type&&!types.includes(type as typeof types[number]))return fail("Unsupported record type.",400);
 const access=await requireWorkspaceAccess(workspaceId);if(!access.ok)return fail(access.error,access.status);
 try{const db=await createClient();let q=db.from("workspace_records").select("id,workspace_id,record_type,title,status,payload,created_by,created_at,updated_at").eq("workspace_id",workspaceId).order("created_at",{ascending:false}).limit(Number.isInteger(rawLimit)?Math.min(Math.max(rawLimit,1),200):100);if(type)q=q.eq("record_type",type);const {data,error}=await q;if(error)return fail("Unable to load records. Apply the workspace records migration first.",503);return NextResponse.json({records:data??[]},{headers:{"Cache-Control":"no-store",Vary:"Cookie"}})}catch{return fail("Workspace records are unavailable.",503)}
}
const createSchema=z.object({workspaceId:z.string().uuid(),recordType:z.enum(types),title:z.string().trim().min(1).max(180),status:z.enum(statuses).optional().default("draft"),payload:payloadSchema.optional().default({})}).strict();
export async function POST(request:Request){
 let body:unknown;try{body=await request.json()}catch{return fail("Request body must be valid JSON.",400)}
 const p=createSchema.safeParse(body);if(!p.success)return fail(p.error.issues[0]?.message||"Invalid record.",400);
 const a=await requireWorkspaceAccess(p.data.workspaceId,["owner","admin","editor"]);if(!a.ok)return fail(a.error,a.status);
 try{const db=await createClient();const {data,error}=await db.from("workspace_records").insert({workspace_id:p.data.workspaceId,record_type:p.data.recordType,title:p.data.title,status:p.data.status,payload:p.data.payload,created_by:a.user.id}).select("id,workspace_id,record_type,title,status,payload,created_by,created_at,updated_at").single();if(error||!data)return fail("Unable to save record. Confirm the migration is applied.",503);return NextResponse.json({record:data},{status:201,headers:{"Cache-Control":"no-store",Vary:"Cookie"}})}catch{return fail("Unable to save workspace record.",503)}
}
const patchSchema=z.object({workspaceId:z.string().uuid(),recordId:z.string().uuid(),title:z.string().trim().min(1).max(180).optional(),status:z.enum(statuses).optional(),payload:payloadSchema.optional()}).strict().refine(v=>v.title!==undefined||v.status!==undefined||v.payload!==undefined);
export async function PATCH(request:Request){
 let body:unknown;try{body=await request.json()}catch{return fail("Request body must be valid JSON.",400)}
 const p=patchSchema.safeParse(body);if(!p.success)return fail("Provide a workspace, record and at least one valid field.",400);
 const a=await requireWorkspaceAccess(p.data.workspaceId,["owner","admin","editor"]);if(!a.ok)return fail(a.error,a.status);
 try{const db=await createClient(),update:Record<string,unknown>={};if(p.data.title!==undefined)update.title=p.data.title;if(p.data.status!==undefined)update.status=p.data.status;if(p.data.payload!==undefined)update.payload=p.data.payload;const {data,error}=await db.from("workspace_records").update(update).eq("id",p.data.recordId).eq("workspace_id",p.data.workspaceId).select("id,workspace_id,record_type,title,status,payload,created_by,created_at,updated_at").maybeSingle();if(error)return fail("Unable to update record.",503);if(!data)return fail("Record not found in this workspace.",404);return NextResponse.json({record:data},{headers:{"Cache-Control":"no-store",Vary:"Cookie"}})}catch{return fail("Unable to update record.",503)}
}
const deleteSchema=z.object({workspaceId:z.string().uuid(),recordId:z.string().uuid()}).strict();
export async function DELETE(request:Request){
 let body:unknown;try{body=await request.json()}catch{return fail("Request body must be valid JSON.",400)}
 const p=deleteSchema.safeParse(body);if(!p.success)return fail("Provide a valid workspace and record ID.",400);
 const a=await requireWorkspaceAccess(p.data.workspaceId,["owner","admin"]);if(!a.ok)return fail(a.error,a.status);
 try{const db=await createClient();const {error,count}=await db.from("workspace_records").delete({count:"exact"}).eq("id",p.data.recordId).eq("workspace_id",p.data.workspaceId);if(error)return fail("Unable to delete record.",503);if(!count)return fail("Record not found in this workspace.",404);return NextResponse.json({success:true},{headers:{"Cache-Control":"no-store",Vary:"Cookie"}})}catch{return fail("Unable to delete workspace record.",503)}
}
