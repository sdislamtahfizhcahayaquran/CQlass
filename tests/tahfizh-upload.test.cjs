// Upload Data Tahfizh: route /admin-academic-period/tahfizh-monthly (mocked Supabase), Excel parsing + name matching
// in tahfizh-upload.js, and Bintang Tahfizh in the semester rapor from the uploaded %. No production requests.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module');
let roles=[],username='guru1',saved=[];
const data={
 user_sessions:{user_account_id:'u',expires_at:'2099-01-01',revoked_at:null},
 user_accounts:{id:'u',teacher_id:'t',username:'',status:'active'},
 academic_years:{id:'year',name:'2026/2027'},semesters:{semester_no:1},
 classes:[{id:'c2',name:'2A Banin',grade_level:2},{id:'c6',name:'6 Banat',grade_level:6}],
 student_enrollments:[{class_id:'c2',student_id:'s1'},{class_id:'c2',student_id:'s2'},{class_id:'c6',student_id:'s3'},{class_id:'c6',student_id:'s4'}],
 students:[{id:'s1',nis:'1',full_name:'Muhammad Ibrahim',status:'AKTIF'},{id:'s2',nis:'2',full_name:'Fayruz Ad Daylami Al Tama',status:'AKTIF'},{id:'s3',nis:'3',full_name:'Maryam',status:'AKTIF'},{id:'s4',nis:'4',full_name:'Lulus Dulu',status:'LULUS'}],
};
const sb={from(table){const q={_f:{}};for(const k of ['select','order','not','limit','in','range'])q[k]=()=>q;q.eq=(k,v)=>{q._f[k]=v;return q};
 q.upsert=async(r,o)=>{assert.equal(o.onConflict,'student_id,academic_year_id,month_no');for(const x of r){const i=saved.findIndex(y=>y.student_id===x.student_id&&y.month_no===x.month_no);if(i<0)saved.push(x);else saved[i]=x}return{error:null}};
 q.maybeSingle=q.single=async()=>res(true);q.then=(a,b)=>Promise.resolve(res(false)).then(a,b);
 function res(single){
  if(table==='tahfizh_monthly_uploads')return{error:null,data:saved};
  if(table==='user_roles')return{error:null,data:roles.map(r=>({role_code:r}))};
  if(table==='user_account_roles')return{error:null,data:[]};
  let d=table==='user_accounts'?{...data.user_accounts,username}:data[table];
  if(single&&Array.isArray(d))d=d[0]||null;return{error:null,data:d}}
 return q}};
const src=fs.readFileSync('supabase/functions/admin-academic-period/tahfizh-monthly.ts','utf8').replace(/^import .*;$/gm,'').replace(/export (async )?function/g,'$1function').replace(/export const/g,'const');
const ctx={createClient:()=>sb,Deno:{env:{get:()=>'mock'}},Response,Request,TextEncoder,crypto:require('node:crypto').webcrypto,console:{error(){},log(){}}};vm.createContext(ctx);vm.runInContext(stripTypeScriptTypes(src),ctx);
const call=async(b,token=true)=>{const r=await ctx.handleTahfizhMonthly(new Request('https://x.invalid/tahfizh-monthly',{method:'POST',headers:token?{'x-session-token':'t'}:{},body:JSON.stringify(b)}));return{status:r.status,body:await r.json()}};

// Frontend helpers.
const fctx={window:{},document:{getElementById:()=>null,addEventListener(){}},console};vm.createContext(fctx);vm.runInContext(fs.readFileSync('tahfizh-upload.js','utf8'),fctx);
const T0=fctx.window.cqTahfizhUpload,J=v=>JSON.parse(JSON.stringify(v));const T={...T0,parseRows:r=>J(T0.parseRows(r)),matchRecords:(a,b)=>J(T0.matchRecords(a,b))};

(async()=>{
 assert.equal((await call({},false)).status,401);
 assert.equal((await call({})).status,403,'guru biasa ditolak');
 for(const r of ['guru_partner','partner','guru','walas','kabid_akademik']){roles=[r];assert.equal((await call({})).status,403,r+' tidak boleh upload (hanya Kabid Qur\'an)')}
 roles=['kabid_quran'];
 let x=await call({});assert.equal(x.status,200);
 assert.deepEqual(x.body.classes.map(c=>[c.name,c.students.map(s=>s.name)]),[['2A Banin',['Fayruz Ad Daylami Al Tama','Muhammad Ibrahim']],['6 Banat',['Maryam']]],'siswa lulus tidak masuk daftar');

 // Excel parsing: header row + two month blocks; TK row skipped.
 const head=['No','Jenjang','Kelas','Rombel','Nama Siswa','Musyrif','Target Kelas','Capaian Awal','Target LP','Status Awal','Status Prediksi','Pencapaian Juz Awal','Kuadran',
  'Target Okt','Surah Okt','Capaian Okt','Total Okt','Zona Okt','% Pencapaian Okt/LP','Status Okt','Juz Okt','Kuadran Okt',
  'Target Nov','Surah Nov','Capaian Nov','Total Nov','Zona Nov','% Pencapaian Nov/LP','Status Nov','Juz Nov','Kuadran Nov'];
 const row=(j,r,n,o,v)=>[1,j,'',r,n,'Ust. A',600,0,300,'','','','',50,'An-Naba : 1',40,200,'Zona Kuning',o,'Tercapai','1 Juz','K1',50,'Al-Mulk : 3',60,260,'Zona Hijau',v,'Melampaui','1,5 Juz','K2'];
 const rows=[['Rekap'],head,row('SD','Banin 2A','M. IBRAHIM',0.9,1.25),row('SD','Banin 2A','Fayruz Addaylamy',0.5,0.8),row('SD','Banat 6','Maryam M',0.7,1.01),row('TK','TK A','Anak TK',1,1)];
 const p=T.parseRows(rows);
 assert.deepEqual(p.months.map(m=>[m.month_no,m.count]),[[10,3],[11,3]]);assert.equal(p.skipped,1);
 assert.deepEqual(p.records[0].m[11],{persen:1.25,target_bulan:50,surah:'Al-Mulk : 3',capaian_bulan:60,total_capaian:260,zona:'Zona Hijau',status:'Melampaui',juz:'1,5 Juz',kuadran:'K2'});
 assert.equal(T.classKey('Banin 2A'),T.classKey('2A Banin'));assert.equal(T.classKey('Banat 6'),'6|banat');
 const m=T.matchRecords(p.records,x.body.classes);
 assert.deepEqual(m.map(r=>[r.how,r.student_id]),[['exact','s1'],['mirip','s2'],['mirip','s3']],'M. = Muhammad; sisa satu-satu dipasangkan sebagai mirip');
 assert.throws(()=>T.parseRows([['a','b']]),/Nama Siswa/);

 // Save.
 const ok={action:'save',academic_year_id:'year',month_no:11,source_file:'Data_November.xlsx',rows:[{student_id:'s1',persen:1.25,surah:'Al-Mulk : 3',total_capaian:260},{student_id:'s3',persen:'1,01'}]};
 assert.equal((await call({...ok,academic_year_id:'old'})).status,409);
 assert.equal((await call({...ok,month_no:13})).status,400);
 assert.equal((await call({...ok,rows:[{student_id:'s4',persen:1}]})).status,400,'siswa lulus ditolak');
 assert.equal((await call({...ok,rows:[{student_id:'s1'},{student_id:'s1'}]})).status,400,'dobel ditolak');
 assert.equal((await call({...ok,rows:[{student_id:'s1',persen:'abc'}]})).status,400);
 assert.equal(saved.length,0);
 x=await call(ok);assert.equal(x.status,200);assert.equal(x.body.saved,2);
 assert.deepEqual(saved.map(r=>[r.student_id,r.class_id,r.semester_no,r.month_no,r.persen,r.uploaded_by]),[['s1','c2',1,11,1.25,'u'],['s3','c6',1,11,1.01,'u']]);
 assert.deepEqual(x.body.months.map(m=>[m.month_no,m.students,m.over100]),[[11,2,2]]);
 x=await call({...ok,rows:[{student_id:'s1',persen:0.95}]});assert.equal(saved.length,2,'upload ulang bulan yang sama mengganti, bukan menambah');assert.equal(saved[0].persen,0.95);
 assert.equal(vm.runInContext('semesterOfMonth(11)',ctx),1);assert.equal(vm.runInContext('semesterOfMonth(3)',ctx),2);

 // Server rapor data + print: Bintang Tahfizh dari % upload terakhir.
 const sr=fs.readFileSync('supabase/functions/admin-academic-period/semester-report.ts','utf8');
 assert.match(sr,/tahfizh_monthly_uploads/);assert.match(sr,/tahfizh_month:tm\.get\(s\.id\)\|\|null/);
 const pr=fs.readFileSync('semester-report-print.js','utf8');
 assert.match(pr,/tahfizhMonth:sp\.student\?\.tahfizh_month\|\|null/);
 assert.match(pr,/ctx\.stars=\{\.\.\.ctx\.stars,tahfizh:!!ctx\.tahfizhKet\}/);
 {const ts=new Function(pr.match(/const TAHFIZH_KET=[\s\S]*?\nfunction tahfizhStar.*\n/)[0]+';return[tahfizhStar,TAHFIZH_KET]')();
  assert.equal(ts[1][ts[0]({top10:true})].id,'Melampaui Target Hafalan');assert.equal(ts[1][ts[0]({top_hafalan:true})].id,'Capaian Hafalan Istimewa');
  assert.equal(ts[1][ts[0]({top10:true,top_hafalan:true})].id,'Melampaui Target & Capaian Hafalan Istimewa');assert.equal(ts[0]({top10:false}),'');assert.equal(ts[0](null),'');}
 // Peringkat 10 terbaik satu angkatan (tahfizhRank di semester-report.ts).
 {const fn=sr.match(/function tahfizhRank[\s\S]*?\n return tm\}/)[0].replace(/:any\[\]|:any|:number|<string,any>/g,'');
  const rank=new Function('text',fn+';return tahfizhRank')(v=>String(v??''));
  const rows=[];for(let i=0;i<14;i++)rows.push({student_id:'s'+i,month_no:11,persen:3-i*0.15});
  rows.push({student_id:'t9',month_no:11,persen:3-9*0.15});           // kembar dengan peringkat 10
  rows.push({student_id:'old',month_no:10,persen:9});                 // hanya data Oktober: tidak ikut peringkat
  rows.push({student_id:'s0',month_no:10,persen:0.5});                // bulan lama siswa s0 diabaikan
  const tm=rank(rows),top=[...tm].filter(([,v])=>v.top10).map(([k])=>k).sort();
  assert.deepEqual(top,['s0','s1','s2','s3','s4','s5','s6','s7','s8','s9','t9'].sort(),'10 terbaik + kembar di batas');
  assert.equal(tm.get('s10').rank,12);assert.equal(tm.get('old').top10,false);assert.equal(tm.get('s0').persen,3);assert.equal(tm.get('s0').grade_size,15);
  const low=rank([{student_id:'a',month_no:11,persen:0.9},{student_id:'b',month_no:11,persen:1}]);
  assert.equal(low.get('a').top10,false);assert.equal(low.get('b').top10,false,'peringkat atas tapi tidak lebih dari 100%');
  // Jalur hafalan: 10 total terbanyak bulan terakhir, tanpa syarat %, kembar di batas ikut.
  const hr=[];for(let i=0;i<14;i++)hr.push({student_id:'h'+i,month_no:11,persen:i/20,total_capaian:1000-i*10});
  hr.push({student_id:'k9',month_no:11,persen:0,total_capaian:910},{student_id:'lama',month_no:10,persen:9,total_capaian:9999},{student_id:'nol',month_no:11,persen:null,total_capaian:null});
  const hm=rank(hr);assert.deepEqual([...hm].filter(([,v])=>v.top_hafalan).map(([k])=>k).sort(),['h0','h1','h2','h3','h4','h5','h6','h7','h8','h9','k9'].sort());
  assert.equal(hm.get('h0').persen,0);assert.equal(hm.get('h0').top10,false);
  const z=rank([{student_id:'a',month_no:11,persen:0,total_capaian:0}]);assert.equal(z.get('a').top_hafalan,false,'hafalan 0 tidak dapat');}
 const idx=fs.readFileSync('index.html','utf8');assert.match(idx,/tahfizh-upload\.js\?v=/);
 console.log('tahfizh-upload tests passed');
})().catch(e=>{console.error(e);process.exit(1)});
