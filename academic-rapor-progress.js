/* CQlass — Progres Rapor (Live) untuk Kabid Akademik.
   Dua tahap rapor dengan istilah Kurikulum Merdeka:
   - STS: Sumatif Tengah Semester (dulu PTS) — data dari academic-pts-readiness.
   - SAS: Sumatif Akhir Semester (dulu PAS); semester 2 = SAT, Sumatif Akhir Tahun — data dari print_data Rapor Semester.
   Tiap kelas dihitung sampai tanda tangan walas dan guru partner. Klik kelas = kartu detail (pop-up).
   Halaman memuat ulang otomatis selama dibuka. */
(function(){
'use strict';
if(window.__cqAcademicRaporProgress)return;window.__cqAcademicRaporProgress=1;
const MODULE_ID='rapor-progress',REFRESH_MS=120000,POOL=4;
const BASE=typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co';
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const S={tab:'sas',filter:'belum',modal:'',expanded:{},year:'',sem:0,sts:null,sas:null,stsErr:'',sasErr:'',updated:null,loading:false,timer:null,content:null,seq:0,photos:{},photoTried:new Set()};

function headers(){const k=typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:'';const t=typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token');return{'Content-Type':'application/json',apikey:k,Authorization:'Bearer '+k,'x-session-token':t||''}}
async function post(path,body,ms=60000){const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),ms);try{const r=await fetch(BASE+'/functions/v1/'+path,{method:'POST',headers:headers(),body:JSON.stringify(body),signal:ctl.signal});const d=await r.json().catch(()=>({}));if(!r.ok||d.success===false)throw Error(d.error||d.message||'Data belum dapat dimuat.');return d}catch(e){if(e.name==='AbortError')throw Error('Server terlalu lama merespons.');throw e}finally{clearTimeout(tm)}}
async function pool(items,fn){const out=new Array(items.length);let i=0;await Promise.all(Array.from({length:Math.min(POOL,items.length)},async()=>{while(i<items.length){const k=i++;try{out[k]=await fn(items[k])}catch(e){out[k]={__error:e.message}}}}));return out}
async function catalog(){if(window.CQ_SEMESTER_CATALOG)return window.CQ_SEMESTER_CATALOG;await new Promise(res=>{const s=document.createElement('script');s.src='semester-report-print.js?v=20261216-pramuka1';s.onload=res;s.onerror=res;document.head.appendChild(s)});return window.CQ_SEMESTER_CATALOG||null}

// Istilah terkini: semester 1 ditutup SAS, semester 2 ditutup SAT (Sumatif Akhir Tahun).
const endCode=()=>S.sem===2?'SAT':'SAS';
const endName=()=>S.sem===2?'Sumatif Akhir Tahun':'Sumatif Akhir Semester';
const filled=v=>v!==null&&v!==undefined&&String(v).trim()!=='';
const frac=(a,b)=>b>0?a/b:1;
const P=(a,b)=>Math.round(frac(a,b)*100);

/* ---------- Kelengkapan ---------- */
function walasGroups(C){if(!C)return null;const g={kepribadian:[],sikap:[],psikomotor:[]};for(const x of C.KEPRIBADIAN)g.kepribadian.push(x.key);for(const c of C.SIKAP)for(const [k] of c.items)g.sikap.push(k);for(const c of C.PSIKOMOTOR)for(const gr of c.groups)for(const [k] of gr.items)g.psikomotor.push(k);return g}
const groupDone=(d,store,keys)=>keys?keys.every(k=>filled(d?.[store]?.[k])||(store==='psikomotor'&&/^intra_\d+$/.test(k)&&filled(d?.psikomotor?.['belum_'+k]))):Object.keys(d?.[store]||{}).length>0;
function ekskulDone(e){return!!(e.rating||(e.activity&&e.skill&&e.competition))}
// Satu item detail: label, sudah, total, nama siswa yang belum.
const it=(label,done,total,missing=[],extra={})=>({label,done,total,missing,...extra});

function sasClass(cls,pd,sts,G){
 const subjects=(pd.subjects||[]).filter(s=>!s.virtual_from),students=pd.students||[],n=students.length,tmap=S.teacherBySubject||new Map();
 // Nilai per mapel: Tugas (min. 1), semua TP, WWP, ASAS.
 let cells=0,cellsDone=0;
 const nilai=subjects.map(s=>{const m={tugas:[],tp:[],wwp:[],asas:[],all:[]};const hasTp=(s.objectives||[]).length>0;
  for(const st of students){const a=st.academic?.[s.id]||{};cells++;
   if(!(a.tasks||[]).some(filled))m.tugas.push(st.name);
   if(!hasTp||(a.tp||[]).some(x=>!filled(x)))m.tp.push(st.name);
   if(!filled(a.wwp))m.wwp.push(st.name);if(!filled(a.asas))m.asas.push(st.name);
   if(filled(a.final)&&!a.missing)cellsDone++;else m.all.push(st.name)}
  return{id:s.id,name:s.name,teacher:tmap.get(cls.class_id+'|'+s.id)||'',tps:(s.objectives||[]).length,done:n-m.all.length,total:n,
   items:[it('Tugas',n-m.tugas.length,n,m.tugas),it(`TP${hasTp?` (${s.objectives.length})`:''}`,n-m.tp.length,n,m.tp,hasTp?{}:{note:'TP belum diatur di Master TP'}),it('WWP',n-m.wwp.length,n,m.wwp),it('ASAS',n-m.asas.length,n,m.asas)]}});
 // Input walas per bagian.
 const W={kepribadian:[],sikap:[],psikomotor:[],wwp:[],koku:[],kom:[],kes:[]};let walasOk=0;
 for(const st of students){const d=st.entry?.data||{};let ok=true;
  if(!groupDone(d,'kepribadian',G?.kepribadian)){W.kepribadian.push(st.name);ok=false}
  if(!groupDone(d,'sikap',G?.sikap)){W.sikap.push(st.name);ok=false}
  if(!groupDone(d,'psikomotor',G?.psikomotor)){W.psikomotor.push(st.name);ok=false}
  if(!filled(d.wwp)){W.wwp.push(st.name);ok=false}
  if(!(d.kokurikuler&&d.kokurikuler.a&&d.kokurikuler.b)){W.koku.push(st.name);ok=false}
  if(!filled(d.komentar)){W.kom.push(st.name);ok=false}
  if(!(filled(d.kesehatan?.tb)&&filled(d.kesehatan?.bb)))W.kes.push(st.name);
  if(ok)walasOk++}
 const walasItems=[it('Kepribadian',n-W.kepribadian.length,n,W.kepribadian),it('Sikap',n-W.sikap.length,n,W.sikap),it('Psikomotorik',n-W.psikomotor.length,n,W.psikomotor),it('WWP',n-W.wwp.length,n,W.wwp),it('Kokurikuler',n-W.koku.length,n,W.koku),it('Komentar',n-W.kom.length,n,W.kom),it('Kesehatan · opsional',n-W.kes.length,n,W.kes,{optional:true})];
 // Ekskul per kegiatan, hanya siswa peserta.
 const ek=new Map();let ekTotal=0,ekOk=0;
 for(const st of students){const list=st.ekskul||[];if(!list.length)continue;ekTotal++;if(list.every(ekskulDone))ekOk++;for(const e of list){const k=e.name||'Ekskul';if(!ek.has(k))ek.set(k,{done:0,total:0,missing:[],external:!!e.external});const x=ek.get(k);x.total++;if(ekskulDone(e))x.done++;else x.missing.push(st.name)}}
 const ekItems=[...ek.entries()].sort((a,b)=>a[0].localeCompare(b[0],'id')).map(([k,x])=>it(k+(x.external?' (luar sekolah)':''),x.done,x.total,x.missing));
 const partner=pd.partner||null,walasName=sts?.homeroom_teacher||'Belum ditetapkan';
 const ttdW=sts?!!sts.components?.signature:null,ttdP=!!(partner&&partner.signature_url);
 const sigItems=[it('Wali kelas · '+walasName,ttdW?1:0,1,[],{sign:true,unknown:ttdW===null}),it('Guru partner · '+(partner?.name||'belum ditetapkan'),ttdP?1:0,1,[],{sign:true,none:!partner})];
 const steps=[
  {key:'nilai',label:'Nilai Mapel',done:cellsDone,total:cells,f:frac(cellsDone,cells),hint:'Tugas, TP, WWP dan ASAS lengkap per siswa per mapel'},
  {key:'walas',label:'Input Walas',done:walasOk,total:n,f:frac(walasOk,n),hint:'Kepribadian, sikap, psikomotorik, WWP, kokurikuler, komentar'},
  {key:'ekskul',label:'Ekskul',done:ekOk,total:ekTotal,f:frac(ekOk,ekTotal),hint:'Hanya siswa peserta ekskul (termasuk Pramuka)'},
  {key:'ttdw',label:'TTD Walas',done:ttdW?1:0,total:1,f:ttdW?1:0,flag:true,unknown:ttdW===null},
  {key:'ttdp',label:'TTD Partner',done:ttdP?1:0,total:1,f:ttdP?1:0,flag:true,none:!partner}
 ];
 const sections=[
  {key:'nilai',icon:'book',title:'Progres Input Nilai',sub:'Guru mapel · Tugas, TP, WWP, ASAS',done:cellsDone,total:cells,subjects:nilai},
  {key:'walas',icon:'clipboard',title:'Progres Input Walas',sub:walasName,done:walasOk,total:n,items:walasItems},
  {key:'ekskul',icon:'medal',title:'Progres Ekskul',sub:ekTotal?`${ekTotal} siswa peserta`:'Tidak ada peserta ekskul',done:ekOk,total:ekTotal,items:ekItems,empty:'Belum ada siswa yang terdaftar ekskul.'},
  {key:'ttd',icon:'pen',title:'Progres Tanda Tangan',sub:'Walas dan guru partner',done:(ttdW?1:0)+(ttdP?1:0),total:2,items:sigItems}
 ];
 const todo=[];
 for(const s of nilai)if(s.done<s.total)todo.push({who:s.teacher||'Guru mapel belum ditugaskan',role:'Guru Mapel',what:`${s.name}: ${s.total-s.done} siswa belum lengkap`});
 if(walasOk<n){const p=walasItems.filter(x=>!x.optional&&x.done<x.total).map(x=>`${x.label.toLowerCase()} ${x.total-x.done}`);todo.push({who:walasName,role:'Walas',what:'Input walas belum lengkap ('+p.join(', ')+' siswa)'})}
 if(ekTotal&&ekOk<ekTotal)todo.push({who:'Pembina ekskul',role:'Ekskul',what:`${ekTotal-ekOk} siswa nilai ekskul belum lengkap`});
 if(ttdW===false)todo.push({who:walasName,role:'Walas',what:'Belum unggah tanda tangan'});
 if(!partner)todo.push({who:'Admin',role:'Partner',what:'Guru partner kelas belum ditetapkan'});else if(!ttdP)todo.push({who:partner.name||'Guru partner',role:'Partner',what:'Belum unggah tanda tangan'});
 return{id:cls.class_id,name:cls.class_name,grade:cls.grade_level,students:n,walas:walasName,walasId:sts?.homeroom_teacher_id||'',partner:partner?.name||'',steps,sections,todo};
}

function stsClass(c,pd){
 const partner=pd&&!pd.__error?pd.partner:undefined,ttdP=!!(partner&&partner.signature_url),known=partner!==undefined;
 const a=c.academic||{},t=c.tahfizh||{},x=c.extracurricular||{},at=c.attendance||{},cp=c.components||{};
 const steps=[
  {key:'nilai',label:'Nilai (min. 2 TP)',done:a.ready_assignments||0,total:a.total_assignments||0,f:a.total_assignments?frac(a.ready_assignments,a.total_assignments):0,hint:'Setiap mapel minimal 2 TP terisi untuk seluruh siswa'},
  {key:'absen',label:'Absensi',done:at.validated_students||0,total:at.total_students||0,f:cp.attendance?1:frac(at.validated_students,at.total_students),hint:'Sumber: '+(at.source_label||'Sistem')},
  {key:'tahfizh',label:'Tahfizh',done:t.complete_students||0,total:t.total_students||0,f:t.total_students?frac(t.complete_students,t.total_students):0},
  {key:'ekskul',label:'Ekskul',done:x.complete_students||0,total:x.total_students||0,f:frac(x.complete_students,x.total_students)},
  {key:'kegiatan',label:'Kegiatan',done:cp.activity?1:0,total:1,f:cp.activity?1:0,flag:true},
  {key:'ttdw',label:'TTD Walas',done:cp.signature?1:0,total:1,f:cp.signature?1:0,flag:true},
  {key:'ttdp',label:'TTD Partner',done:ttdP?1:0,total:1,f:ttdP?1:0,flag:true,unknown:!known,none:known&&!partner}
 ];
 const w=c.homeroom_teacher||'Walas',asg=(S.stsData?.assignmentsByClass?.get(c.class_id)||[]).slice().sort((p,q)=>String(p.subject_name).localeCompare(String(q.subject_name),'id'));
 const subjects=asg.map(as=>({name:as.subject_name,teacher:as.teacher_name,done:as.done?1:0,total:1,sts:true,items:[it('TP lengkap (target 2)',Math.min(2,as.complete_tp||0),2),it(`TP dimulai dari ${as.configured_tp||0} TP`,as.started_tp||0,as.configured_tp||0)]}));
 const nilaiDone=asg.filter(z=>z.done).length;
 const sections=[
  {key:'nilai',icon:'book',title:'Progres Input Nilai',sub:'Guru mapel · minimal 2 TP per mapel',done:nilaiDone,total:asg.length,subjects,empty:'Belum ada penugasan guru mapel di kelas ini.'},
  {key:'walas',icon:'clipboard',title:'Progres Input Walas',sub:w,done:(cp.attendance?1:0)+(cp.activity?1:0),total:2,items:[it('Absensi · '+(at.source_label||'Sistem'),cp.attendance?(at.total_students||1):(at.validated_students||0),at.total_students||1),it('Kegiatan kelas (min. 1)',cp.activity?1:0,1)]},
  {key:'ekskul',icon:'medal',title:'Progres Ekskul & Tahfizh',sub:'Pembina ekskul dan guru halaqah',done:(cp.extracurricular?1:0)+(cp.tahfizh?1:0),total:2,items:[it('Ekskul (peserta)',x.complete_students||0,x.total_students||0),it('Tahfizh (halaqah)',t.complete_students||0,t.total_students||0,[],t.total_students?{}:{note:'Roster halaqah kelas belum ada'})]},
  {key:'ttd',icon:'pen',title:'Progres Tanda Tangan',sub:'Walas dan guru partner',done:(cp.signature?1:0)+(ttdP?1:0),total:2,items:[it('Wali kelas · '+w,cp.signature?1:0,1,[],{sign:true}),it('Guru partner · '+(partner?.name||c.partner_teacher||'belum ditetapkan'),ttdP?1:0,1,[],{sign:true,unknown:!known,none:known&&!partner})]}
 ];
 const todo=[];
 for(const as of asg)if(!as.done)todo.push({who:as.teacher_name,role:'Guru Mapel',what:`${as.subject_name}: ${as.complete_tp}/2 TP lengkap`});
 if(!cp.attendance)todo.push({who:w,role:'Walas',what:`Validasi absensi ${at.validated_students||0}/${at.total_students||0} siswa`});
 if(!cp.tahfizh)todo.push({who:'Guru halaqah',role:'Tahfizh',what:t.total_students?`${t.total_students-t.complete_students} siswa nilai tahfizh belum lengkap`:'Roster halaqah kelas belum ada'});
 if(!cp.extracurricular)todo.push({who:'Pembina ekskul',role:'Ekskul',what:`${(x.total_students||0)-(x.complete_students||0)} siswa nilai ekskul belum lengkap`});
 if(!cp.activity)todo.push({who:w,role:'Walas',what:'Belum ada kegiatan tercatat'});
 if(!cp.signature)todo.push({who:w,role:'Walas',what:'Belum unggah tanda tangan'});
 if(known&&!partner)todo.push({who:'Admin',role:'Partner',what:'Guru partner kelas belum ditetapkan'});else if(known&&!ttdP)todo.push({who:partner.name||c.partner_teacher||'Guru partner',role:'Partner',what:'Belum unggah tanda tangan'});
 return{id:c.class_id,name:c.class_name,grade:c.grade_level,students:c.students,walas:w,walasId:c.homeroom_teacher_id||'',partner:partner?.name||c.partner_teacher||'',steps,sections,todo};
}
const ICONS={
 book:'<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8 7h8M8 11h6"/>',
 clipboard:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V3h6v1"/><path d="m9 12 2 2 4-4M9 17h6"/>',
 medal:'<circle cx="12" cy="14" r="6"/><path d="M8.5 9.2 6 3h4l2 4 2-4h4l-2.5 6.2"/><path d="m12 11.5.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 13.6l2-.3z"/>',
 pen:'<path d="M3 21c3-1 5-1 7 0s4 1 7-1"/><path d="M15.5 4.5a2.1 2.1 0 0 1 3 3L9 17l-4 1 1-4z"/>',
 users:'<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><path d="M16 4.3a3.2 3.2 0 0 1 0 6.2M18 14.4c1.9.8 3 2.8 3 5.6"/>',
 check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 spark:'<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'
};
const ic=(n,size=18)=>`<svg class="cqrp-svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||''}</svg>`;
const pctOf=steps=>Math.round(steps.reduce((z,s)=>z+s.f,0)/steps.length*100);

/* ---------- Foto profil guru (opsional; gagal = avatar inisial) ---------- */
async function loadPhotos(rows){
 const names=[...new Set(rows.flatMap(r=>[r.walas,r.partner]).filter(x=>x&&!S.photoTried.has(x)&&!/belum ditetapkan/i.test(x)))];if(!names.length)return;
 names.forEach(x=>S.photoTried.add(x));
 try{const d=await post('profile-photo',{action:'teacher_photos',teacher_names:names},20000);Object.assign(S.photos,d.photos_by_name||{});if(S.modal)drawModal()}catch(_){/* server belum mendukung: tetap inisial */}
}
const PASTEL=[['#ffe3ec','#c2416b'],['#e3f0ff','#2f6fc2'],['#e6f7ec','#25804f'],['#fff1d6','#a86b08'],['#efe6ff','#6d45c2'],['#dff6f6','#127a7a']];
function avatar(name,size){const n=String(name||'?').replace(/^(ust\.?|ustadz(ah)?|bu|pak)\s+/i,'').trim();const ini=(n.split(/\s+/).slice(0,2).map(w=>w[0]||'').join('')||'?').toUpperCase();let h=0;for(const ch of String(name||''))h=(h*31+ch.charCodeAt(0))>>>0;const [bg,fg]=PASTEL[h%PASTEL.length];const src=S.photos[name];
 return`<span class="cqrp-av" style="width:${size}px;height:${size}px;background:${bg};color:${fg};font-size:${Math.round(size*.36)}px">${esc(ini)}${src?`<img src="${esc(src)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">`:''}</span>`}

/* ---------- Muat data ---------- */
async function load(){
 if(S.loading)return;S.loading=true;const seq=++S.seq;draw();
 try{
  if(!S.year){const p=await loadActiveAcademicPeriod();S.year=p.academic_year;S.sem=Number(p.semester_no)}
  const [readiness,C]=await Promise.all([post('academic-pts-readiness',{academic_year:S.year,semester_no:S.sem}).catch(e=>({__error:e.message})),catalog()]);
  if(seq!==S.seq)return;
  if(readiness.__error){S.stsErr=readiness.__error;S.stsData=null}else{S.stsErr='';const byClass=new Map(),bySubject=new Map();for(const t of readiness.academic_teachers||[])for(const as of t.assignments||[]){if(!byClass.has(as.class_id))byClass.set(as.class_id,[]);byClass.get(as.class_id).push(as);const k=as.class_id+'|'+as.subject_id;bySubject.set(k,bySubject.has(k)?bySubject.get(k)+', '+as.teacher_name:as.teacher_name)}S.stsData={...readiness,assignmentsByClass:byClass};S.teacherBySubject=bySubject}
  const classes=readiness.__error?[]:(readiness.classes||[]);
  const prints=await pool(classes,c=>post('admin-academic-period/semester-report',{action:'print_data',academic_year:S.year,semester_no:S.sem,class_id:c.class_id},90000));
  if(seq!==S.seq)return;
  const G=walasGroups(C);
  S.sts=classes.map((c,i)=>stsClass(c,prints[i]));
  const failed=prints.filter(p=>p&&p.__error);
  S.sas=classes.map((c,i)=>prints[i]&&!prints[i].__error?sasClass(c,prints[i],c,G):null).filter(Boolean);
  S.sasErr=readiness.__error?readiness.__error:failed.length?`${failed.length} kelas gagal dimuat: ${failed[0].__error}`:'';
  S.updated=new Date();
  loadPhotos([...S.sts,...S.sas]);
 }catch(e){S.stsErr=S.sasErr=e.message}
 finally{if(seq===S.seq){S.loading=false;draw()}}
}

/* ---------- Tampilan ---------- */
function css(){if(document.getElementById('cqrp-css'))return;const s=document.createElement('style');s.id='cqrp-css';s.textContent=`
.cqrp{max-width:1280px;margin:auto;color:#163b39}
.cqrp-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:12px}
.cqrp-title{font-size:22px;font-weight:900;color:#123f3d;display:flex;align-items:center;gap:10px}
.cqrp-sub{font-size:11px;color:var(--muted,#6b7f7d);margin-top:4px}
.cqrp-live{display:inline-flex;align-items:center;gap:6px;background:#e6f6ef;color:#1f7a4f;border-radius:999px;padding:4px 10px;font-size:10px;font-weight:900;letter-spacing:.04em}
.cqrp-live i{width:7px;height:7px;border-radius:50%;background:#22a565;animation:cqrpPulse 1.6s infinite}
.cqrp-live.busy i{background:#d29b1c;animation:none}
@keyframes cqrpPulse{0%{box-shadow:0 0 0 0 rgba(34,165,101,.55)}70%{box-shadow:0 0 0 8px rgba(34,165,101,0)}100%{box-shadow:0 0 0 0 rgba(34,165,101,0)}}
.cqrp-btn{border:1px solid #b9d4d1;background:#fff;color:#08746f;border-radius:9px;padding:8px 12px;font-size:11px;font-weight:800;cursor:pointer}
.cqrp-btn:disabled{opacity:.55;cursor:default}
.cqrp-seg{display:inline-flex;background:#eef5f4;border-radius:12px;padding:4px;gap:4px;margin-bottom:12px;flex-wrap:wrap}
.cqrp-seg button{border:0;background:transparent;border-radius:9px;padding:9px 14px;font-size:12px;font-weight:800;color:#4d6765;cursor:pointer;text-align:left}
.cqrp-seg button b{display:block;font-size:13px}.cqrp-seg button span{font-size:10px;font-weight:600;opacity:.8}
.cqrp-seg button[aria-selected=true]{background:#fff;color:#08746f;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.cqrp-kpi{display:grid;grid-template-columns:1.4fr 1fr 1fr 1fr;gap:10px;margin-bottom:12px}
.cqrp-kpi>div{background:#fff;border:1px solid var(--border,#dfe9e7);border-radius:13px;padding:12px 14px}
.cqrp-kpi small{display:block;font-size:10px;font-weight:800;color:#6b7f7d;text-transform:uppercase;letter-spacing:.04em}
.cqrp-kpi b{display:block;font-size:22px;color:#08746f;margin-top:4px}
.cqrp-bar{height:8px;background:#e8efee;border-radius:99px;overflow:hidden;margin-top:6px}
.cqrp-bar i{display:block;height:100%;background:linear-gradient(90deg,#14a38b,#08746f);border-radius:99px;transition:width .6s cubic-bezier(.2,.8,.2,1)}
.cqrp-bar.mid i{background:linear-gradient(90deg,#f5c451,#e0a21b)}.cqrp-bar.low i{background:linear-gradient(90deg,#f39a7f,#d8603f)}
.cqrp-grid{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:12px;align-items:start}
.cqrp-card{background:#fff;border:1px solid var(--border,#dfe9e7);border-radius:13px;overflow:hidden}
.cqrp-card h3{margin:0;padding:12px 14px;font-size:13px;font-weight:900;border-bottom:1px solid var(--border,#dfe9e7);display:flex;justify-content:space-between;align-items:center;gap:8px}
.cqrp-filter{display:flex;gap:4px}.cqrp-filter button{border:1px solid #d6e3e1;background:#fff;border-radius:99px;padding:4px 10px;font-size:10px;font-weight:800;color:#4d6765;cursor:pointer}
.cqrp-filter button[aria-pressed=true]{background:#08746f;border-color:#08746f;color:#fff}
.cqrp-row{display:grid;grid-template-columns:150px 150px 1fr 22px;gap:12px;align-items:center;padding:11px 14px;border-bottom:1px solid #edf3f2;cursor:pointer;transition:background .15s}
.cqrp-row:hover{background:#f4faf9}.cqrp-row:last-child{border-bottom:0}
.cqrp-cls{display:flex;align-items:center;gap:9px;min-width:0}.cqrp-cls b{display:block;font-size:13px;color:#08746f}.cqrp-cls span.t{font-size:10px;color:#6b7f7d;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cqrp-pct{font-size:12px;font-weight:900}
.cqrp-steps{display:flex;gap:5px;flex-wrap:wrap}
.cqrp-chip{display:inline-flex;align-items:center;gap:4px;border-radius:99px;padding:4px 8px;font-size:10px;font-weight:800;background:#fff4dc;color:#8a6410;white-space:nowrap}
.cqrp-chip.ok{background:#e6f6ef;color:#1f7a4f}.cqrp-chip.no{background:#fdeeea;color:#a24a37}.cqrp-chip.na{background:#f0f3f3;color:#7a8b8a}
.cqrp-caret{color:#8fa5a3;font-size:14px}
.cqrp-role{flex:0 0 auto;font-size:9px;font-weight:900;text-transform:uppercase;color:#08746f;background:#e3f1ef;border-radius:5px;padding:2px 5px}
.cqrp-people{max-height:620px;overflow:auto}
.cqrp-person{border-bottom:1px solid #edf3f2}.cqrp-person:last-child{border-bottom:0}
.cqrp-ph{width:100%;display:flex;align-items:center;gap:10px;border:0;background:none;padding:9px 14px;cursor:pointer;text-align:left;font:inherit;color:inherit}
.cqrp-ph:hover{background:#f4faf9}
.cqrp-ph .nm{flex:1;min-width:0}.cqrp-ph b{display:block;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cqrp-ph small{font-size:10px;color:#6b7f7d}
.cqrp-ph .cnt{background:#fdeeea;color:#a24a37;border-radius:99px;padding:2px 8px;font-size:10px;font-weight:900}
.cqrp-ph .chev{color:#8fa5a3;transition:transform .2s}.cqrp-person.open .chev{transform:rotate(90deg)}
.cqrp-person ul{margin:0;padding:0 14px 10px 54px;list-style:none;font-size:10.5px;color:#4d6765;line-height:1.55}
.cqrp-empty{padding:22px;text-align:center;font-size:12px;color:#6b7f7d}
.cqrp-err{background:#fff4f1;border:1px solid #f1cdc3;color:#a24a37;border-radius:11px;padding:10px 12px;font-size:11.5px;margin-bottom:12px}
.cqrp-note{font-size:10.5px;color:#6b7f7d;margin-top:10px;line-height:1.5}
.cqrp-av{position:relative;display:inline-flex;align-items:center;justify-content:center;border-radius:50%;font-weight:900;flex:0 0 auto;overflow:hidden;box-shadow:0 0 0 3px #fff,0 4px 12px rgba(8,116,111,.15)}
.cqrp-av img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
/* ---- Kartu pop-up kelas ---- */
.cqrp-ov{position:fixed;inset:0;z-index:99999;background:rgba(10,40,38,.38);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:18px;animation:cqrpFade .2s ease}
.cqrp-md{width:min(980px,100%);max-height:92vh;overflow:auto;background:#fbfdfc;border-radius:26px;box-shadow:0 30px 80px rgba(6,50,46,.28);font-family:inherit}.cqrp-md.enter{animation:cqrpPop .32s cubic-bezier(.2,1.2,.3,1)}
@keyframes cqrpFade{from{opacity:0}to{opacity:1}}@keyframes cqrpPop{from{opacity:0;transform:translateY(18px) scale(.96)}to{opacity:1;transform:none}}
.cqrp-hero{position:relative;display:grid;grid-template-columns:260px 1fr;gap:18px;padding:22px;background:radial-gradient(120% 140% at 0% 0%,#d9f5ee 0%,#eef8ff 45%,#fff6ea 100%);border-radius:26px 26px 0 0}
.cqrp-x{position:absolute;top:14px;right:14px;width:36px;height:36px;border-radius:50%;border:0;background:rgba(255,255,255,.8);font-size:20px;line-height:1;cursor:pointer;color:#365;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.cqrp-x:hover{background:#fff;transform:rotate(90deg);transition:transform .2s}
.cqrp-who{background:rgba(255,255,255,.75);border-radius:20px;padding:16px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.cqrp-who .lbl{font-size:9.5px;font-weight:900;letter-spacing:.08em;color:#6d8987;text-transform:uppercase}
.cqrp-who .nm{font-size:13px;font-weight:900;color:#143c3a}
.cqrp-pair{display:flex;align-items:center;gap:10px;margin-top:8px;padding-top:10px;border-top:1px dashed #d3e4e1;width:100%;text-align:left}
.cqrp-pair .nm{font-size:12px}
.cqrp-sum{display:flex;flex-direction:column;justify-content:center;gap:12px;min-width:0}
.cqrp-tagrow{display:flex;gap:6px;flex-wrap:wrap}
.cqrp-tag{display:inline-flex;align-items:center;gap:5px;background:#fff;border-radius:99px;padding:5px 10px;font-size:10.5px;font-weight:800;color:#41605d;box-shadow:0 1px 4px rgba(0,0,0,.05)}
.cqrp-tag.ok{background:#1f9a6b;color:#fff}.cqrp-tag.warn{background:#ffefc9;color:#8a6410}
.cqrp-big{display:flex;align-items:center;gap:16px}
.cqrp-ring{--p:0;width:92px;height:92px;border-radius:50%;background:conic-gradient(#11a084 calc(var(--p)*1%),#e3eeec 0);display:grid;place-items:center;flex:0 0 auto;transition:--p .6s}
.cqrp-ring>span{width:70px;height:70px;border-radius:50%;background:#fff;display:grid;place-items:center;font-size:20px;font-weight:900;color:#0b6f69}
.cqrp-big h2{margin:0;font-size:26px;font-weight:900;color:#123f3d;line-height:1.1}
.cqrp-big p{margin:4px 0 0;font-size:12px;color:#5b7472}
.cqrp-mini{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.cqrp-mini button{border:0;background:#fff;border-radius:14px;padding:9px 10px;text-align:left;cursor:pointer;box-shadow:0 1px 4px rgba(0,0,0,.05);transition:transform .15s}
.cqrp-mini button:hover{transform:translateY(-2px)}
.cqrp-mini small{display:block;font-size:9.5px;font-weight:800;color:#6d8987}.cqrp-mini b{font-size:15px;color:#0b6f69}
.cqrp-secs{padding:16px 22px 22px;display:grid;gap:10px}
.cqrp-sec{background:#fff;border:1px solid #e2eeec;border-radius:18px;overflow:hidden;transition:box-shadow .2s}
.cqrp-sec.open{box-shadow:0 8px 24px rgba(8,116,111,.08)}
.cqrp-sh{width:100%;border:0;background:none;display:grid;grid-template-columns:42px 1fr 200px 18px;gap:12px;align-items:center;padding:13px 16px;cursor:pointer;text-align:left;font:inherit;color:inherit}
.cqrp-ic{width:42px;height:42px;border-radius:14px;display:grid;place-items:center;background:#e6f4f1;color:#0b6f69}
.cqrp-svg{display:inline-block;vertical-align:-2px;flex:0 0 auto}
.cqrp-mini small{display:flex;align-items:center;gap:5px}.cqrp-mini small[data-k=nilai]{color:#0b6f69}.cqrp-mini small[data-k=walas]{color:#b7641a}.cqrp-mini small[data-k=ekskul]{color:#2f6fc2}.cqrp-mini small[data-k=ttd]{color:#6d45c2}
.cqrp-sec[data-k=walas] .cqrp-ic{background:#fff1e3;color:#b7641a}.cqrp-sec[data-k=ekskul] .cqrp-ic{background:#e8f1ff;color:#2f6fc2}.cqrp-sec[data-k=ttd] .cqrp-ic{background:#f3ebff;color:#6d45c2}
.cqrp-sh h4{margin:0;font-size:13.5px;font-weight:900}.cqrp-sh p{margin:2px 0 0;font-size:10.5px;color:#6b7f7d;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cqrp-sh .val{font-size:11px;font-weight:900;color:#2c4d4a;display:flex;justify-content:space-between}
.cqrp-sh .chev{color:#8fa5a3;transition:transform .2s}.cqrp-sec.open .chev{transform:rotate(90deg)}
.cqrp-sb{padding:2px 16px 16px;display:grid;gap:8px}
.cqrp-subj{border:1px solid #edf3f2;border-radius:14px;padding:10px 12px;background:#fcfefe}
.cqrp-subj-h{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px}
.cqrp-subj-h b{font-size:12.5px}.cqrp-subj-h span{font-size:10.5px;color:#6b7f7d}
.cqrp-badge{font-size:10px;font-weight:900;border-radius:99px;padding:3px 8px;background:#e6f6ef;color:#1f7a4f;white-space:nowrap}
.cqrp-badge.no{background:#fdeeea;color:#a24a37}.cqrp-badge.mid{background:#fff4dc;color:#8a6410}
.cqrp-cols{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
.cqrp-item{background:#f6faf9;border-radius:11px;padding:8px 10px;min-width:0}
.cqrp-item .top{display:flex;justify-content:space-between;gap:6px;font-size:10.5px;font-weight:800;color:#3f5e5b}
.cqrp-item .top em{font-style:normal;color:#0b6f69}
.cqrp-item.done .top em::before{content:'✓ ';color:#1f9a6b}
.cqrp-item.zero .top em{color:#c0533a}
.cqrp-item .bar{height:6px;margin-top:6px}
.cqrp-miss{margin-top:5px;font-size:9.5px;color:#8a6a5f;line-height:1.35}
.cqrp-list{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:8px}
.cqrp-sign{display:flex;align-items:center;gap:10px;background:#f6faf9;border-radius:13px;padding:10px 12px}
.cqrp-sign .st{margin-left:auto;white-space:nowrap;font-size:10.5px;font-weight:900;border-radius:99px;padding:4px 9px;background:#e6f6ef;color:#1f7a4f}
.cqrp-sign .st.no{background:#fdeeea;color:#a24a37}.cqrp-sign .st.na{background:#eef2f2;color:#6b7f7d}
.cqrp-sign div{font-size:11.5px;font-weight:800;color:#2c4d4a;min-width:0}.cqrp-sign div small{display:block;font-size:10px;font-weight:700;color:#6b7f7d}
@media(max-width:980px){.cqrp-grid{grid-template-columns:1fr}.cqrp-kpi{grid-template-columns:1fr 1fr}.cqrp-row{grid-template-columns:1fr 90px 18px}.cqrp-steps{grid-column:1/-1;order:5}}
@media(max-width:760px){.cqrp-hero{grid-template-columns:1fr}.cqrp-mini{grid-template-columns:1fr 1fr}.cqrp-sh{grid-template-columns:38px 1fr 18px}.cqrp-sh .meter{grid-column:1/-1;order:5}.cqrp-cols{grid-template-columns:1fr 1fr}.cqrp-md{border-radius:22px}.cqrp-ov{padding:8px}}
@media (prefers-reduced-motion:reduce){.cqrp-ov,.cqrp-md,.cqrp-sb{animation:none}}
`;document.head.appendChild(s)}

function bar(p,cls=''){return`<div class="cqrp-bar ${cls} ${p<50?'low':p<100?'mid':''}"><i style="width:${p}%"></i></div>`}
function chip(s){if(s.unknown)return`<span class="cqrp-chip na" title="Belum terbaca">${esc(s.label)} ?</span>`;if(s.none)return`<span class="cqrp-chip no" title="Guru partner belum ditetapkan">${esc(s.label)} —</span>`;
 if(s.flag)return`<span class="cqrp-chip ${s.done?'ok':'no'}">${s.done?'✓':'✗'} ${esc(s.label)}</span>`;
 if(!s.total)return`<span class="cqrp-chip ${s.f>=1?'na':'no'}" title="${esc(s.hint||'')}">${esc(s.label)} ${s.f>=1?'—':'0'}</span>`;
 return`<span class="cqrp-chip ${s.f>=1?'ok':s.done?'':'no'}" title="${esc(s.hint||'')}">${s.f>=1?'✓ ':''}${esc(s.label)} ${s.f>=1?'':`${s.done}/${s.total}`}</span>`}
function people(rows){const m=new Map();for(const r of rows)for(const t of r.todo){const k=t.role+'|'+t.who;if(!m.has(k))m.set(k,{who:t.who,role:t.role,items:[]});m.get(k).items.push(r.name+' · '+t.what)}
 const order={'Guru Mapel':1,Walas:2,Partner:3,Tahfizh:4,Ekskul:5};return[...m.values()].sort((a,b)=>(order[a.role]||9)-(order[b.role]||9)||b.items.length-a.items.length||String(a.who).localeCompare(String(b.who),'id'))}
const rowsNow=()=>((S.tab==='sts'?S.sts:S.sas)||[]).map(r=>({...r,pct:pctOf(r.steps)}));

function draw(){
 const c=S.content;if(!c||!c.isConnected)return;css();
 const err=S.tab==='sts'?S.stsErr:S.sasErr,withPct=rowsNow();
 const overall=withPct.length?Math.round(withPct.reduce((z,r)=>z+r.pct,0)/withPct.length):0;
 const ready=withPct.filter(r=>r.pct>=100).length;
 const cnt=k=>withPct.filter(r=>r.steps.find(s=>s.key===k)?.done).length;
 const shown=withPct.filter(r=>S.filter==='semua'||r.pct<100);
 const time=S.updated?S.updated.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}):'—';
 const first=!S.sts&&!S.sas;
 c.innerHTML=`<div class="cqrp">
 <div class="cqrp-head"><div><div class="cqrp-title">Progres Rapor <span class="cqrp-live ${S.loading?'busy':''}"><i></i>${S.loading?'MEMPERBARUI':'LIVE'}</span></div>
 <div class="cqrp-sub">${S.year?`TA ${esc(S.year)} · Semester ${esc(S.sem)} · `:''}diperbarui ${esc(time)} · otomatis tiap 2 menit · klik kelas untuk detail</div></div>
 <button type="button" class="cqrp-btn" data-act="refresh" ${S.loading?'disabled':''}>Muat ulang</button></div>
 <div class="cqrp-seg" role="tablist">
  <button type="button" role="tab" data-tab="sts" aria-selected="${S.tab==='sts'}"><b>STS</b><span>Sumatif Tengah Semester</span></button>
  <button type="button" role="tab" data-tab="sas" aria-selected="${S.tab==='sas'}"><b>${endCode()}</b><span>${endName()}</span></button>
 </div>
 ${err?`<div class="cqrp-err">${esc(err)}</div>`:''}
 ${first?`<div class="cqrp-card"><div class="cqrp-empty">Memuat progres semua kelas…</div></div>`:`
 <div class="cqrp-kpi">
  <div><small>Progres keseluruhan</small><b>${overall}%</b>${bar(overall)}</div>
  <div><small>Kelas siap cetak</small><b>${ready}/${withPct.length}</b></div>
  <div><small>TTD walas</small><b>${cnt('ttdw')}/${withPct.length}</b></div>
  <div><small>TTD partner</small><b>${cnt('ttdp')}/${withPct.length}</b></div>
 </div>
 <div class="cqrp-grid">
  <div class="cqrp-card"><h3><span>Per kelas</span><span class="cqrp-filter"><button type="button" data-filter="belum" aria-pressed="${S.filter==='belum'}">Belum siap</button><button type="button" data-filter="semua" aria-pressed="${S.filter==='semua'}">Semua</button></span></h3>
  ${shown.length?shown.map(r=>`<div class="cqrp-row" data-open="${esc(r.id)}" role="button" tabindex="0" aria-haspopup="dialog" aria-label="Detail ${esc(r.name)}">
   <div class="cqrp-cls">${avatar(r.walas,30)}<div style="min-width:0"><b>${esc(r.name)}</b><span class="t">${esc(r.walas)}</span></div></div>
   <div><span class="cqrp-pct">${r.pct}%</span>${bar(r.pct)}</div>
   <div class="cqrp-steps">${r.steps.map(chip).join('')}</div><span class="cqrp-caret">›</span></div>`).join(''):`<div class="cqrp-empty">${withPct.length?'Semua kelas sudah siap cetak.':'Belum ada data kelas.'}</div>`}
  </div>
  <div class="cqrp-card"><h3><span>Perlu ditindaklanjuti</span><span class="cqrp-sub" style="margin:0">klik nama untuk rincian</span></h3><div class="cqrp-people">${(()=>{const p=people(withPct);return p.length?p.map(x=>{const k=x.role+'|'+x.who,open=!!S.personOpen?.[k],kelas=new Set(x.items.map(i=>i.split(' · ')[0])).size;return`<div class="cqrp-person ${open?'open':''}"><button type="button" class="cqrp-ph" data-person="${esc(k)}" aria-expanded="${open}">${avatar(/^(Admin|Pembina|Guru halaqah|Guru mapel)/.test(x.who)?'?':x.who,30)}<span class="nm"><b>${esc(x.who)}</b><small>${esc(x.role)} · ${kelas} kelas</small></span><span class="cnt">${x.items.length}</span><span class="chev">›</span></button>${open?`<ul>${x.items.map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`:''}</div>`}).join(''):'<div class="cqrp-empty">Tidak ada yang tertunda.</div>'})()}</div></div>
 </div>
 <div class="cqrp-note">${S.tab==='sts'?'STS menggantikan istilah PTS. Nilai dihitung siap bila setiap mapel minimal 2 TP terisi untuk seluruh siswa.':`${endCode()} menggantikan istilah PAS${S.sem===2?'/PAT':''}. Nilai mapel siap bila Tugas, semua TP, WWP dan ASAS terisi. Input walas mencakup kepribadian, sikap, psikomotorik, WWP, kokurikuler dan komentar.`} TTD partner dihitung dari tanda tangan elektronik guru partner utama kelas.</div>`}
 </div>`;
 bind();drawModal();
}

/* ---------- Kartu pop-up ---------- */
function missText(list){if(!list||!list.length)return'';const head=list.slice(0,4).join(', ');return`<div class="cqrp-miss">Belum: ${esc(head)}${list.length>4?` +${list.length-4} lagi`:''}</div>`}
function itemHtml(x){const p=P(x.done,x.total);if(x.sign)return'';return`<div class="cqrp-item ${x.total&&x.done>=x.total?'done':x.done===0&&x.total?'zero':''}"><div class="top"><span>${esc(x.label)}</span><em>${x.total?`${x.done}/${x.total}`:'—'}</em></div>${bar(x.total?p:100,'bar')}${x.note?`<div class="cqrp-miss">${esc(x.note)}</div>`:missText(x.missing)}</div>`}
function signHtml(x){const [role,...rest]=x.label.split(' · '),who=rest.join(' · ');const st=x.unknown?['na','Belum terbaca']:x.none?['no','Belum ditetapkan']:x.done?['','Sudah ✓']:['no','Belum'];return`<div class="cqrp-sign">${avatar(who,36)}<div>${esc(who)}<small>${esc(role)}</small></div><span class="st ${st[0]}">${st[1]}</span></div>`}
function sectionBody(sec){
 if(sec.subjects){if(!sec.subjects.length)return`<div class="cqrp-empty">${esc(sec.empty||'Belum ada data.')}</div>`;
  return sec.subjects.map(s=>{const p=P(s.done,s.total),miss=s.items.filter(x=>x.total&&x.done<x.total).map(x=>x.label.replace(/ \(.*/,''));
   const badge=s.done>=s.total?'<span class="cqrp-badge">Lengkap ✓</span>':s.sts?'<span class="cqrp-badge no">Belum 2 TP</span>':`<span class="cqrp-badge ${p>=50?'mid':'no'}">${s.total-s.done} siswa belum${miss.length?` · ${esc(miss.join(', '))}`:''}</span>`;
   return`<div class="cqrp-subj"><div class="cqrp-subj-h"><div><b>${esc(s.name)}</b><br><span>${esc(s.teacher||'Guru belum ditugaskan')}</span></div>${badge}</div><div class="cqrp-cols">${s.items.map(itemHtml).join('')}</div></div>`}).join('')}
 if(!sec.items.length)return`<div class="cqrp-empty">${esc(sec.empty||'Belum ada data.')}</div>`;
 if(sec.key==='ttd')return`<div class="cqrp-list">${sec.items.map(signHtml).join('')}</div>`;
 return`<div class="cqrp-cols">${sec.items.map(itemHtml).join('')}</div>`}
function drawModal(){
 const old=document.getElementById('cqrp-modal');
 const r=S.modal&&rowsNow().find(x=>x.id===S.modal);
 if(!r||!alive()){old?.remove();return}
 const keepScroll=old?.querySelector('.cqrp-md')?.scrollTop||0;
 const open=S.expanded[r.id+'|'+S.tab]||{};
 const left=r.steps.filter(s=>s.f<1).length;
 const el=old||document.createElement('div');el.id='cqrp-modal';el.className='cqrp-ov';
 el.innerHTML=`<div class="cqrp-md${old?'':' enter'}" role="dialog" aria-modal="true" aria-label="Detail progres ${esc(r.name)}">
 <div class="cqrp-hero"><button type="button" class="cqrp-x" data-close aria-label="Tutup">×</button>
  <div class="cqrp-who">${avatar(r.walas,84)}<span class="lbl">Wali kelas</span><span class="nm">${esc(r.walas)}</span>
   <div class="cqrp-pair">${avatar(r.partner||'?',38)}<div><span class="lbl">Guru partner</span><br><span class="nm">${esc(r.partner||'Belum ditetapkan')}</span></div></div></div>
  <div class="cqrp-sum">
   <div class="cqrp-tagrow"><span class="cqrp-tag">${S.tab==='sts'?'STS · Sumatif Tengah Semester':`${endCode()} · ${endName()}`}</span><span class="cqrp-tag">${ic('users',14)} ${esc(r.students)} siswa</span>${r.pct>=100?`<span class="cqrp-tag ok">${ic('check',14)} Siap cetak</span>`:`<span class="cqrp-tag warn">${left} tahap lagi</span>`}</div>
   <div class="cqrp-big"><div class="cqrp-ring" style="--p:${r.pct}"><span>${r.pct}%</span></div><div><h2>${esc(r.name)}</h2><p>${r.pct>=100?'Semua data rapor lengkap sampai tanda tangan. Mantap!':r.todo.length?`${r.todo.length} hal perlu ditindaklanjuti.`:'Hampir selesai.'}</p></div></div>
   <div class="cqrp-mini">${r.sections.map(s=>`<button type="button" data-jump="${s.key}"><small data-k="${s.key}">${ic(s.icon,13)} ${esc(s.title.replace('Progres ',''))}</small><b>${P(s.done,s.total)}%</b>${bar(P(s.done,s.total))}</button>`).join('')}</div>
  </div></div>
 <div class="cqrp-secs">${r.sections.map(s=>{const p=P(s.done,s.total),isOpen=!!open[s.key];return`<div class="cqrp-sec ${isOpen?'open':''}" data-k="${s.key}" id="cqrp-sec-${s.key}">
  <button type="button" class="cqrp-sh" data-sec="${s.key}" aria-expanded="${isOpen}"><span class="cqrp-ic">${ic(s.icon,21)}</span><span style="min-width:0"><h4>${esc(s.title)}</h4><p>${esc(s.sub)}</p></span>
  <span class="meter"><span class="val"><span>${s.total?`${s.done}/${s.total}`:'—'}</span><span>${p}%</span></span>${bar(s.total?p:100)}</span><span class="chev">›</span></button>
  ${isOpen?`<div class="cqrp-sb">${sectionBody(s)}</div>`:''}</div>`}).join('')}</div></div>`;
 if(!old){document.body.appendChild(el);el.addEventListener('click',e=>{if(e.target===el)closeModal()});setTimeout(()=>el.querySelector('[data-close]')?.focus(),30)}
 el.querySelector('.cqrp-md').scrollTop=keepScroll;
 el.querySelector('[data-close]').onclick=closeModal;
 el.querySelectorAll('[data-sec]').forEach(b=>b.onclick=()=>{const k=r.id+'|'+S.tab;S.expanded[k]={...(S.expanded[k]||{}),[b.dataset.sec]:!open[b.dataset.sec]};drawModal()});
 el.querySelectorAll('[data-jump]').forEach(b=>b.onclick=()=>{const k=r.id+'|'+S.tab;S.expanded[k]={...(S.expanded[k]||{}),[b.dataset.jump]:true};drawModal();document.getElementById('cqrp-sec-'+b.dataset.jump)?.scrollIntoView({behavior:'smooth',block:'start'})});
}
function closeModal(){const id=S.modal;S.modal='';document.getElementById('cqrp-modal')?.remove();S.content?.querySelector(`[data-open="${CSS.escape(id)}"]`)?.focus()}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&S.modal)closeModal()});

function bind(){const c=S.content;
 c.querySelector('[data-act=refresh]')?.addEventListener('click',()=>load());
 c.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{S.tab=b.dataset.tab;draw()}));
 c.querySelectorAll('[data-person]').forEach(b=>b.addEventListener('click',()=>{S.personOpen=S.personOpen||{};S.personOpen[b.dataset.person]=!S.personOpen[b.dataset.person];draw()}));
 c.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{S.filter=b.dataset.filter;draw()}));
 c.querySelectorAll('[data-open]').forEach(r=>{const go=()=>{S.modal=r.dataset.open;drawModal()};r.addEventListener('click',go);r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})});
}
function alive(){return S.content&&S.content.isConnected&&(typeof activeModule==='undefined'||activeModule===MODULE_ID)}

window.renderAcademicRaporProgress=function(content){
 S.content=content;S.modal='';if(S.timer)clearInterval(S.timer);
 S.timer=setInterval(()=>{if(!alive()){clearInterval(S.timer);S.timer=null;document.getElementById('cqrp-modal')?.remove();return}if(!document.hidden)load()},REFRESH_MS);
 draw();load();
};
})();
