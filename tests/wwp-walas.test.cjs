// WWP diisi walas: satu nilai per siswa untuk semua mapel. Server (Supabase palsu), tab WWP walas, kolom WWP guru terkunci.
// Tanpa request ke produksi.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),{stripTypeScriptTypes}=require('node:module'),{JSDOM}=require('jsdom');
const strip=f=>stripTypeScriptTypes(fs.readFileSync(f,'utf8').replace(/^import .*;?$/gm,'').replace(/export (async )?function/g,'$1function'),{mode:'transform'});
// Supabase palsu: data per tabel, filter diabaikan kecuali 'in' untuk student_id; mencatat rpc.
function fakeDb(tables,log={rpc:[],writes:[]}){return{log,rpc:async(name,args)=>{log.rpc.push({name,args});return name==='check_input_access_v1'?{data:{allowed:true},error:null}:{data:(args.p_items||[]).length,error:null}},
 from(table){const q={_t:table};for(const k of ['select','eq','is','order','limit','match','not','gte','lte','lt','gt'])q[k]=()=>q;q.in=()=>q;q.range=(a,b)=>{q._r=[a,b];return q};
  q.update=r=>{q._w={type:'update',r};return q};q.insert=r=>{q._w={type:'insert',r};return q};q.upsert=r=>{q._w={type:'upsert',r};return q};
  const res=single=>{if(q._w){log.writes.push({table,...q._w});const r=q._w.r;if(table==='semester_report_entries'){const i=tables.semester_report_entries.findIndex(e=>e.student_id===r.student_id);if(i>=0)tables.semester_report_entries[i]={...tables.semester_report_entries[i],...r};else tables.semester_report_entries.push({...r})}return{error:null,data:{student_id:r.student_id}}}
   let d=typeof tables[table]==='function'?tables[table](single):tables[table];if(d===undefined)d=[];if(Array.isArray(d)&&q._r)d=d.slice(q._r[0],q._r[1]+1);if(single&&Array.isArray(d))d=d[0]||null;return{error:null,data:d}};
  q.maybeSingle=q.single=async()=>res(true);q.then=(a,b)=>Promise.resolve(res(false)).then(a,b);return q}}}
(async()=>{
 // ---------- 1) Rapor semester: walas menyimpan WWP; rapor memakai WWP walas untuk semua mapel ----------
 const entries=[];const scores=[];const add=(st,sub,type,score,lo=null)=>scores.push({student_id:st,subject_id:sub,learning_objective_id:lo,score,assessment_type:type});
 for(const st of ['st1','st2']){add(st,'s-mtk','TUGAS_1',80);add(st,'s-mtk','TP',80,'o1');add(st,'s-mtk','WWP',60);add(st,'s-mtk','ASAS',80);add(st,'s-ipa','TUGAS_1',80);add(st,'s-ipa','TP',80,'o2');add(st,'s-ipa','WWP',70);add(st,'s-ipa','ASAS',80)}
 const T1={user_sessions:{user_account_id:'u',expires_at:'2099-01-01',revoked_at:null},user_accounts:{id:'u',teacher_id:'t',username:'walas',status:'aktif'},user_roles:[],
  academic_years:{id:'year',name:'2026/2027',is_active:true},semesters:{semester_no:1,is_active:true},report_class_assignments:[{class_id:'class'}],
  classes:single=>single?{id:'class',name:'4A',grade_level:4}:[{id:'class',name:'4A'}],student_enrollments:[{student_id:'st1'},{student_id:'st2'}],
  students:[{id:'st1',nis:'1',full_name:'Ani',status:'AKTIF'},{id:'st2',nis:'2',full_name:'Budi',status:'AKTIF'}],
  subjects:[{id:'s-mtk',code:'MTK',name:'Matematika',sort_order:1},{id:'s-ipa',code:'IPA',name:'Sains',sort_order:2}],
  learning_objectives:[{id:'o1',subject_id:'s-mtk',description:'Bilangan',sort_order:1},{id:'o2',subject_id:'s-ipa',description:'Energi',sort_order:1}],
  academic_scores:scores,semester_report_entries:entries,pramuka_assessments:[],academic_year_settings:null};
 const c1={createClient:()=>fakeDb(T1),Deno:{env:{get:()=>'mock'}},Response,Request,URL,TextEncoder,crypto:require('node:crypto').webcrypto,console:{error(){},log(){}}};vm.createContext(c1);
 vm.runInContext(strip('supabase/functions/admin-academic-period/semester-report.ts'),c1);
 const sr=b=>c1.handleSemesterReport(new Request('https://x/semester-report',{method:'POST',headers:{'x-session-token':'t'},body:JSON.stringify(b)}));
 const save=(data,v=0)=>sr({action:'save',class_id:'class',academic_year_id:'year',semester_no:1,entries:[{student_id:'st1',version:v,data}]});
 assert.equal((await save({wwp:'120'})).status,400,'WWP > 100 rejected');assert.equal((await save({wwp:'abc'})).status,400,'non-number rejected');
 assert.equal((await save({wwp:'85,5'})).status,200);assert.equal(entries[0].data.wwp,85.5,'decimal comma accepted, stored as number');
 assert.equal((await save({wwp:''},1)).status,200);assert.equal('wwp' in entries[0].data,false,'empty WWP removed');
 assert.equal((await save({wwp:90},2)).status,200);
 const pd=await (await sr({action:'print_data',academic_year:'2026/2027',semester_no:1,class_id:'class'})).json();
 const ani=pd.students.find(s=>s.id==='st1').academic,budi=pd.students.find(s=>s.id==='st2').academic;
 assert.equal(ani['s-mtk'].wwp,90);assert.equal(ani['s-ipa'].wwp,90,'walas WWP used for every subject');assert.equal(ani['s-mtk'].wwp_source,'walas');
 assert.equal(ani['s-mtk'].raw,80*.1+80*.3+90*.2+80*.4,'nilai murni uses walas WWP');
 assert.equal(budi['s-mtk'].wwp,60);assert.equal(budi['s-ipa'].wwp,70,'no walas WWP yet: old subject WWP kept');assert.equal(budi['s-mtk'].wwp_source,'mapel');

 // ---------- 2) Input nilai guru (academic-scores load): WWP dari walas, simpan WWP ditolak ----------
 const T2={user_sessions:{id:'se',user_account_id:'u',expires_at:'2099-01-01',revoked_at:null},user_accounts:{id:'u',teacher_id:'t',username:'guru',status:'aktif'},user_roles:[],
  school_units:{id:'unit'},academic_years:{id:'year',name:'2026/2027',is_active:true},semesters:{semester_no:1,is_active:true},
  teacher_subject_assignments:[{id:'a1',teacher_id:'t',class_id:'class',subject_id:'s-mtk',academic_year_id:'year',semester_no:1,is_active:true}],
  classes:[{id:'class',code:'4A',name:'4A',grade_level:4}],subjects:[{id:'s-mtk',code:'MTK',name:'Matematika',grade_level:4,sort_order:1}],teachers:[{id:'t',full_name:'Guru'}],
  student_enrollments:[{student_id:'st1'},{student_id:'st2'}],students:[{id:'st1',nis:'1',full_name:'Ani',status:'aktif'},{id:'st2',nis:'2',full_name:'Budi',status:'aktif'}],
  learning_objectives:[{id:'o1',code:'TP1',description:'Bilangan',sort_order:1,is_active:true}],
  academic_scores:[{student_id:'st1',assessment_type:'WWP',score:60},{student_id:'st2',assessment_type:'WWP',score:65}],
  semester_report_entries:[{student_id:'st1',data:{wwp:90}}]};
 const c2={createClient:()=>fakeDb(T2),Deno:{env:{get:()=>'mock'},serve:h=>{c2.handler=h}},Response,Request,URL,TextEncoder,crypto:require('node:crypto').webcrypto,console:{error(){},log(){}}};vm.createContext(c2);
 vm.runInContext(strip('supabase/functions/academic-scores/index.ts'),c2);
 const as=async b=>{const r=await c2.handler(new Request('https://x/academic-scores',{method:'POST',headers:{'x-session-token':'t'},body:JSON.stringify({academic_year:'2026/2027',semester_no:1,...b})}));return{status:r.status,body:await r.json()}};
 const ld=await as({action:'load',assignment_id:'a1'});assert.equal(ld.status,200,JSON.stringify(ld.body));assert.equal(ld.body.wwp_by_walas,true);
 // Sinkron ringan ('wwp') harus memberi nilai WWP yang sama dengan 'load', tanpa data nilai lain.
 {const lite=await as({action:'wwp',assignment_id:'a1'});assert.equal(lite.status,200,JSON.stringify(lite.body));
  const pick=list=>Object.fromEntries(list.map(x=>[x.id,[x.components.WWP.score,x.components.WWP.source,x.components.WWP.subject_score]]));
  const want=pick(ld.body.students),got=pick(lite.body.students);for(const id of Object.keys(want))assert.deepEqual(got[id],want[id],id);
  assert.equal(lite.body.students[0].tp,undefined);
  const row=T2.teacher_subject_assignments[0];row.teacher_id='guru-lain';const no=await as({action:'wwp',assignment_id:'a1'});row.teacher_id='t';assert.equal(no.status,403,'guru lain tidak boleh membaca')}
 const W=id=>ld.body.students.find(s=>s.id===id).components.WWP;
 assert.equal(W('st1').score,90);assert.equal(W('st1').source,'walas');assert.equal(W('st1').subject_score,60,'old subject WWP kept for reference');
 assert.equal(W('st2').score,65);assert.equal(W('st2').source,'mapel','fallback to old subject WWP until walas fills');
 const sc=await as({action:'save_component',assignment_id:'a1',assessment_type:'WWP',scores:[{student_id:'st1',score:50}]});assert.equal(sc.status,400);assert.equal(sc.body.error,'wwp_by_walas');

 // ---------- 3) Simpan cepat guru: item WWP diabaikan, nilai lain tetap tersimpan ----------
 const log={rpc:[],writes:[]};const T3={...T2,school_units:{id:'unit'},classes:{id:'class',grade_level:4},teacher_subject_assignments:{id:'a1',teacher_id:'t',class_id:'class',subject_id:'s-mtk',academic_year_id:'year',semester_no:1,is_active:true},learning_objectives:[{id:'o1'}]};
 const c3={createClient:()=>fakeDb(T3,log),Deno:{env:{get:()=>'mock'},serve:h=>{c3.handler=h}},Response,Request,URL,TextEncoder,crypto:require('node:crypto').webcrypto,console:{error(){},log(){}}};vm.createContext(c3);
 vm.runInContext(strip('supabase/functions/academic-fast-save/index.ts'),c3);
 const fs3=async items=>{const r=await c3.handler(new Request('https://x/f',{method:'POST',headers:{'x-session-token':'t'},body:JSON.stringify({action:'save_batch',assignment_id:'a1',academic_year:'2026/2027',semester_no:1,items})}));return{status:r.status,body:await r.json()}};
 let r3=await fs3([{student_id:'st1',assessment_type:'WWP',score:50},{student_id:'st1',assessment_type:'ASAS',score:88}]);
 assert.equal(r3.status,200,JSON.stringify(r3.body));assert.equal(r3.body.skipped_wwp,1);const sent=log.rpc.find(x=>x.name==='save_academic_scores_batch_v1').args.p_items;
 assert.deepEqual(sent.map(x=>x.assessment_type),['ASAS'],'WWP never reaches the database from the teacher page');
 r3=await fs3([{student_id:'st1',assessment_type:'WWP',score:50}]);assert.equal(r3.status,200);assert.equal(r3.body.saved,0);

 // ---------- 4) Dashboard Yayasan memakai WWP walas ----------
 const ya=fs.readFileSync('supabase/functions/role-dashboard/yayasan.ts','utf8');assert(ya.includes('!(r.assessment_type === "WWP" && walasWwp.has(r.student_id))')&&ya.includes('type: "WWP", score'));

 // ---------- 5) Halaman guru: kolom WWP hanya tampil, panah melompati kolom WWP ----------
 const dom=new JSDOM(fs.readFileSync('index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,''),{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;d.getElementById('content').innerHTML='<div id="academic-grid-table-area"></div>';
 w.CSS={escape:s=>String(s).replace(/["\\]/g,'\\$&')};w.eval(fs.readFileSync('cq-scoring.js','utf8'));
 w.eval(fs.readFileSync('app-core.js','utf8')+'\n;window.__g={state:()=>academicGridState,render:renderAcademicGridTable,keydown:academicGridKeydown,final:academicFinalScore};');const G=w.__g,st=G.state();
 st.assignmentId='a1';st.canEdit=true;st.objectives=[{id:'o1',code:'TP1'}];st.students=[{id:'st1',name:'Ani',components:{TUGAS_1:{score:80},WWP:{score:90,source:'walas'},ASAS:{score:80}},tp:[{learning_objective_id:'o1',score:80}]},{id:'st2',name:'Budi',components:{TUGAS_1:{score:80},WWP:{score:null,source:null},ASAS:{score:80}},tp:[{learning_objective_id:'o1',score:80}]}];G.render();
 const row=id=>d.querySelector(`tr[data-student-id="${id}"]`);
 assert.equal(row('st1').querySelectorAll('.ag-score-input[data-component="WWP"]').length,0,'no WWP input for teachers');
 assert.equal(row('st1').querySelector('[data-calc="wwp"]').textContent.trim(),'90');assert.match(row('st1').querySelector('[data-calc="wwp"]').title,/Diisi walas/);
 assert.match(row('st2').querySelector('[data-calc="wwp"]').title,/Menunggu walas/);assert.equal(row('st2').querySelector('[data-calc="final"]').textContent.trim(),'—','no final score until walas fills WWP');
 assert.equal(G.final(st.students[0],st.objectives),80*.1+80*.3+90*.2+80*.4);
 const tpIn=row('st1').querySelector('.ag-score-input[data-kind="tp"]');tpIn.focus();G.keydown({key:'ArrowRight',shiftKey:false,preventDefault(){}},tpIn);
 assert.equal(d.activeElement.dataset.component,'ASAS','ArrowRight from last TP jumps over WWP to ASAS');
 G.keydown({key:'ArrowLeft',shiftKey:false,preventDefault(){}},d.activeElement);assert.equal(d.activeElement,tpIn,'ArrowLeft from ASAS jumps back over WWP');
 assert(d.querySelector('#academic-score-table thead').textContent.includes('walas'));
 dom.window.close();

 // ---------- 6) Walas: tab WWP di Input Rapor Semester ----------
 const dom2=new JSDOM('<div id="content"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w2=dom2.window,c=w2.document.getElementById('content');const saved=[];
 w2.fetch=async(url,opt)=>{const b=JSON.parse(opt.body);let j={success:true};if(b.action==='bootstrap')j={success:true,semester_no:1,academic_year_id:'year',classes:[{id:'c1',name:'4A'}]};
  if(b.action==='load')j={success:true,students:[{id:'s1',name:'Ani'},{id:'s2',name:'Budi'},{id:'s3',name:'Cici'}],entries:[{student_id:'s1',version:1,data:{wwp:88}}]};
  if(b.action==='save'){saved.push(b);j={success:true,saved:b.entries.length,entries:b.entries.map(e=>({...e,version:e.version+1}))}}return{ok:true,status:200,json:async()=>j}};
 w2.eval(`var SUPABASE_URL='https://x.invalid',SUPABASE_PUBLISHABLE_KEY='k',getAuthToken=()=>'t',currentUser={role:'walas',username:'u'},activeModule='semester-report',showToast=()=>{};`);
 w2.eval(fs.readFileSync('semester-report-print.js','utf8'));w2.eval(fs.readFileSync('semester-report-walas.js','utf8'));
 const tick=()=>new Promise(r=>setTimeout(r,20));await w2.renderSemesterReportWalas(c);await tick();
 const tab=[...c.querySelectorAll('button')].find(b=>b.textContent.trim().startsWith('WWP'));assert(tab,'WWP tab exists');tab.click();await tick();
 assert(c.textContent.includes('semua mapel'));assert(c.textContent.includes('Terisi: 1/3'));
 const inp=r=>c.querySelector(`input.sr-w[data-r="${r}"]`);assert.equal(inp(0).value,'88');
 inp(1).value='101';inp(1).dispatchEvent(new w2.Event('input'));assert.equal(inp(1).getAttribute('aria-invalid'),'true');
 inp(1).value='77,5';inp(1).dispatchEvent(new w2.Event('input'));assert.equal(inp(1).getAttribute('aria-invalid'),'false');
 c.querySelector('#sr-wwp-all').value='80';c.querySelector('#sr-wwp-fill').click();await tick();
 assert.equal(inp(0).value,'88','fill keeps existing values');assert.equal(inp(1).value,'77.5');assert.equal(inp(2).value,'80','empty student filled');
 // Tempel satu kolom dari Excel mulai siswa ke-1.
 const ev=new w2.Event('paste',{cancelable:true});ev.clipboardData={getData:()=>'90\n91\n92\n'};inp(0).dispatchEvent(ev);await tick();
 assert.deepEqual([0,1,2].map(r=>inp(r).value),['90','91','92']);
 const btn=[...c.querySelectorAll('button')].find(b=>/^Simpan/.test(b.textContent.trim()));btn.click();await tick();await tick();
 assert(saved.length,'save called');const sentW=Object.fromEntries(saved[0].entries.map(e=>[e.student_id,e.data.wwp]));assert.deepEqual(sentW,{s1:90,s2:91,s3:92});
 dom2.window.close();
 console.log('PASS WWP walas: one WWP per student for all subjects (rapor, input guru, Yayasan), old subject WWP until walas fills, teacher WWP locked, walas WWP tab.');
})().catch(e=>{console.error(e);process.exit(1)});
