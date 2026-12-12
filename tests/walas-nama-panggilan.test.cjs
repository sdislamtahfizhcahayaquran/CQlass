// Data Siswa Kelasku (walas): daftar + kartu pop-up, hanya Nama Panggilan yang bisa diubah. Server di-mock, tanpa request ke produksi.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module'),{JSDOM}=require('jsdom');

// ---------- Server (mocked Supabase) ----------
let homeroom=true,enrolled=new Set(['st1','st2']);const profiles={st1:{siswa:{nama_panggilan:'Budi',tempat_lahir:'depok',tanggal_lahir:'2016-05-02'},ayah:{nama:'Pak A',no_hp:'0811'}},st2:{}};const upserts=[];
const sb={from(table){const q={f:{}};for(const k of ['select','order','limit','match','is','range'])q[k]=()=>q;q.eq=(k,v)=>{q.f[k]=v;return q};q.in=(k,v)=>{q.f[k+'_in']=v;return q};
 q.upsert=r=>{upserts.push(r);profiles[r.student_id]=r.data;q.w=true;return q};
 const res=single=>{if(q.w)return{error:null,data:null};let d=({
  user_sessions:{user_account_id:'u',expires_at:'2099-01-01',revoked_at:null},user_accounts:{id:'u',teacher_id:'t',username:'walas1',status:'active'},user_account_roles:[{role_code:'walas'}],
  school_units:{id:'unit'},academic_years:{id:'y',name:'2026/2027'},semesters:{semester_no:1},
  report_class_assignments:homeroom?[{class_id:'c1'}]:[],classes:[{id:'c1',name:'4A'}],
  student_enrollments:table==='student_enrollments'?(q.f.student_id?(enrolled.has(q.f.student_id)?[{student_id:q.f.student_id}]:[]):[...enrolled].map(s=>({student_id:s}))):null,
  students:[{id:'st1',nis:'101',nisn:'0011',full_name:'Budi Santoso'},{id:'st2',nis:'102',nisn:'',full_name:'Ani Lestari'}],
  student_profiles:q.f.student_id?{data:profiles[q.f.student_id]||null}:Object.entries(profiles).map(([k,v])=>({student_id:k,data:v}))})[table];
  if(single&&Array.isArray(d))d=d[0]||null;return{error:null,data:d}};
 q.maybeSingle=q.single=async()=>res(true);q.then=(a,b)=>Promise.resolve(res(false)).then(a,b);return q}};
const src=fs.readFileSync('supabase/functions/admin-academic-period/student-profiles.ts','utf8').replace(/^import .*;$/gm,'').replace(/export (async )?function/g,'$1function');
const ctx={createClient:()=>sb,Deno:{env:{get:()=>'mock'}},Response,Request,URL,TextEncoder,crypto:require('node:crypto').webcrypto,structuredClone,console:{error(){},log:console.log}};vm.createContext(ctx);vm.runInContext(stripTypeScriptTypes(src),ctx);
const call=b=>ctx.handleStudentProfiles(new Request('https://t.invalid/',{method:'POST',headers:{'x-session-token':'x'},body:JSON.stringify(b)})).then(async r=>({status:r.status,...await r.json()}));

(async()=>{
 let d=await call({action:'walas_class'});const c=d.classes[0],b=c.students.find(s=>s.id==='st1');
 assert.equal(b.panggilan,'Budi');assert.equal(b.ttl,'Depok, 02 Mei 2016');assert.equal(b.ayah,'Pak A');assert.equal(b.alamat,undefined,'alamat tidak dikirim ke walas');
 d=await call({action:'walas_nickname_save',student_id:'st2',nama_panggilan:'  Ani  '});assert.equal(d.success,true);assert.equal(profiles.st2.siswa.nama_panggilan,'Ani');
 assert.equal(profiles.st2._edits['siswa.nama_panggilan'].by,'walas');assert.deepEqual(Object.keys(upserts.at(-1)).sort(),['data','student_id','updated_at','updated_by'],'pas foto tidak tersentuh');
 d=await call({action:'walas_nickname_save',student_id:'st1',nama_panggilan:''});assert.equal(d.success,true);assert.equal(profiles.st1.siswa.nama_panggilan,undefined);assert.equal(profiles.st1.siswa.tempat_lahir,'depok','isian lain tetap');
 d=await call({action:'walas_nickname_save',student_id:'st1',nama_panggilan:'<b>x</b>'});assert.equal(d.status,400);
 d=await call({action:'walas_nickname_save',student_id:'st1',nama_panggilan:'x'.repeat(41)});assert.equal(d.status,400);
 assert.equal((await call({action:'walas_nickname_save',student_id:'st1',nama_panggilan:"Ma'ruf"})).success,true);
 d=await call({action:'walas_nickname_save',student_id:'luar',nama_panggilan:'Z'});assert.equal(d.status,403,'siswa kelas lain ditolak');
 homeroom=false;d=await call({action:'walas_nickname_save',student_id:'st1',nama_panggilan:'Z'});assert.equal(d.status,403,'bukan walas ditolak');homeroom=true;
 d=await call({action:'profile_save',student_id:'st1',changes:{'siswa.nama_siswa':'X'}});assert.equal(d.status,403,'walas tetap tidak bisa mengubah isian lain');

 // ---------- UI ----------
 const dom=new JSDOM('<div id="sidebar"></div><div id="content"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,doc=w.document;
 const data={success:true,academic_year:'2026/2027',semester_no:1,classes:[{id:'c1',name:'4A',students:[{id:'st1',nis:'101',nisn:'0011',nama:'Budi Santoso',panggilan:'Budi',ttl:'Depok, 02 Mei 2016',ayah:'Pak A',ibu:'',telp_ayah:'0811'},{id:'st2',nis:'102',nisn:'',nama:'Ani Lestari',panggilan:'',ttl:''}]}]};
 const sent=[];w.fetch=async(u,o)=>{const b=JSON.parse(o.body);sent.push(b);const r=b.action==='walas_class'?data:{success:true,nama_panggilan:b.nama_panggilan};return{ok:true,json:async()=>r}};
 w.eval('var currentUser={role:"walas"},activeModule="";function getAuthToken(){return"t"}');w.eval(fs.readFileSync('student-data-roles.js','utf8'));
 const item=doc.querySelector('[data-cq-student-data="walas"]');assert.equal(item.textContent,'Data Siswa Kelasku');item.onclick();await new Promise(r=>setTimeout(r,20));
 const heads=[...doc.querySelectorAll('.wds-table th')].map(t=>t.textContent);assert.deepEqual(heads,['No','NIS','Nama Siswa','Nama Panggilan','']);
 assert.match(doc.querySelector('.wds-sub').textContent,/1 belum punya nama panggilan/);assert.equal(doc.querySelectorAll('.wds-chip').length,1);
 w.cqWdsOpen('st1');let m=doc.querySelector('.wds-modal');assert(m,'pop-up muncul');
 const labels=[...m.querySelectorAll('.wds-k')].map(x=>x.textContent);assert.deepEqual(labels,['NIS','NISN','Nama Lengkap','Tempat, Tanggal Lahir','Nama Ayah','Nama Ibu','No. Telepon']);
 assert.equal(m.querySelectorAll('input').length,1,'hanya Nama Panggilan yang bisa diisi');assert.equal(doc.getElementById('wds-nick-in').value,'Budi');assert.match(m.textContent,/Depok, 02 Mei 2016/);
 doc.getElementById('wds-nick-in').value='  Ubay ';await w.cqWdsSaveNick();
 assert.deepEqual(sent.at(-1),{action:'walas_nickname_save',student_id:'st1',nama_panggilan:'Ubay'});assert.match(doc.querySelector('.wds-msg').textContent,/Tersimpan/);
 assert.match(doc.querySelector('.wds-hint').textContent,/Ananda Ubay/);
 w.cqWdsClose();assert(!doc.querySelector('.wds-modal'),'pop-up tertutup');assert(doc.querySelector('.wds-table').textContent.includes('Ubay'),'daftar ikut berubah');
 w.cqWdsOpen('st1');doc.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(!doc.querySelector('.wds-modal'),'Esc menutup pop-up');
 w.cqWdsSearch('ani');await new Promise(r=>setTimeout(r,250));assert.equal(doc.querySelectorAll('.wds-row').length,1);
 console.log('PASS walas Data Siswa Kelasku: pop-up kartu (NIS, NISN, nama, TTL, orang tua, telepon), hanya Nama Panggilan bisa diubah, hanya siswa kelasnya, validasi, isian lain & pas foto tetap.');
 dom.window.close();
})().catch(e=>{console.error(e);process.exit(1)});
