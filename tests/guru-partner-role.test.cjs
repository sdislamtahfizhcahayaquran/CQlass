// Guru partner / guru tahfizh: menu Tahfizh (Nilai PTS) tetap muncul walau auth-user mengirim role 'guru_partner' atau 'tahfizh'.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('guru-partner.js','utf8');
async function login(role,bootRole='partner'){
 const ctx={console:{warn(){},log(){}},setTimeout:(f)=>{f();return 0},clearTimeout(){},
  SUPABASE_URL:'https://x.invalid',SUPABASE_PUBLISHABLE_KEY:'k',getAuthToken:()=>'t',renderAbsensi(){},showToast(){},
  DASHBOARD_MODULE:{roles:['guru'],render(){}},MODULE_GROUPS:[],renderSidebar(){},setActiveModule(){},activeModule:'',openGroupId:null,
  document:{getElementById:()=>null,head:{appendChild(){}},createElement:()=>({}),addEventListener(){}},
  fetch:async()=>({ok:true,json:async()=>bootRole?{success:true,role:bootRole,classes:[{id:'c',name:'6 Banat'}]}:{success:false,error:'not_partner'}})};
 ctx.window=ctx;ctx.enterApp=function(){};ctx.currentUser={role,roles:[role]};
 vm.createContext(ctx);vm.runInContext(src,ctx);
 ctx.window.enterApp();await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 return ctx}
(async()=>{
 for(const r of ['guru','guru_partner','tahfizh']){const c=await login(r);assert.equal(c.currentUser.role,'partner',r+' -> mode partner');assert(c.MODULE_GROUPS.some(g=>g.id==='partner-tasks'),r+' dapat menu Tahfizh')}
 assert.equal((await login('walas')).currentUser.role,'walas','walas tidak diubah');
 assert.equal((await login('guru_partner',null)).currentUser.role,'guru_partner','tanpa halaqah tetap guru_partner');
 console.log('guru-partner role tests passed');
})().catch(e=>{console.error(e);process.exit(1)});
