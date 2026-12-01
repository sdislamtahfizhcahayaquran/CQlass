/* CQlass — Progres Rapor (Live) untuk Kabid Akademik.
   Dua tahap rapor dengan istilah Kurikulum Merdeka:
   - STS: Sumatif Tengah Semester (dulu PTS) — data dari academic-pts-readiness.
   - SAS: Sumatif Akhir Semester (dulu PAS); semester 2 = SAT, Sumatif Akhir Tahun — data dari print_data Rapor Semester.
   Tiap kelas dihitung sampai tanda tangan walas dan guru partner. Halaman memuat ulang otomatis selama dibuka. */
(function(){
'use strict';
if(window.__cqAcademicRaporProgress)return;window.__cqAcademicRaporProgress=1;
const MODULE_ID='rapor-progress',REFRESH_MS=120000,POOL=4;
const BASE=typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co';
const esc=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
const S={tab:'sas',filter:'belum',open:'',year:'',sem:0,sts:null,sas:null,stsErr:'',sasErr:'',updated:null,loading:false,timer:null,content:null,seq:0};

function headers(){const k=typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:'';const t=typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token');return{'Content-Type':'application/json',apikey:k,Authorization:'Bearer '+k,'x-session-token':t||''}}
async function post(path,body,ms=60000){const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),ms);try{const r=await fetch(BASE+'/functions/v1/'+path,{method:'POST',headers:headers(),body:JSON.stringify(body),signal:ctl.signal});const d=await r.json().catch(()=>({}));if(!r.ok||d.success===false)throw Error(d.error||d.message||'Data belum dapat dimuat.');return d}catch(e){if(e.name==='AbortError')throw Error('Server terlalu lama merespons.');throw e}finally{clearTimeout(tm)}}
async function pool(items,fn){const out=new Array(items.length);let i=0;await Promise.all(Array.from({length:Math.min(POOL,items.length)},async()=>{while(i<items.length){const k=i++;try{out[k]=await fn(items[k])}catch(e){out[k]={__error:e.message}}}}));return out}
async function catalog(){if(window.CQ_SEMESTER_CATALOG)return window.CQ_SEMESTER_CATALOG;await new Promise(res=>{const s=document.createElement('script');s.src='semester-report-print.js?v=20261130-sikap1';s.onload=res;s.onerror=res;document.head.appendChild(s)});return window.CQ_SEMESTER_CATALOG||null}

// Istilah terkini: semester 1 ditutup SAS, semester 2 ditutup SAT (Sumatif Akhir Tahun).
const endCode=()=>S.sem===2?'SAT':'SAS';
const endName=()=>S.sem===2?'Sumatif Akhir Tahun':'Sumatif Akhir Semester';

/* ---------- Kelengkapan ---------- */
function walasKeys(C){if(!C)return null;const k=[];for(const x of C.KEPRIBADIAN)k.push(['kepribadian',x.key]);for(const c of C.SIKAP)for(const [key] of c.items)k.push(['sikap',key]);for(const c of C.PSIKOMOTOR)for(const g of c.groups)for(const [key] of g.items)k.push(['psikomotor',key]);return k}
// Sama dengan "siswa lengkap" di Input Rapor Semester walas + WWP dan kokurikuler.
function walasDone(d,keys){d=d||{};const grid=keys?keys.every(([s,k])=>String(d[s]?.[k]||'').trim()):Object.keys(d.sikap||{}).length>0;const wwp=d.wwp!==undefined&&d.wwp!==null&&String(d.wwp)!=='';const koku=!!(d.kokurikuler&&d.kokurikuler.a&&d.kokurikuler.b);const kom=!!String(d.komentar||'').trim();return{grid,wwp,koku,kom,ok:grid&&wwp&&koku&&kom}}
function ekskulDone(e){return!!(e.rating||(e.activity&&e.skill&&e.competition))}
const frac=(a,b)=>b>0?a/b:1;

function sasClass(cls,pd,sts,keys){
 const subjects=(pd.subjects||[]).filter(s=>!s.virtual_from),students=pd.students||[],n=students.length;
 let cells=0,cellsDone=0;const subjMissing=new Map();
 for(const st of students)for(const s of subjects){cells++;const a=st.academic?.[s.id];if(a&&a.final!==null&&a.final!==undefined&&!a.missing)cellsDone++;else subjMissing.set(s.id,(subjMissing.get(s.id)||0)+1)}
 let walasOk=0,miss={grid:0,wwp:0,koku:0,kom:0};for(const st of students){const w=walasDone(st.entry?.data,keys);if(w.ok)walasOk++;for(const k of Object.keys(miss))if(!w[k])miss[k]++}
 let ekTotal=0,ekOk=0;for(const st of students){const list=st.ekskul||[];if(!list.length)continue;ekTotal++;if(list.every(ekskulDone))ekOk++}
 const partner=pd.partner||null,walasName=sts?.homeroom_teacher||'Belum ditetapkan';
 const ttdW=sts?!!sts.components?.signature:null,ttdP=!!(partner&&partner.signature_url);
 const steps=[
  {key:'nilai',label:'Nilai Mapel',done:cellsDone,total:cells,f:frac(cellsDone,cells),hint:'Tugas, TP, WWP dan ASAS lengkap per siswa per mapel'},
  {key:'walas',label:'Input Walas',done:walasOk,total:n,f:frac(walasOk,n),hint:'Kepribadian, sikap, psikomotorik, WWP, kokurikuler, komentar'},
  {key:'ekskul',label:'Ekskul',done:ekOk,total:ekTotal,f:frac(ekOk,ekTotal),hint:'Hanya siswa peserta ekskul (termasuk Pramuka)'},
  {key:'ttdw',label:'TTD Walas',done:ttdW?1:0,total:1,f:ttdW?1:0,flag:true,unknown:ttdW===null},
  {key:'ttdp',label:'TTD Partner',done:ttdP?1:0,total:1,f:ttdP?1:0,flag:true,none:!partner}
 ];
 const todo=[];
 const tmap=S.teacherBySubject||new Map();
 for(const s of subjects){const m=subjMissing.get(s.id);if(m)todo.push({who:tmap.get(cls.class_id+'|'+s.id)||'Guru mapel belum ditugaskan',role:'Guru Mapel',what:`${s.name}: ${m} siswa belum lengkap`})}
 if(walasOk<n){const p=[];if(miss.grid)p.push(`sikap/kepribadian/psikomotorik ${miss.grid}`);if(miss.wwp)p.push(`WWP ${miss.wwp}`);if(miss.koku)p.push(`kokurikuler ${miss.koku}`);if(miss.kom)p.push(`komentar ${miss.kom}`);todo.push({who:walasName,role:'Walas',what:'Input walas belum lengkap ('+p.join(', ')+' siswa)'})}
 if(ekTotal&&ekOk<ekTotal)todo.push({who:'Pembina ekskul',role:'Ekskul',what:`${ekTotal-ekOk} siswa nilai ekskul belum lengkap`});
 if(ttdW===false)todo.push({who:walasName,role:'Walas',what:'Belum unggah tanda tangan'});
 if(!partner)todo.push({who:'Admin',role:'Partner',what:'Guru partner kelas belum ditetapkan'});else if(!ttdP)todo.push({who:partner.name||'Guru partner',role:'Partner',what:'Belum unggah tanda tangan'});
 return{id:cls.class_id,name:cls.class_name,grade:cls.grade_level,students:n,walas:walasName,partner:partner?.name||'',steps,todo};
}

function stsClass(c,pd){
 const partner=pd&&!pd.__error?pd.partner:undefined,ttdP=!!(partner&&partner.signature_url),known=partner!==undefined;
 const a=c.academic||{},t=c.tahfizh||{},x=c.extracurricular||{},at=c.attendance||{};
 const steps=[
  {key:'nilai',label:'Nilai (min. 2 TP)',done:a.ready_assignments||0,total:a.total_assignments||0,f:a.total_assignments?frac(a.ready_assignments,a.total_assignments):0,hint:'Setiap mapel minimal 2 TP terisi untuk seluruh siswa'},
  {key:'absen',label:'Absensi',done:at.validated_students||0,total:at.total_students||0,f:c.components?.attendance?1:frac(at.validated_students,at.total_students),hint:'Sumber: '+(at.source_label||'Sistem')},
  {key:'tahfizh',label:'Tahfizh',done:t.complete_students||0,total:t.total_students||0,f:t.total_students?frac(t.complete_students,t.total_students):0},
  {key:'ekskul',label:'Ekskul',done:x.complete_students||0,total:x.total_students||0,f:frac(x.complete_students,x.total_students)},
  {key:'kegiatan',label:'Kegiatan',done:c.components?.activity?1:0,total:1,f:c.components?.activity?1:0,flag:true},
  {key:'ttdw',label:'TTD Walas',done:c.components?.signature?1:0,total:1,f:c.components?.signature?1:0,flag:true},
  {key:'ttdp',label:'TTD Partner',done:ttdP?1:0,total:1,f:ttdP?1:0,flag:true,unknown:!known,none:known&&!partner}
 ];
 const todo=[],w=c.homeroom_teacher||'Walas';
 for(const as of S.stsData?.assignmentsByClass?.get(c.class_id)||[])if(!as.done)todo.push({who:as.teacher_name,role:'Guru Mapel',what:`${as.subject_name}: ${as.complete_tp}/2 TP lengkap`});
 if(!c.components?.attendance)todo.push({who:w,role:'Walas',what:`Validasi absensi ${at.validated_students||0}/${at.total_students||0} siswa`});
 if(!c.components?.tahfizh)todo.push({who:'Guru halaqah',role:'Tahfizh',what:t.total_students?`${t.total_students-t.complete_students} siswa nilai tahfizh belum lengkap`:'Roster halaqah kelas belum ada'});
 if(!c.components?.extracurricular)todo.push({who:'Pembina ekskul',role:'Ekskul',what:`${(x.total_students||0)-(x.complete_students||0)} siswa nilai ekskul belum lengkap`});
 if(!c.components?.activity)todo.push({who:w,role:'Walas',what:'Belum ada kegiatan tercatat'});
 if(!c.components?.signature)todo.push({who:w,role:'Walas',what:'Belum unggah tanda tangan'});
 if(known&&!partner)todo.push({who:'Admin',role:'Partner',what:'Guru partner kelas belum ditetapkan'});else if(known&&!ttdP)todo.push({who:partner.name||c.partner_teacher||'Guru partner',role:'Partner',what:'Belum unggah tanda tangan'});
 return{id:c.class_id,name:c.class_name,grade:c.grade_level,students:c.students,walas:w,partner:partner?.name||c.partner_teacher||'',steps,todo};
}
const pctOf=steps=>Math.round(steps.reduce((z,s)=>z+s.f,0)/steps.length*100);

/* ---------- Muat data ---------- */
async function load(manual){
 if(S.loading)return;S.loading=true;const seq=++S.seq;draw();
 try{
  if(!S.year){const p=await loadActiveAcademicPeriod();S.year=p.academic_year;S.sem=Number(p.semester_no)}
  const [readiness,C]=await Promise.all([post('academic-pts-readiness',{academic_year:S.year,semester_no:S.sem}).catch(e=>({__error:e.message})),catalog()]);
  if(seq!==S.seq)return;
  if(readiness.__error){S.stsErr=readiness.__error;S.stsData=null}else{S.stsErr='';const byClass=new Map(),bySubject=new Map();for(const t of readiness.academic_teachers||[])for(const as of t.assignments||[]){if(!byClass.has(as.class_id))byClass.set(as.class_id,[]);byClass.get(as.class_id).push(as);const k=as.class_id+'|'+as.subject_id;bySubject.set(k,bySubject.has(k)?bySubject.get(k)+', '+as.teacher_name:as.teacher_name)}S.stsData={...readiness,assignmentsByClass:byClass};S.teacherBySubject=bySubject}
  const classes=readiness.__error?[]:(readiness.classes||[]);
  const prints=await pool(classes,c=>post('admin-academic-period/semester-report',{action:'print_data',academic_year:S.year,semester_no:S.sem,class_id:c.class_id},90000));
  if(seq!==S.seq)return;
  const keys=walasKeys(C);
  S.sts=classes.map((c,i)=>stsClass(c,prints[i]));
  const failed=prints.filter(p=>p&&p.__error);
  S.sas=classes.map((c,i)=>prints[i]&&!prints[i].__error?sasClass(c,prints[i],c,keys):null).filter(Boolean);
  S.sasErr=readiness.__error?readiness.__error:failed.length?`${failed.length} kelas gagal dimuat: ${failed[0].__error}`:'';
  S.updated=new Date();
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
.cqrp-live i{width:7px;height:7px;border-radius:50%;background:#22a565;box-shadow:0 0 0 0 rgba(34,165,101,.6);animation:cqrpPulse 1.6s infinite}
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
.cqrp-bar i{display:block;height:100%;background:#08746f;border-radius:99px;transition:width .4s}
.cqrp-bar.mid i{background:#d29b1c}.cqrp-bar.low i{background:#c8563f}
.cqrp-grid{display:grid;grid-template-columns:minmax(0,1fr) 330px;gap:12px;align-items:start}
.cqrp-card{background:#fff;border:1px solid var(--border,#dfe9e7);border-radius:13px;overflow:hidden}
.cqrp-card h3{margin:0;padding:12px 14px;font-size:13px;font-weight:900;border-bottom:1px solid var(--border,#dfe9e7);display:flex;justify-content:space-between;align-items:center;gap:8px}
.cqrp-filter{display:flex;gap:4px}.cqrp-filter button{border:1px solid #d6e3e1;background:#fff;border-radius:99px;padding:4px 10px;font-size:10px;font-weight:800;color:#4d6765;cursor:pointer}
.cqrp-filter button[aria-pressed=true]{background:#08746f;border-color:#08746f;color:#fff}
.cqrp-row{display:grid;grid-template-columns:120px 150px 1fr 22px;gap:12px;align-items:center;padding:11px 14px;border-bottom:1px solid #edf3f2;cursor:pointer}
.cqrp-row:hover{background:#f8fbfb}.cqrp-row:last-child{border-bottom:0}
.cqrp-cls b{display:block;font-size:13px;color:#08746f}.cqrp-cls span{font-size:10px;color:#6b7f7d}
.cqrp-pct{font-size:12px;font-weight:900}
.cqrp-steps{display:flex;gap:5px;flex-wrap:wrap}
.cqrp-chip{display:inline-flex;align-items:center;gap:4px;border-radius:99px;padding:4px 8px;font-size:10px;font-weight:800;background:#fff4dc;color:#8a6410;white-space:nowrap}
.cqrp-chip.ok{background:#e6f6ef;color:#1f7a4f}.cqrp-chip.no{background:#fdeeea;color:#a24a37}.cqrp-chip.na{background:#f0f3f3;color:#7a8b8a}
.cqrp-caret{color:#8fa5a3;font-size:12px;transition:transform .2s}.cqrp-row.open .cqrp-caret{transform:rotate(90deg)}
.cqrp-detail{padding:4px 14px 14px 146px;background:#f8fbfb;border-bottom:1px solid #edf3f2}
.cqrp-detail p{margin:8px 0 6px;font-size:11px;color:#4d6765}
.cqrp-todo{list-style:none;margin:0;padding:0}
.cqrp-todo li{display:flex;gap:8px;align-items:baseline;padding:6px 0;border-bottom:1px dashed #e3ecea;font-size:11.5px}
.cqrp-todo li:last-child{border-bottom:0}
.cqrp-role{flex:0 0 auto;font-size:9px;font-weight:900;text-transform:uppercase;color:#08746f;background:#e3f1ef;border-radius:5px;padding:2px 5px}
.cqrp-people{max-height:620px;overflow:auto}
.cqrp-person{padding:10px 14px;border-bottom:1px solid #edf3f2}.cqrp-person:last-child{border-bottom:0}
.cqrp-person b{font-size:12px}.cqrp-person div{font-size:10.5px;color:#4d6765;margin-top:3px;line-height:1.45}
.cqrp-empty{padding:22px;text-align:center;font-size:12px;color:#6b7f7d}
.cqrp-err{background:#fff4f1;border:1px solid #f1cdc3;color:#a24a37;border-radius:11px;padding:10px 12px;font-size:11.5px;margin-bottom:12px}
.cqrp-note{font-size:10.5px;color:#6b7f7d;margin-top:10px;line-height:1.5}
@media(max-width:980px){.cqrp-grid{grid-template-columns:1fr}.cqrp-kpi{grid-template-columns:1fr 1fr}.cqrp-row{grid-template-columns:1fr 90px 18px}.cqrp-steps{grid-column:1/-1;order:5}.cqrp-detail{padding-left:14px}}
`;document.head.appendChild(s)}

function bar(p){return`<div class="cqrp-bar ${p<50?'low':p<100?'mid':''}"><i style="width:${p}%"></i></div>`}
function chip(s){if(s.unknown)return`<span class="cqrp-chip na" title="Belum terbaca">${esc(s.label)} ?</span>`;if(s.none)return`<span class="cqrp-chip no" title="Guru partner belum ditetapkan">${esc(s.label)} —</span>`;
 if(s.flag)return`<span class="cqrp-chip ${s.done?'ok':'no'}">${s.done?'✓':'✗'} ${esc(s.label)}</span>`;
 if(!s.total)return`<span class="cqrp-chip ${s.f>=1?'na':'no'}" title="${esc(s.hint||'')}">${esc(s.label)} ${s.f>=1?'—':'0'}</span>`;
 return`<span class="cqrp-chip ${s.f>=1?'ok':s.done?'':'no'}" title="${esc(s.hint||'')}">${s.f>=1?'✓ ':''}${esc(s.label)} ${s.f>=1?'':`${s.done}/${s.total}`}</span>`}
function people(rows){const m=new Map();for(const r of rows)for(const t of r.todo){const k=t.role+'|'+t.who;if(!m.has(k))m.set(k,{who:t.who,role:t.role,items:[]});m.get(k).items.push(r.name+' · '+t.what)}
 const order={'Guru Mapel':1,Walas:2,Partner:3,Tahfizh:4,Ekskul:5};return[...m.values()].sort((a,b)=>(order[a.role]||9)-(order[b.role]||9)||b.items.length-a.items.length||String(a.who).localeCompare(String(b.who),'id'))}

function draw(){
 const c=S.content;if(!c||!c.isConnected)return;css();
 const rows=(S.tab==='sts'?S.sts:S.sas)||[],err=S.tab==='sts'?S.stsErr:S.sasErr;
 const withPct=rows.map(r=>({...r,pct:pctOf(r.steps)}));
 const overall=withPct.length?Math.round(withPct.reduce((z,r)=>z+r.pct,0)/withPct.length):0;
 const ready=withPct.filter(r=>r.pct>=100).length;
 const cnt=k=>withPct.filter(r=>r.steps.find(s=>s.key===k)?.done).length;
 const shown=withPct.filter(r=>S.filter==='semua'||r.pct<100);
 const time=S.updated?S.updated.toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'}):'—';
 const first=!S.sts&&!S.sas;
 c.innerHTML=`<div class="cqrp">
 <div class="cqrp-head"><div><div class="cqrp-title">Progres Rapor <span class="cqrp-live ${S.loading?'busy':''}"><i></i>${S.loading?'MEMPERBARUI':'LIVE'}</span></div>
 <div class="cqrp-sub">${S.year?`TA ${esc(S.year)} · Semester ${esc(S.sem)} · `:''}diperbarui ${esc(time)} · otomatis tiap 2 menit</div></div>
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
  ${shown.length?shown.map(r=>`<div class="cqrp-row ${S.open===r.id?'open':''}" data-open="${esc(r.id)}" role="button" tabindex="0" aria-expanded="${S.open===r.id}">
   <div class="cqrp-cls"><b>${esc(r.name)}</b><span>${esc(r.students)} siswa</span></div>
   <div><span class="cqrp-pct">${r.pct}%</span>${bar(r.pct)}</div>
   <div class="cqrp-steps">${r.steps.map(chip).join('')}</div><span class="cqrp-caret">›</span></div>
   ${S.open===r.id?`<div class="cqrp-detail"><p>Walas: <b>${esc(r.walas||'—')}</b> · Partner: <b>${esc(r.partner||'belum ditetapkan')}</b></p>${r.todo.length?`<ul class="cqrp-todo">${r.todo.map(t=>`<li><span class="cqrp-role">${esc(t.role)}</span><span><b>${esc(t.who)}</b> — ${esc(t.what)}</span></li>`).join('')}</ul>`:'<p>Semua tahap selesai. Rapor kelas ini siap dicetak.</p>'}</div>`:''}`).join(''):`<div class="cqrp-empty">${withPct.length?'Semua kelas sudah siap cetak.':'Belum ada data kelas.'}</div>`}
  </div>
  <div class="cqrp-card"><h3>Perlu ditindaklanjuti</h3><div class="cqrp-people">${(()=>{const p=people(withPct);return p.length?p.map(x=>`<div class="cqrp-person"><span class="cqrp-role">${esc(x.role)}</span> <b>${esc(x.who)}</b><div>${x.items.map(esc).join('<br>')}</div></div>`).join(''):'<div class="cqrp-empty">Tidak ada yang tertunda.</div>'})()}</div></div>
 </div>
 <div class="cqrp-note">${S.tab==='sts'?'STS menggantikan istilah PTS. Nilai dihitung siap bila setiap mapel minimal 2 TP terisi untuk seluruh siswa.':`${endCode()} menggantikan istilah PAS${S.sem===2?'/PAT':''}. Nilai mapel siap bila Tugas, semua TP, WWP dan ASAS terisi. Input walas mencakup kepribadian, sikap, psikomotorik, WWP, kokurikuler dan komentar.`} TTD partner dihitung dari tanda tangan elektronik guru partner utama kelas.</div>`}
 </div>`;
 bind();
}
function bind(){const c=S.content;
 c.querySelector('[data-act=refresh]')?.addEventListener('click',()=>load(true));
 c.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>{S.tab=b.dataset.tab;S.open='';draw()}));
 c.querySelectorAll('[data-filter]').forEach(b=>b.addEventListener('click',()=>{S.filter=b.dataset.filter;draw()}));
 c.querySelectorAll('[data-open]').forEach(r=>{const go=()=>{S.open=S.open===r.dataset.open?'':r.dataset.open;draw()};r.addEventListener('click',go);r.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})});
}
function alive(){return S.content&&S.content.isConnected&&(typeof activeModule==='undefined'||activeModule===MODULE_ID)}

window.renderAcademicRaporProgress=function(content){
 S.content=content;if(S.timer)clearInterval(S.timer);
 S.timer=setInterval(()=>{if(!alive()){clearInterval(S.timer);S.timer=null;return}if(!document.hidden)load(false)},REFRESH_MS);
 draw();load(false);
};
})();
