/* CQlass Admin — Multi Penugasan Operasional. Role akun tidak diubah. */
(function(){'use strict';
if(window.__cqAdminAssignmentsV2)return;
window.__cqAdminAssignmentsV2=true;
const BASE=(typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co')+'/functions/v1/master-data-admin';
const S={boot:null};
const T=v=>String(v??'').trim(),E=v=>T(v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
function token(){try{return typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token')}catch(_){return''}}
async function api(action,p={}){const key=typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:'';const r=await fetch(BASE,{method:'POST',headers:{'Content-Type':'application/json','apikey':key,'Authorization':'Bearer '+key,'x-session-token':token()||''},body:JSON.stringify({action,...p})});const d=await r.json().catch(()=>({}));if(!r.ok||d.success===false)throw Error(d.error==='period_changed_reload'?'Periode sudah berubah. Muat ulang Penugasan Guru sebelum menyimpan.':d.error||d.message||'Gagal memproses penugasan');return d}
function css(){if(document.getElementById('cqaa2-css'))return;const s=document.createElement('style');s.id='cqaa2-css';s.textContent=`
.cqaa2 [hidden]{display:none!important}.cqaa2-filter .cqaa2-btn.pri{background:#0d7377;color:#fff}.cqaa2{max-width:1180px;margin:auto}.cqaa2-head{display:flex;justify-content:space-between;align-items:end;gap:10px;flex-wrap:wrap}.cqaa2-title{font-size:20px;font-weight:900;color:#153e3b}.cqaa2-sub{font-size:10px;color:#68817f;margin-top:2px}.cqaa2-note{margin-top:8px;padding:7px 9px;border:1px solid #c5e3df;background:#eef8f7;border-radius:9px;font-size:10px;color:#315d59;line-height:1.4}.cqaa2-grid{display:grid;grid-template-columns:380px minmax(0,1fr);gap:10px;margin-top:10px}.cqaa2-grid>*{min-width:0}.cqaa2-card{background:#fff;border:1px solid #d8e7e5;border-radius:12px;padding:11px}.cqaa2-field{margin-bottom:9px}.cqaa2-field label{display:block;font-size:9.5px;font-weight:850;color:#55706d;margin-bottom:4px}.cqaa2-field select,.cqaa2-field input,.cqaa2-field textarea{width:100%;box-sizing:border-box;border:1px solid #bfd3d0;border-radius:8px;padding:7px 8px;background:#fff;font:inherit;font-size:11px}.cqaa2-types{display:flex;flex-wrap:wrap;gap:5px}.cqaa2-type{border:1px solid #d7e6e4;border-radius:8px;padding:5px 7px;display:flex!important;gap:5px;align-items:center;font-size:9.5px!important;font-weight:800;white-space:nowrap}.cqaa2-type input,.cqaa2-chip input{appearance:auto!important;-webkit-appearance:checkbox!important;width:14px!important;height:14px!important;min-width:14px!important;min-height:14px!important;margin:0!important;padding:0!important}.cqaa2-panel{display:none;margin:6px 0 8px;padding:8px;border:1px solid #e1ecea;border-radius:9px;background:#fbfdfd;font-size:10px}.cqaa2-panel.on{display:block}.cqaa2-chips{display:flex;flex-wrap:wrap;gap:4px;max-height:120px;overflow:auto;padding:2px}.cqaa2-step{font-size:9.5px;font-weight:900;color:#153e3b;margin:9px 0 2px}.cqaa2-qbtn.on{background:#0b7773;color:#fff;border-style:solid}.cqaa2-subjs{max-height:190px}.cqaa2-sum{margin-top:7px;padding:6px 8px;border-radius:8px;background:#eef8f7;color:#225e59;font-size:9.5px;line-height:1.45}.cqaa2-sum:empty{display:none}.cqaa2-quick{display:flex;flex-wrap:wrap;gap:4px;margin:5px 0 4px}.cqaa2-qbtn{border:1px dashed #9cc7c2;background:#f3faf9;color:#0b5f5c;border-radius:999px;padding:2px 8px;font-size:8.5px;font-weight:850;cursor:pointer}.cqaa2-qbtn:hover{background:#dff1ee}.cqaa2-chip{border:1px solid #d5e5e2;border-radius:999px;padding:3px 6px;font-size:9px!important;display:flex!important;align-items:center;gap:4px;background:#fff}.cqaa2-actions{display:flex;justify-content:flex-end;gap:6px}.cqaa2-btn{border:1px solid #bfd3d0;background:#fff;border-radius:8px;padding:6px 9px;font-size:9.5px;font-weight:850;cursor:pointer}.cqaa2-btn.pri{background:#0b7773;color:#fff;border-color:#0b7773}.cqaa2-search{width:100%;box-sizing:border-box;border:1px solid #bfd3d0;border-radius:8px;padding:7px 8px;margin-bottom:7px;font-size:11px}.cqaa2-table{width:100%;border-collapse:collapse;font-size:9.5px}.cqaa2-table th,.cqaa2-table td{padding:7px 6px;border-bottom:1px solid #e4edeb;text-align:left;vertical-align:top}.cqaa2-table th{font-size:8.5px;text-transform:uppercase;color:#6d817f}.cqaa2-badge{display:inline-block;padding:2px 6px;border-radius:999px;background:#eaf6f4;border:1px solid #c8e3df;color:#225e59;font-size:8.5px;font-weight:850}.cqaa2-empty{text-align:center;padding:18px;color:#829390;font-size:10px}.cqaa2-muted{font-size:8.8px;color:#7d908d;margin-top:3px}@media(max-width:900px){.cqaa2-grid{grid-template-columns:minmax(0,1fr)}.cqaa2-table{min-width:680px}.cqaa2-scroll{overflow:auto}}
`;document.head.appendChild(s)}
const typeLabel=v=>({wali_kelas:'Wali Kelas',guru_partner:'Guru Partner',guru_mapel:'Guru Mapel',guru_tahfizh:'Guru Tahfizh',tugas_tambahan:'Tugas Tambahan'})[v]||v;
// Kelompok mapel (sama dengan kolom subject_group di database): Diniyyah atau Umum. Tahfizh = jenis penugasan Guru Tahfizh.
const DINIYYAH=/akhlak|akidah|aqidah|arab|fikih|fiqih|fiqh|hadits|hadis|hadith|siroh|sirah|tajwid|tahfi/i;
function subjectGroup(name){return DINIYYAH.test(T(name))?'diniyyah':'umum'}
const F={group:'',cls:''};
const gradeOfClass=id=>{const c=(S.boot?.classes||[]).find(x=>x.id===id);return c&&c.grade_level!=null?Number(c.grade_level):null};
function classChecks(prefix){return (S.boot?.classes||[]).map(x=>'<label class="cqaa2-chip" data-cid="'+E(x.id)+'"><input type="checkbox" data-'+prefix+'-class value="'+E(x.id)+'"> '+E(x.name)+'</label>').join('')}
// Mapel di database tersimpan per jenjang (PJOK Kls 1..6). Di form cukup tampil satu nama; saat simpan dipasangkan ke baris mapel yang jenjangnya sama dengan kelas.
function subjectNames(){const by=new Map();for(const x of S.boot?.subjects||[]){const n=T(x.name);if(!n)continue;if(!by.has(n))by.set(n,{name:n,group:subjectGroup(n),grades:new Set()});if(x.grade_level!=null&&x.grade_level!=='')by.get(n).grades.add(Number(x.grade_level))}return [...by.values()].sort((a,b)=>a.name.localeCompare(b.name))}
function subjectClasses(){
 return '<div class="cqaa2-muted" id="cqaa2-tahfizh-hint" hidden>Tahfizh bukan mata pelajaran: pilih jenis <b>Guru Tahfizh</b> di atas lalu centang kelasnya.</div>'
 +'<div class="cqaa2-step">1. Kelas yang diajar</div><div class="cqaa2-chips">'+classChecks('mapelc')+'</div>'
 +'<div class="cqaa2-step">2. Kelompok mapel</div><div class="cqaa2-quick">'+[['umum','Umum'],['diniyyah','Diniyyah']].map(([g,l])=>'<button type="button" class="cqaa2-qbtn" data-mtab="'+g+'">'+l+'</button>').join('')+'</div>'
 +'<div class="cqaa2-step">3. Centang mapel</div><div class="cqaa2-muted" id="cqaa2-mapel-empty" hidden>Tidak ada mapel untuk kelompok/kelas ini.</div><div class="cqaa2-chips cqaa2-subjs">'+subjectNames().map(x=>'<label class="cqaa2-chip" data-mname="'+E(x.name)+'" data-sgroup="'+x.group+'" data-sgrades="'+[...x.grades].sort((a,b)=>a-b).join(',')+'"><input type="checkbox" data-mapel-subject value="'+E(x.name)+'"> '+E(x.name)+'</label>').join('')+'</div>'
 +'<div class="cqaa2-sum" id="cqaa2-mapel-sum"></div><div class="cqaa2-muted" id="cqaa2-mapel-existing"></div>'}
const M={tab:'umum'};
// Pasangan nama mapel × kelas → subject_id sesuai jenjang kelas. Kelas yang jenjangnya tidak punya mapel itu dilewati (dicatat di skipped).
function mapelPairs(){const cls=S.boot?.classes||[],subs=S.boot?.subjects||[],cids=vals('[data-mapelc-class]'),names=vals('[data-mapel-subject]'),out=[],skipped=[];
 for(const n of names){for(const cid of cids){const c=cls.find(x=>T(x.id)===cid),cg=c?.grade_level;const rows=subs.filter(x=>T(x.name)===n);
  const s=rows.find(x=>x.grade_level!=null&&x.grade_level!==''&&cg!=null&&cg!==''&&Number(x.grade_level)===Number(cg))||rows.find(x=>x.grade_level==null||x.grade_level==='')||(cg==null||cg===''?rows[0]:null);
  if(s)out.push({subject_id:T(s.id),class_id:cid});else skipped.push(n+' – '+(c?.name||cid))}}
 out.skipped=skipped;return out}
function refreshMapel(){const cls=S.boot?.classes||[],cids=vals('[data-mapelc-class]'),grades=new Set(cids.map(id=>cls.find(x=>T(x.id)===id)?.grade_level).filter(g=>g!=null&&g!=='').map(Number));let shown=0;
 document.querySelectorAll('#p-mapel label[data-mname]').forEach(l=>{const gs=l.dataset.sgrades?l.dataset.sgrades.split(',').map(Number):[];const ok=l.dataset.sgroup===M.tab&&(!gs.length||!grades.size||gs.some(g=>grades.has(g)));l.hidden=!ok;if(ok)shown++});
 document.querySelectorAll('[data-mtab]').forEach(b=>b.classList.toggle('on',b.dataset.mtab===M.tab));const e=document.getElementById('cqaa2-mapel-empty');if(e)e.hidden=shown>0;
 const names=vals('[data-mapel-subject]'),pairs=mapelPairs(),sum=document.getElementById('cqaa2-mapel-sum');
 if(sum)sum.innerHTML=!names.length&&!cids.length?'':'<b>'+names.length+' mapel × '+cids.length+' kelas = '+pairs.length+' penugasan</b>'+(names.length?'<br>'+names.map(E).join(', '):'')+(pairs.skipped.length?'<br><span class="cqaa2-muted">Dilewati (mapel tidak ada di jenjang kelas itu): '+E(pairs.skipped.join('; '))+'</span>':'')}
window.adminAssignmentMapelTabV2=function(g){M.tab=g;refreshMapel()};

function render(){
 const c=document.getElementById('content');if(!c)return;css();
 const teachers=(S.boot?.teachers||[]).filter(x=>!x.status||T(x.status).toUpperCase()==='AKTIF').map(x=>'<option value="'+E(x.id)+'">'+E(x.full_name)+'</option>').join('');
 c.innerHTML=`<div class="cqaa2"><div class="cqaa2-head"><div><div class="cqaa2-title">Penugasan Guru</div><div class="cqaa2-sub">${E(S.boot?.academic_year||'')} · Semester ${E(S.boot?.semester_no||'')}</div></div></div>
 <div class="cqaa2-note"><b>Multi-pilih aktif.</b> Satu guru dapat memiliki beberapa jenis penugasan sekaligus. Tugas berlaku untuk periode yang tampil. Role akses diatur di Guru &amp; Pengguna. Untuk mengakhiri tugas, gunakan <b>Nonaktifkan</b>; menghapus centang tidak menghapus tugas lama.</div>
 <div class="cqaa2-card cqaa2-filter" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px"><b style="font-size:11px">Filter</b>${[['','Semua'],['umum','Umum'],['diniyyah','Diniyyah'],['tahfizh','Tahfizh']].map(([g,l])=>'<button type="button" class="cqaa2-btn" data-fgroup="'+g+'" onclick="adminAssignmentFilterV2(this.dataset.fgroup,null)">'+l+'</button>').join('')}<select id="cqaa2-fclass" onchange="adminAssignmentFilterV2(null,this.value)" style="min-width:150px;border:1px solid #bfd3d0;border-radius:8px;padding:6px"><option value="">Semua kelas</option>${(S.boot?.classes||[]).map(x=>'<option value="'+E(x.id)+'">'+E(x.name)+'</option>').join('')}</select><span class="cqaa2-muted" id="cqaa2-fsum"></span></div>
 <div class="cqaa2-grid"><div class="cqaa2-card">
 <div class="cqaa2-field"><label>Guru</label><select id="cqaa2-teacher"><option value="">— Pilih guru —</option>${teachers}</select></div>
 <div class="cqaa2-field"><label>Pilih jenis penugasan</label><div class="cqaa2-types">
   <label class="cqaa2-type"><input type="checkbox" data-type="wali_kelas"> Wali Kelas</label>
   <label class="cqaa2-type"><input type="checkbox" data-type="guru_partner"> Guru Partner</label>
   <label class="cqaa2-type"><input type="checkbox" data-type="guru_mapel" checked> Guru Mapel</label>
   <label class="cqaa2-type"><input type="checkbox" data-type="guru_tahfizh"> Guru Tahfizh</label>
   <label class="cqaa2-type"><input type="checkbox" data-type="tugas_tambahan"> Tugas Tambahan</label>
 </div></div>
 <div id="p-wali" class="cqaa2-panel"><b>Wali Kelas</b><div class="cqaa2-muted">Boleh pilih lebih dari satu kelas.</div><div class="cqaa2-chips">${classChecks('wali')}</div></div>
 <div id="p-partner" class="cqaa2-panel"><b>Guru Partner</b><div class="cqaa2-muted">Maksimal 3 partner aktif per kelas.</div><div class="cqaa2-chips">${classChecks('partner')}</div></div>
 <div id="p-mapel" class="cqaa2-panel"><b>Guru Mapel</b><div class="cqaa2-muted">Centang kelas, pilih kelompok, lalu centang mapelnya. Setiap mapel ditugaskan ke semua kelas yang dicentang. Kalau mapel berbeda untuk kelas berbeda, simpan bertahap.</div>${subjectClasses()}</div>
 <div id="p-tahfizh" class="cqaa2-panel"><b>Guru Tahfizh</b><div class="cqaa2-muted">Pilih kelas yang menjadi cakupan Tahfizh.</div><div class="cqaa2-chips">${classChecks('tahfizh')}</div><div class="cqaa2-field" style="margin-top:9px"><label>Nama tim/halaqah (opsional)</label><input id="cqaa2-team" placeholder="Kosong = pertahankan tim yang ada"></div></div>
 <div id="p-extra" class="cqaa2-panel"><b>Tugas Tambahan</b><div class="cqaa2-field"><label>Nama tugas</label><input id="cqaa2-title" placeholder="Contoh: PIC UKS, jaga gerbang, koordinator kegiatan"></div></div>
 <div class="cqaa2-field"><label>Catatan umum (opsional)</label><textarea id="cqaa2-notes" rows="3"></textarea></div>
 <div id="cqaa2-status" class="cqaa2-muted"></div><div class="cqaa2-actions"><button class="cqaa2-btn" onclick="adminAssignmentResetV2()">Bersihkan</button><button class="cqaa2-btn pri" id="cqaa2-save" onclick="adminAssignmentSaveV2()">Simpan Semua Penugasan</button></div>
 </div><div class="cqaa2-card"><input id="cqaa2-search" class="cqaa2-search" placeholder="Cari guru, kelas, mapel, jenis tugas..." oninput="adminAssignmentDrawV2()"><label class="cqaa2-type"><input type="checkbox" id="cqaa2-history" onchange="adminAssignmentDrawV2()"> Tampilkan riwayat nonaktif</label><div id="cqaa2-list"></div></div></div></div>`;
 addQuickPick();toggle();document.getElementById('p-mapel')?.addEventListener('change',ev=>{if(ev.target.matches('[data-mapelc-class],[data-mapel-subject]'))refreshMapel()});document.querySelectorAll('[data-mtab]').forEach(b=>b.addEventListener('click',()=>adminAssignmentMapelTabV2(b.dataset.mtab)));document.querySelectorAll('[data-type]').forEach(x=>x.addEventListener('change',toggle));const ts=document.getElementById('cqaa2-teacher');if(ts)ts.addEventListener('change',applyExisting);applyFilter();
}
function applyExisting(){
  reset(false);
  const tid=document.getElementById('cqaa2-teacher')?.value||'';
  if(!tid)return;
  const op=S.boot?.operational||{};
  const checkType=t=>{const e=document.querySelector('[data-type="'+t+'"]');if(e)e.checked=true};
  const checkClasses=(rows,attr)=>{for(const r of rows||[]){if(T(r.teacher_id)!==tid)continue;const e=document.querySelector('['+attr+'][value="'+CSS.escape(T(r.class_id))+'"]');if(e)e.checked=true}};
  const partners=(op.partner||[]).filter(x=>T(x.teacher_id)===tid);
  if(partners.length){checkType('guru_partner');checkClasses(partners,'data-partner-class')}
  const tah=(op.tahfizh||[]).filter(x=>T(x.teacher_id)===tid);
  if(tah.length){checkType('guru_tahfizh');checkClasses(tah,'data-tahfizh-class');const teams=[...new Set(tah.map(x=>T(x.team_name)))];const team=teams.length===1?teams[0]:'';if(team&&document.getElementById('cqaa2-team'))document.getElementById('cqaa2-team').value=team}
  const wal=(op.walas||[]).filter(x=>T(x.homeroom_teacher_id)===tid);
  if(wal.length){checkType('wali_kelas');for(const r of wal){const e=document.querySelector('[data-wali-class][value="'+CSS.escape(T(r.class_id))+'"]');if(e)e.checked=true}}
  const map=(op.mapel||[]).filter(x=>T(x.teacher_id)===tid);
  {const cm=new Map((S.boot?.classes||[]).map(x=>[T(x.id),x.name])),sm=new Map((S.boot?.subjects||[]).map(x=>[T(x.id),x.name])),by=new Map();for(const r of map){const k=sm.get(T(r.subject_id))||'Mapel';if(!by.has(k))by.set(k,[]);by.get(k).push(cm.get(T(r.class_id))||'-')}
   const ex=document.getElementById('cqaa2-mapel-existing');if(ex)ex.innerHTML=map.length?'<b>Sudah diampu:</b> '+[...by].map(([k,v])=>E(k)+' ('+E(v.join(', '))+')').join(' · '):'';if(map.length)checkType('guru_mapel')}
  toggle();
}
function toggle(){const m={wali_kelas:'p-wali',guru_partner:'p-partner',guru_mapel:'p-mapel',guru_tahfizh:'p-tahfizh',tugas_tambahan:'p-extra'};document.querySelectorAll('[data-type]').forEach(x=>document.getElementById(m[x.dataset.type])?.classList.toggle('on',x.checked))}
function vals(sel){return [...document.querySelectorAll(sel+':checked')].map(x=>x.value)}
function buildItems(){
 const notes=T(document.getElementById('cqaa2-notes')?.value),out=[];
 const on=t=>document.querySelector('[data-type="'+t+'"]')?.checked;
 if(on('wali_kelas')) vals('[data-wali-class]').forEach(class_id=>out.push({assignment_type:'wali_kelas',class_id,notes}));
 if(on('guru_partner')) vals('[data-partner-class]').forEach(class_id=>out.push({assignment_type:'guru_partner',class_id,notes}));
 if(on('guru_tahfizh')) {const team_name=T(document.getElementById('cqaa2-team')?.value);vals('[data-tahfizh-class]').forEach(class_id=>out.push({assignment_type:'guru_tahfizh',class_id,team_name,notes}))}
 if(on('guru_mapel')) mapelPairs().forEach(x=>out.push({assignment_type:'guru_mapel',class_id:x.class_id,subject_id:x.subject_id,notes}));
 if(on('tugas_tambahan')) out.push({assignment_type:'tugas_tambahan',title:T(document.getElementById('cqaa2-title')?.value),notes});
 return out;
}
async function save(){
 const teacher_id=document.getElementById('cqaa2-teacher')?.value||'',items=buildItems(),st=document.getElementById('cqaa2-status'),btn=document.getElementById('cqaa2-save');
 if(!teacher_id){st.textContent='Pilih guru terlebih dahulu.';return}
 if(!items.length){st.textContent='Pilih jenis tugas dan scope kelas/mapel yang diperlukan.';return}
 if(items.some(x=>x.assignment_type==='tugas_tambahan'&&!x.title)){st.textContent='Nama tugas tambahan wajib diisi.';return}
 const replacements=items.filter(x=>x.assignment_type==='wali_kelas').filter(x=>(S.boot.operational?.walas||[]).some(w=>T(w.class_id)===x.class_id&&w.homeroom_teacher_id&&T(w.homeroom_teacher_id)!==teacher_id));
 if(replacements.length&&!confirm('Mengganti wali kelas untuk '+replacements.map(x=>S.boot.classes.find(c=>T(c.id)===x.class_id)?.name||x.class_id).join(', ')+'? Riwayat penugasan lama tetap disimpan.'))return;
 btn.disabled=true;st.textContent='Menyimpan dan menyinkronkan penugasan...';
 try{await api('assignment_save_many',{teacher_id,items,academic_year_id:S.boot.academic_year_id,semester_no:S.boot.semester_no});S.boot=await api('assignment_bootstrap');render();showToast?.('Penugasan berhasil disimpan dan disinkronkan');}
 catch(e){st.textContent=e.message||'Gagal menyimpan';btn.disabled=false}
}
function reset(clearTeacher=true){document.querySelectorAll('[data-type], [data-wali-class], [data-partner-class], [data-mapelc-class], [data-mapel-subject], [data-tahfizh-class]').forEach(x=>x.checked=false);const ex=document.getElementById('cqaa2-mapel-existing');if(ex)ex.innerHTML='';refreshMapel();['cqaa2-team','cqaa2-title','cqaa2-notes'].forEach(id=>{const e=document.getElementById(id);if(e)e.value=''});if(clearTeacher){const t=document.getElementById('cqaa2-teacher');if(t)t.value=''}const gm=document.querySelector('[data-type=guru_mapel]');if(gm)gm.checked=true;toggle()}
// Tombol pilih cepat di atas setiap daftar kelas: Semua / per jenjang / Kosongkan. Hanya kelas yang tampil (lolos filter) yang ikut dicentang.
function addQuickPick(){const cls=S.boot?.classes||[],gOf=id=>T(cls.find(x=>T(x.id)===id)?.grade_level);
 document.querySelectorAll('.cqaa2 .cqaa2-chips').forEach(box=>{if(box.classList.contains('cqaa2-subjs')||!box.querySelector('label[data-cid]'))return;const own=[...new Set([...box.querySelectorAll('label[data-cid]')].map(l=>gOf(l.dataset.cid)).filter(Boolean))].sort((a,b)=>Number(a)-Number(b));const bar=document.createElement('div');bar.className='cqaa2-quick';
  bar.innerHTML='<button type="button" class="cqaa2-qbtn" data-q="all">Semua</button>'+(own.length>1?own.map(g=>'<button type="button" class="cqaa2-qbtn" data-q="g" data-g="'+E(g)+'">Kelas '+E(g)+'</button>').join(''):'')+'<button type="button" class="cqaa2-qbtn" data-q="none">Kosongkan</button>';
  bar.addEventListener('click',ev=>{const b=ev.target.closest('[data-q]');if(!b)return;ev.preventDefault();const labels=[...box.querySelectorAll('label[data-cid]')].filter(l=>!l.hidden);
   const target=b.dataset.q==='g'?labels.filter(l=>gOf(l.dataset.cid)===b.dataset.g):labels;const val=b.dataset.q!=='none'&&!target.every(l=>l.querySelector('input')?.checked);
   target.forEach(l=>{const i=l.querySelector('input');if(i&&i.checked!==val){i.checked=val;i.dispatchEvent(new Event('change',{bubbles:true}))}})});
  box.parentNode.insertBefore(bar,box)})}
// Baris daftar penugasan lolos filter? Umum/Diniyyah = Guru Mapel dengan kelompok mapel itu; Tahfizh = Guru Tahfizh; Kelas = kelasnya.
function assignmentPass(x,sm){if(F.cls&&T(x.class_id)!==F.cls)return false;if(!F.group)return true;if(F.group==='tahfizh')return x.assignment_type==='guru_tahfizh';return x.assignment_type==='guru_mapel'&&subjectGroup(sm.get(x.subject_id))===F.group}
// Terapkan filter ke pilihan mapel/kelas (disembunyikan, bukan dihapus, agar centang yang ada tetap tersimpan) dan ke daftar.
function applyFilter(){const cg=F.cls?gradeOfClass(F.cls):null;let shown=0;
 if(F.group==='umum'||F.group==='diniyyah')M.tab=F.group;refreshMapel();shown=document.querySelectorAll('#p-mapel label[data-mname]:not([hidden])').length;
 ['#p-wali','#p-partner','#p-mapel','#p-tahfizh'].forEach(p=>document.querySelectorAll(p+' label[data-cid]').forEach(l=>{l.hidden=!!F.cls&&l.dataset.cid!==F.cls}));
 const h=document.getElementById('cqaa2-tahfizh-hint');if(h)h.hidden=F.group!=='tahfizh';
 document.querySelectorAll('[data-fgroup]').forEach(b=>{b.classList.toggle('pri',b.dataset.fgroup===F.group)});const sel=document.getElementById('cqaa2-fclass');if(sel&&sel.value!==F.cls)sel.value=F.cls;
 const s=document.getElementById('cqaa2-fsum');if(s)s.textContent=F.group==='tahfizh'?'':(F.group||F.cls)?shown+' mapel tampil':'';draw()}
window.adminAssignmentFilterV2=function(group,cls){if(group!==null&&group!==undefined)F.group=group;if(cls!==null&&cls!==undefined)F.cls=cls;applyFilter()};
function draw(){const root=document.getElementById('cqaa2-list');if(!root)return;const q=T(document.getElementById('cqaa2-search')?.value).toLowerCase(),tm=new Map((S.boot?.teachers||[]).map(x=>[x.id,x.full_name])),cm=new Map((S.boot?.classes||[]).map(x=>[x.id,x.name])),sm=new Map((S.boot?.subjects||[]).map(x=>[x.id,x.name]));const rows=(S.boot?.assignments||[]).filter(x=>x.is_active!==false||document.getElementById('cqaa2-history')?.checked).filter(x=>assignmentPass(x,sm)).filter(x=>[tm.get(x.teacher_id),typeLabel(x.assignment_type),cm.get(x.class_id),sm.get(x.subject_id),x.title,x.team_name,x.notes].join(' ').toLowerCase().includes(q));if(!rows.length){root.innerHTML='<div class="cqaa2-empty">Belum ada penugasan aktif.</div>';return}root.innerHTML='<div class="cqaa2-scroll"><table class="cqaa2-table"><thead><tr><th>Guru</th><th>Jenis</th><th>Kelas / Mapel</th><th>Status</th><th>Aksi</th></tr></thead><tbody>'+rows.map(x=>{const scope=x.assignment_type==='tugas_tambahan'?(x.title||'-'):[cm.get(x.class_id)||'-',x.assignment_type==='guru_mapel'?sm.get(x.subject_id):'',x.assignment_type==='guru_tahfizh'?x.team_name:''].filter(Boolean).join(' · ');return '<tr><td><b>'+E(tm.get(x.teacher_id)||'Guru')+'</b></td><td><span class="cqaa2-badge">'+E(typeLabel(x.assignment_type))+'</span></td><td>'+E(scope)+'</td><td>'+E(x.is_active===false?'Riwayat nonaktif':'Aktif')+'</td><td>'+ (x.is_active===false?'—':'<button class="cqaa2-btn" onclick="adminAssignmentDeactivateV2(\''+E(x.id)+'\')">Nonaktifkan</button>') + '</td></tr>'}).join('')+'</tbody></table></div>'}
async function deactivate(id){if(!confirm('Nonaktifkan penugasan ini? Role akun tidak akan berubah.'))return;try{await api('assignment_deactivate',{id,academic_year_id:S.boot.academic_year_id,semester_no:S.boot.semester_no});S.boot=await api('assignment_bootstrap');render()}catch(e){if(typeof showToast==='function')showToast(e.message,true)}}
async function load(){const c=document.getElementById('content');if(!c)return;css();c.innerHTML='<div class="card"><span class="spinner"></span> Memuat Penugasan...</div>';try{S.boot=await api('assignment_bootstrap');render()}catch(e){c.innerHTML='<div class="card">Penugasan belum dapat dimuat: '+E(e.message)+'</div>'}}
window.renderAdminAssignments=load;window.adminAssignmentSaveV2=save;window.adminAssignmentResetV2=reset;window.adminAssignmentDrawV2=draw;window.adminAssignmentDeactivateV2=deactivate;
})();