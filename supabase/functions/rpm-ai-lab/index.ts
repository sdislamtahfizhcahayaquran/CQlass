import { createClient } from "https://esm.sh/@supabase/supabase-js@2.57.4";
import { MODEL, ENDPOINT, isAdmin, validateInput, prompt, responseFormat, parseResponse, mock } from "./lab.mjs";
const origin="https://sdislamtahfizhcahayaquran.github.io";
const C={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization,apikey,content-type,x-session-token,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS","Cache-Control":"no-store"};
const j=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{...C,"Content-Type":"application/json; charset=utf-8"}});
const fail=(error:string,status=400)=>j({success:false,error},status);
async function hash(s:string){return [...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("")}
function db(){
 const raw=Deno.env.get("SUPABASE_SECRET_KEYS");
 const key=(raw?JSON.parse(raw).default:null)||Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||Deno.env.get("SUPABASE_SECRET_KEY");
 if(!key)throw Error("missing_db_key");
 return createClient(Deno.env.get("SUPABASE_URL")!,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
async function allowed(s:any,r:Request){
 const tok=r.headers.get("x-session-token")||"";if(!tok||tok.length>512)return false;
 const ss=await s.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash",await hash(tok)).maybeSingle();
 if(ss.error||!ss.data||ss.data.revoked_at||!(Date.parse(ss.data.expires_at)>Date.now()))return false;
 const a=await s.from("user_accounts").select("id,status").eq("id",ss.data.user_account_id).maybeSingle();
 if(a.error||!a.data)return false;
 const roles=await s.from("user_account_roles").select("role_code,role,is_active").eq("user_account_id",a.data.id).eq("is_active",true);
 return !roles.error&&isAdmin(a.data,roles.data);
}
async function objectives(s:any,b:any){
 const grade=Number(b.grade),sem=Number(b.semester_no);
 if(!Number.isInteger(grade)||grade<1||grade>6||![1,2].includes(sem))return fail("invalid_filter");
 const y=await s.from("academic_years").select("id,name").eq("is_active",true).order("start_date",{ascending:false}).limit(1).maybeSingle();
 const u=await s.from("school_units").select("id").eq("code","SD").maybeSingle();
 if(y.error||u.error||!y.data||!u.data)return fail("academic_context_unavailable",503);
 const sub=await s.from("subjects").select("id,name,code").eq("school_unit_id",u.data.id).eq("grade_level",grade).eq("is_active",true).limit(100);
 if(sub.error)return fail("curriculum_unavailable",503);
 const ids=(sub.data||[]).map((x:any)=>x.id);
 if(!ids.length)return j({success:true,items:[],year:y.data.name});
 const r=await s.from("learning_objectives").select("id,subject_id,description,topic,sort_order").eq("academic_year_id",y.data.id).eq("semester_no",sem).eq("grade_level",grade).eq("is_active",true).in("subject_id",ids).order("sort_order").limit(500);
 if(r.error)return fail("curriculum_unavailable",503);
 return j({success:true,year:y.data.name,items:(r.data||[]).map((x:any)=>({...x,subject:sub.data.find((z:any)=>z.id===x.subject_id)?.name}))});
}
Deno.serve(async r=>{
 if(r.method==="OPTIONS")return new Response(null,{status:204,headers:C});
 if(r.method!=="POST")return fail("method_not_allowed",405);
 try{
 const s=db(); if(!await allowed(s,r))return fail("admin_only",403);
 const raw=await r.text();if(raw.length>20000)return fail("request_too_large",413);
 let b:any;try{b=JSON.parse(raw)}catch{return fail("invalid_json")}
 if(!b||typeof b!=="object")return fail("invalid_json");
 const key=Deno.env.get("OPENROUTER_API_KEY")?.trim();
 const paused=Deno.env.get("RPM_AI_LAB_LIVE_ENABLED")?.trim().toLowerCase()==="false";
 if(b.action==="status")return j({success:true,model:MODEL,supports_options:true,live:!!key&&!paused,reason:paused?"live_disabled":!key?"secret_missing":null});
 if(b.action==="objectives")return await objectives(s,b);
 if(b.action==="mock")return j({success:true,mode:"simulation",output:mock(),usage:{requests:0,input_tokens:0,output_tokens:0}});
 if(b.action!=="generate")return fail("unknown_action");
 if(paused)return fail("live_disabled",403);
 if(!key)return fail("secret_missing",503);
 let v;try{v=validateInput(b)}catch(e){return fail((e as Error).message)}
 if(b.confirm_simulated_data!==true)return fail("simulation_confirmation_required");
 const started=Date.now();
 const upstream=await fetch(ENDPOINT,{method:"POST",headers:{Authorization:"Bearer "+key,"Content-Type":"application/json"},body:JSON.stringify({model:MODEL,max_tokens:v.extras.length?12288:4096,provider:{require_parameters:true},response_format:responseFormat(v.extras),messages:[{role:"user",content:prompt(v)}]}),signal:AbortSignal.timeout(100000)});
 if(!upstream.ok)return j({success:false,error:"provider_http_"+upstream.status,usage:{requests:1},duration_ms:Date.now()-started},502);
 const d=await upstream.json();
 const usage={requests:1,input_tokens:Number(d.usage?.prompt_tokens)||0,output_tokens:Number(d.usage?.completion_tokens)||0,cache_read_input_tokens:Number(d.usage?.prompt_tokens_details?.cached_tokens)||0};
 try{return j({success:true,mode:"live",model:MODEL,output:parseResponse(d,v.extras),usage,duration_ms:Date.now()-started})}catch(e){const error=(e as Error).message==="output_truncated"?"output_truncated":"invalid_output_format";return j({success:false,error,usage,duration_ms:Date.now()-started},502)}
 }catch{return fail("lab_unavailable",503)}
});
