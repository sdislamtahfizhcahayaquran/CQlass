import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
import {runInNewContext} from 'node:vm';
import * as lab from '../supabase/functions/rpm-ai-lab/lab.mjs';

const source=readFileSync(new URL('../supabase/functions/rpm-ai-lab/index.ts',import.meta.url),'utf8');
const script=stripTypeScriptTypes(source.replace(/^import .*;\s*$/gm,''));
const authorized={user_sessions:{user_account_id:'admin-id',expires_at:'2099-01-01T00:00:00Z',revoked_at:null},user_accounts:{id:'admin-id',status:'aktif'},user_account_roles:[{role_code:'admin',is_active:true}],school_units:{id:'sd'},academic_years:{id:'year',name:'Sim 2026/27'},subjects:[{id:'math',name:'Matematika'}],learning_objectives:[{id:'tp',subject_id:'math',description:'Membaca diagram',topic:'Diagram',sort_order:1}]};
function fixture({rows={},errors=[],env={},upstream}={}){
 let handler,providerCalls=0;
 const calls=[];
 const data={...authorized,...rows};
 function client(){return {from(table){calls.push(['from',table]);const query={
 select(v){calls.push(['select',table,v]);return this},eq(k,v){calls.push(['eq',table,k,v]);return this},in(k,v){calls.push(['in',table,k,v]);return this},order(){return this},limit(){return this},
 maybeSingle(){return Promise.resolve({data:errors.includes(table)?null:data[table],error:errors.includes(table)?{}:null})},
 then(resolve,reject){return Promise.resolve({data:errors.includes(table)?null:data[table],error:errors.includes(table)?{}:null}).then(resolve,reject)}
 };return query}}}
 const context={...lab,createClient:client,Deno:{env:{get:k=>({SUPABASE_URL:'https://mock.invalid',SUPABASE_SERVICE_ROLE_KEY:'mock-secret',...env})[k]},serve:fn=>{handler=fn}},fetch:async(...args)=>{providerCalls++;if(!upstream)throw Error('provider call not expected');return upstream(...args)},crypto,TextEncoder,Request,Response,AbortSignal,Date};
 runInNewContext(script,context);
 return {calls,providerCalls:()=>providerCalls,request:async(body,token='test-session')=>{const r=await handler(new Request('https://mock.invalid',{method:'POST',headers:token?{'x-session-token':token}:{},body:JSON.stringify(body)}));return {status:r.status,body:await r.json()}}};
}
test('endpoint denies missing session before hitting database queries',async()=>{const f=fixture();assert.equal((await f.request({action:'mock'},'')).status,403);assert.equal(f.calls.length,0)});
test('endpoint denies guru, inactive admin, expired or revoked session, and role lookup errors',async()=>{for(const opts of [{rows:{user_account_roles:[{role_code:'guru',is_active:true}]}},{rows:{user_accounts:{id:'admin-id',status:'nonaktif'}}},{rows:{user_sessions:{...authorized.user_sessions,expires_at:'2000-01-01'}}},{rows:{user_sessions:{...authorized.user_sessions,revoked_at:'2026-01-01'}}},{errors:['user_account_roles']},{rows:{user_account_roles:[{role_code:'admin',is_active:false}]}}]){const f=fixture(opts);assert.equal((await f.request({action:'mock'})).status,403);assert.equal(f.providerCalls(),0)}});
test('admin status and mock work without secret or provider calls',async()=>{const f=fixture();const status=await f.request({action:'status'});assert.equal(status.status,200);assert.equal(status.body.live,false);const mock=await f.request({action:'mock'});assert.equal(mock.status,200);assert.equal(mock.body.output.slides.length,15);assert.equal(mock.body.output.quiz.length,5);assert.equal(mock.body.usage.requests,0);assert.equal(f.providerCalls(),0)});
test('live generation disabled even if secret exists',async()=>{const f=fixture({env:{OLAGON_API_KEY:'mock-olagon'}});const result=await f.request({action:'generate'});assert.equal(result.status,403);assert.equal(result.body.error,'live_disabled');assert.equal(f.providerCalls(),0)});
test('TP lookup uses selected semester as read-only filter',async()=>{const f=fixture();const r=await f.request({action:'objectives',grade:4,semester_no:2});assert.equal(r.status,200);assert.equal(r.body.items[0].subject,'Matematika');assert.ok(f.calls.some(x=>x[0]==='eq'&&x[1]==='learning_objectives'&&x[2]==='semester_no'&&x[3]===2));assert.equal(f.providerCalls(),0)});
test('live flag and key alone do not permit sending unconfirmed data',async()=>{const f=fixture({env:{OLAGON_API_KEY:'mock-key',RPM_AI_LAB_LIVE_ENABLED:'true'}});const r=await f.request({action:'generate',grade:4,subject:'Matematika',topic:'Diagram',lp:'Sim',tp:'Sim',atp:'Sim',conditions:'Fiktif'});assert.equal(r.status,400);assert.equal(r.body.error,'simulation_confirmation_required');assert.equal(f.providerCalls(),0)});
test('confirmed simulated request uses only fixed provider endpoint and validated structured result',async()=>{const f=fixture({env:{OLAGON_API_KEY:'mock-key',RPM_AI_LAB_LIVE_ENABLED:'true'},upstream:async(url,opt)=>{assert.equal(url,lab.ENDPOINT);assert.equal(opt.headers.Authorization,'Bearer mock-key');assert.equal(JSON.parse(opt.body).model,lab.MODEL);return new Response(JSON.stringify({content:[{type:'text',text:JSON.stringify(lab.mock())}],usage:{input_tokens:100,output_tokens:200}}))}});const r=await f.request({action:'generate',grade:4,subject:'Matematika',topic:'Diagram',lp:'Sim',tp:'Sim',atp:'Sim',conditions:'Fiktif',confirm_simulated_data:true});assert.equal(r.status,200);assert.equal(r.body.usage.requests,1);assert.equal(r.body.usage.input_tokens,100);assert.equal(f.providerCalls(),1)});
