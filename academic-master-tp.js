/* CQlass — Kabid Akademik Master TP
   Akademik: lihat, tambah, edit TP, plus upload Excel TP Indonesia/English (master-upload-tools.js).
   Sekaligus keluarkan role Akademik dari grup sidebar Kesiswaan. */
(function(){
  'use strict';
  if(window.__cqAcademicMasterTp) return;

  const BASE=(typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co')+'/functions/v1/academic-master-tp';
  const KEY=(typeof SUPABASE_ANON_KEY!=='undefined'&&SUPABASE_ANON_KEY)?SUPABASE_ANON_KEY:'sb_publishable_3HyNVUYXakILMKo2SK-DJw_ka7-Yx93';
  const S={boot:null,items:[],deleted:[],editing:null,semester:1,grade:1,subjectId:''};

  function norm(v){return String(v||'').trim().toLowerCase().replace(/[\s-]+/g,'_')}
  function isAcademic(){
    try{
      const u=currentUser||{};
      const vals=[u.role,u.role_code,u.primary_role].concat(Array.isArray(u.roles)?u.roles:[]).map(norm);
      return vals.some(r=>r==='akademik'||r==='kabid_akademik'||r.includes('kabid_akademik'));
    }catch(_){return false}
  }
  function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]))}
  function token(){return localStorage.getItem('cqlass_session_token')||''}
  async function api(body){
    const t=token(); if(!t) throw Error('Sesi CQlass tidak ditemukan. Silakan login ulang.');
    const r=await fetch(BASE,{method:'POST',headers:{'Content-Type':'application/json','apikey':KEY,'Authorization':'Bearer '+KEY,'x-session-token':t},body:JSON.stringify(body)});
    const j=await r.json().catch(()=>({}));
    if(!r.ok||j.success===false){const e=new Error(j.error||'Proses gagal.');e.payload=j;e.status=r.status;throw e}return j;
  }

  function enforceScope(){
    try{
      if(typeof MODULE_GROUPS==='undefined'||!Array.isArray(MODULE_GROUPS)) return false;
      const kg=MODULE_GROUPS.find(g=>g&&g.id==='kesiswaan');
      if(kg){
        kg.roles=(Array.isArray(kg.roles)?kg.roles:[]).filter(r=>norm(r)!=='akademik'&&norm(r)!=='kabid_akademik');
        if(Array.isArray(kg.items)) kg.items.forEach(it=>{if(it&&Array.isArray(it.roles))it.roles=it.roles.filter(r=>norm(r)!=='akademik'&&norm(r)!=='kabid_akademik')});
      }
      let ag=MODULE_GROUPS.find(g=>g&&g.id==='akademik');
      if(!ag){ag={id:'akademik',label:'Akademik',roles:['akademik'],items:[]};MODULE_GROUPS.push(ag)}
      if(!Array.isArray(ag.roles))ag.roles=[]; if(!ag.roles.includes('akademik'))ag.roles.push('akademik');
      if(!Array.isArray(ag.items))ag.items=[];
      let it=ag.items.find(x=>x&&x.id==='master-tp-akademik');
      const def={id:'master-tp-akademik',label:'Master TP',roles:['akademik'],built:true,render:window.renderAcademicMasterTP};
      if(it)Object.assign(it,def); else{
        const rapor=ag.items.findIndex(x=>x&&x.id==='rapor');
        if(rapor>=0)ag.items.splice(rapor,0,def);else ag.items.push(def);
      }
      return true;
    }catch(e){console.warn('Scope Master TP Akademik:',e);return false}
  }

  function css(){
    if(document.getElementById('cq-ak-tp-css'))return;
    const x=document.createElement('style');x.id='cq-ak-tp-css';x.textContent=`
      .aktp{font-family:Inter,system-ui,sans-serif;color:#17343a}.aktp-head{display:flex;justify-content:space-between;gap:14px;align-items:flex-start;margin-bottom:14px}.aktp-head h2{margin:0;font-size:22px}.aktp-sub{font-size:11px;color:#71868a;margin-top:4px}.aktp-grid{display:grid;grid-template-columns:1.45fr .8fr;gap:14px}.aktp-card{background:#fff;border:1px solid #dfe9e8;border-radius:15px;padding:15px}.aktp-row{display:flex;gap:9px;flex-wrap:wrap;margin-bottom:12px}.aktp-field{flex:1;min-width:145px}.aktp-field label{display:block;font-size:10px;font-weight:800;color:#657c80;margin-bottom:5px}.aktp-field select,.aktp-field input,.aktp-field textarea{width:100%;border:1px solid #cad9d8;border-radius:9px;background:#fff;padding:9px 10px;font:inherit;font-size:12px}.aktp-field select,.aktp-field input{height:39px}.aktp-field textarea{min-height:118px;resize:vertical}.aktp-btn{border:0;border-radius:9px;background:#0b7773;color:white;font-weight:800;padding:10px 13px;cursor:pointer}.aktp-btn.alt{background:#e8f3f2;color:#0b6d69}.aktp-btn.warn{background:#a66f10}.aktp-note{font-size:10.5px;line-height:1.5;color:#73878a;background:#f5f9f9;border-radius:9px;padding:9px 10px;margin-bottom:11px}.aktp-table{overflow:auto;max-height:560px;border:1px solid #e1eae9;border-radius:10px}.aktp table{width:100%;border-collapse:collapse;min-width:650px}.aktp th,.aktp td{font-size:10.5px;text-align:left;padding:8px;border-bottom:1px solid #e8efee;vertical-align:top}.aktp th{position:sticky;top:0;background:#eef5f4;z-index:1}.aktp-badge{display:inline-block;padding:4px 7px;border-radius:999px;background:#e8f3f2;color:#0b6d69;font-weight:900}.aktp-status{font-size:11px;padding:9px 10px;border-radius:9px;background:#eef6f5;margin-bottom:11px}.aktp-status.err{background:#fff0f0;color:#9b3030}.aktp-empty{padding:24px;text-align:center;color:#829497;font-size:11px}.aktp-en{margin-top:4px;color:#5f7d80;font-style:italic;font-size:10px}.aktp-en.missing{color:#a66f10}.aktp-act{display:flex;gap:5px;justify-content:flex-end;white-space:nowrap}.aktp-sbtn{border:1px solid #d5e3e2;background:#fff;color:#0b6d69;border-radius:7px;padding:5px 9px;font-weight:800;font-size:10.5px;cursor:pointer}.aktp-sbtn:hover{background:#eef6f5}.aktp-sbtn.del{color:#a33a3a;border-color:#efd3d3}.aktp-sbtn.del:hover{background:#fff3f3}.aktp-used{display:inline-block;margin-top:4px;font-size:9.5px;font-weight:800;color:#6c7f83;background:#f1f5f5;border-radius:999px;padding:2px 7px;white-space:nowrap}.aktp tr.editing td{background:#fffbea}.aktp-trash{margin:10px;border:1px dashed #d9e3e2;border-radius:10px;padding:8px 10px;font-size:10.5px;color:#6c8084}.aktp-trash summary{cursor:pointer;font-weight:800}.aktp-trash-row{display:flex;gap:8px;align-items:flex-start;justify-content:space-between;padding:7px 0;border-top:1px solid #eef3f3}.aktp-status button{margin-left:8px;border:0;background:#0b7773;color:#fff;border-radius:7px;padding:4px 10px;font-weight:800;font-size:10.5px;cursor:pointer}@media(max-width:900px){.aktp-grid{grid-template-columns:1fr}}
    `;document.head.appendChild(x);
  }
  function subjectsForGrade(g){
    return (S.boot?.subjects||[]).map(x=>({name:x.name,grade:x.grades.find(y=>+y.grade_level===+g)})).filter(x=>x.grade).sort((a,b)=>a.name.localeCompare(b.name,'id'));
  }
  function status(msg,err,action){const el=document.getElementById('aktp-status');if(!el)return;el.textContent=msg;el.className='aktp-status'+(err?' err':'');if(action){const b=document.createElement('button');b.textContent=action.label;b.onclick=action.run;el.appendChild(b)}}
  function fillSubjectOptions(){
    const sel=document.getElementById('aktp-subject');if(!sel)return;const list=subjectsForGrade(S.grade);
    if(!list.some(x=>x.grade.subject_id===S.subjectId))S.subjectId=list[0]?.grade.subject_id||'';
    sel.innerHTML=list.map(x=>`<option value="${x.grade.subject_id}"${x.grade.subject_id===S.subjectId?' selected':''}>${esc(x.name)}</option>`).join('');
  }
  async function loadList(quiet){
    if(!quiet)status('Memuat TP...',false);
    try{
      const j=await api({action:'list_objectives',with_meta:true,semester_no:S.semester,grade_level:S.grade,subject_id:S.subjectId});S.items=j.items||[];S.deleted=j.deleted||[];drawTable();if(!quiet)status(`${S.items.length} TP ditemukan.`,false);
    }catch(e){status(e.message,true)}
  }
  function drawTable(){
    const box=document.getElementById('aktp-list');if(!box)return;
    const used=n=>n?`<div class="aktp-used">Dipakai ${n} nilai</div>`:'<div class="aktp-used">Belum ada nilai</div>';
    const trash=S.deleted.length?`<details class="aktp-trash"><summary>TP terhapus (${S.deleted.length}) — bisa dipulihkan</summary>${S.deleted.map(x=>`<div class="aktp-trash-row"><div><b>TP${+x.sort_order||'-'}</b> ${esc(x.topic?x.topic+' — ':'')}${esc(x.description||'')}${x.score_count?` <span class="aktp-used">${x.score_count} nilai tersimpan</span>`:''}</div><button class="aktp-sbtn" data-restore="${x.id}">Pulihkan</button></div>`).join('')}</details>`:'';
    if(!S.items.length){box.innerHTML='<div class="aktp-empty">Belum ada TP pada pilihan ini.</div>'+trash;bindRestore(box);return}
    box.innerHTML='<table><thead><tr><th>TP</th><th>Topik / Materi</th><th>Tujuan Pembelajaran</th><th></th></tr></thead><tbody>'+S.items.map(x=>`<tr class="${S.editing&&S.editing.id===x.id?'editing':''}"><td><span class="aktp-badge">TP${+x.sort_order||'-'}</span>${used(x.score_count)}</td><td>${esc(x.topic||'-')}</td><td>${esc(x.description||'')}${x.description_en?`<div class="aktp-en">EN: ${esc(x.description_en)}</div>`:'<div class="aktp-en missing">EN: belum diterjemahkan</div>'}</td><td><div class="aktp-act"><button class="aktp-sbtn" data-edit="${x.id}">Edit</button><button class="aktp-sbtn del" data-del="${x.id}">Hapus</button></div></td></tr>`).join('')+'</tbody></table>'+trash;
    box.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(b.dataset.edit));
    box.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>removeTp(b.dataset.del));
    bindRestore(box);
  }
  function bindRestore(box){box.querySelectorAll('[data-restore]').forEach(b=>b.onclick=()=>restoreTp(b.dataset.restore))}
  async function removeTp(id){
    const x=S.items.find(a=>a.id===id);if(!x)return;
    const txt=String(x.description||''),short=txt.length>120?txt.slice(0,117)+'...':txt;
    const warn=x.score_count?`\n\nTP ini sudah dipakai ${x.score_count} nilai siswa. Kolomnya hilang dari input nilai, Legger, dan rapor, tetapi nilainya tetap tersimpan.`:'';
    if(!confirm(`Hapus TP${x.sort_order}?\n\n"${short}"${warn}\n\nTP terhapus bisa dipulihkan dari daftar "TP terhapus".`))return;
    status('Menghapus TP...',false);
    try{await api({action:'delete_objective',id,force:true})}catch(e){status(e.message,true);return}
    if(S.editing&&S.editing.id===id)clearForm();
    await loadList(true);
    status(`TP${x.sort_order} dihapus.`,false,{label:'Batalkan',run:()=>restoreTp(id)});
  }
  async function restoreTp(id){
    status('Memulihkan TP...',false);
    try{await api({action:'restore_objective',id});await loadList(true);const x=S.items.find(a=>a.id===id);status(`TP${x?x.sort_order:''} dipulihkan.`,false)}catch(e){status(e.message,true)}
  }
  function clearForm(){S.editing=null;document.getElementById('aktp-form-title').textContent='Tambah TP';document.getElementById('aktp-order').value='';document.getElementById('aktp-topic').value='';document.getElementById('aktp-desc').value='';document.getElementById('aktp-desc-en').value='';document.getElementById('aktp-cancel').style.display='none';document.getElementById('aktp-del').style.display='none';drawTable()}
  function edit(id){const x=S.items.find(a=>a.id===id);if(!x)return;S.editing=x;document.getElementById('aktp-form-title').textContent=`Edit TP${x.sort_order}`;document.getElementById('aktp-order').value=x.sort_order||'';document.getElementById('aktp-topic').value=x.topic||'';document.getElementById('aktp-desc').value=x.description||'';document.getElementById('aktp-desc-en').value=x.description_en||'';document.getElementById('aktp-cancel').style.display='inline-block';document.getElementById('aktp-del').style.display='inline-block';drawTable();setTimeout(()=>document.getElementById('aktp-desc').focus(),250);document.getElementById('aktp-form').scrollIntoView({behavior:'smooth',block:'start'})}
  async function save(force){
    const body={action:'save_objective',id:S.editing?.id||'',semester_no:S.semester,grade_level:S.grade,subject_id:S.subjectId,sort_order:+document.getElementById('aktp-order').value,topic:document.getElementById('aktp-topic').value.trim(),description:document.getElementById('aktp-desc').value.trim(),description_en:document.getElementById('aktp-desc-en').value.trim(),force:Boolean(force)};
    if(!body.sort_order||!body.description){status('Urutan TP dan Tujuan Pembelajaran wajib diisi.',true);return}
    status('Menyimpan TP...',false);
    try{const wasEdit=!!S.editing;await api(body);clearForm();await loadList(true);status(wasEdit?'Perubahan TP tersimpan.':'TP baru tersimpan.',false)}catch(e){
      if(e.payload?.warning&&e.payload?.warning_code==='order_has_scores'){
        const ok=confirm(`${e.message}\n\nTetap ubah urutan TP?`);if(ok)return save(true);
      }
      status(e.message,true);
    }
  }

  window.renderAcademicMasterTP=async function(container){
    if(!isAcademic()){if(container)container.innerHTML='<div class="card">Menu ini khusus Kabid Akademik.</div>';return}
    css();
    container=container||document.getElementById('content');if(!container)return;
    container.innerHTML=`<div class="aktp"><div class="aktp-head"><div><h2>Master Tujuan Pembelajaran</h2><div class="aktp-sub">Kelola TP kelas 1–6: tempel banyak TP dari Excel/Word, upload Excel (Indonesia & English), atau tambah/edit satu per satu. Mapel tiap kelas dan KKM diatur di Alat Master TP.</div></div></div><div id="aktp-upload"></div><div id="aktp-status" class="aktp-status">Memuat master TP...</div><div class="aktp-grid"><div class="aktp-card"><div class="aktp-row"><div class="aktp-field"><label>Semester</label><select id="aktp-sem"><option value="1">Semester 1</option><option value="2">Semester 2</option></select></div><div class="aktp-field"><label>Kelas</label><select id="aktp-grade">${[1,2,3,4,5,6].map(n=>`<option value="${n}">Kelas ${n}</option>`).join('')}</select></div><div class="aktp-field"><label>Mapel</label><select id="aktp-subject"></select></div></div><div id="aktp-list" class="aktp-table"><div class="aktp-empty">Memuat...</div></div></div><div id="aktp-form" class="aktp-card"><h3 id="aktp-form-title" style="margin:0 0 5px">Tambah TP</h3><div class="aktp-note">Edit teks/topik aman karena ID TP tetap. Jika urutan TP yang sudah memiliki nilai diubah, sistem akan memberi peringatan karena posisi TP di Legger ikut berubah.</div><div class="aktp-field"><label>Urutan TP</label><input id="aktp-order" inputmode="numeric" placeholder="Contoh: 5"></div><div class="aktp-field" style="margin-top:9px"><label>Topik / Materi</label><input id="aktp-topic" placeholder="Materi atau topik"></div><div class="aktp-field" style="margin-top:9px"><label>Tujuan Pembelajaran</label><textarea id="aktp-desc" placeholder="Tuliskan tujuan pembelajaran..."></textarea></div><div class="aktp-field" style="margin-top:9px"><label>Tujuan Pembelajaran (English) — dipakai di rapor bahasa Inggris</label><textarea id="aktp-desc-en" style="min-height:90px" placeholder="Students are able to... (kosongkan bila belum ada; rapor English memakai teks Indonesia)"></textarea></div><div style="display:flex;gap:8px;margin-top:10px"><button id="aktp-save" class="aktp-btn">Simpan TP</button><button id="aktp-cancel" class="aktp-btn alt" style="display:none">Batal Edit</button><button id="aktp-del" class="aktp-btn alt" style="display:none;margin-left:auto;color:#a33a3a;background:#fff3f3">Hapus TP ini</button></div></div></div></div>`;
    try{
      await loadBoot();
      S.semester=+S.boot.active_semester||1;S.grade=1;document.getElementById('aktp-sem').value=String(S.semester);document.getElementById('aktp-grade').value='1';fillSubjectOptions();
      document.getElementById('aktp-sem').onchange=async e=>{S.semester=+e.target.value;clearForm();await loadList()};
      document.getElementById('aktp-grade').onchange=async e=>{S.grade=+e.target.value;S.subjectId='';fillSubjectOptions();clearForm();await loadList()};
      document.getElementById('aktp-subject').onchange=async e=>{S.subjectId=e.target.value;clearForm();await loadList()};
      document.getElementById('aktp-save').onclick=()=>save(false);document.getElementById('aktp-form').addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();save(false)}else if(e.key==='Escape'&&S.editing)clearForm()});document.getElementById('aktp-cancel').onclick=clearForm;document.getElementById('aktp-del').onclick=()=>S.editing&&removeTp(S.editing.id);
      if(typeof window.cqTpUploadPanel==='function')window.cqTpUploadPanel(document.getElementById('aktp-upload'),{semester:S.semester,onDone:async kind=>{if(kind==='subjects'){await loadBoot();fillSubjectOptions()}await loadList()}});
      await loadList();
    }catch(e){status(e.message,true)}
  };
  async function loadBoot(){
      S.boot=await api({action:'bootstrap'});
      // Backend lama menyembunyikan Tajwid dari bootstrap. Pulihkan hanya master subject
      // yang memang sudah ada agar dapat dipilih untuk membuat TP; tidak mengubah nilai.
      const tajwidGrades=[
        {grade_level:4,subject_id:'f0079185-add0-4a91-8e3d-98c95bbc1ee2',subject_code:'TJW-4'},
        {grade_level:5,subject_id:'1754e09f-5bf3-4d0e-acf5-6c33ce9f1da0',subject_code:'TJW-5'},
        {grade_level:6,subject_id:'0b2407c6-8ef7-4b5b-a430-bb72205cccc4',subject_code:'TJW-6'}
      ];
      if(!Array.isArray(S.boot.subjects))S.boot.subjects=[];
      let tajwid=S.boot.subjects.find(x=>String(x.name||'').trim().toLowerCase()==='tajwid');
      if(!tajwid){tajwid={name:'Tajwid',grades:[]};S.boot.subjects.push(tajwid)}
      const have=new Set((tajwid.grades||[]).map(x=>+x.grade_level));
      tajwidGrades.forEach(x=>{if(!have.has(+x.grade_level))tajwid.grades.push(x)});
      tajwid.grades.sort((a,b)=>+a.grade_level-+b.grade_level);
      S.boot.subjects.sort((a,b)=>String(a.name||'').localeCompare(String(b.name||''),'id'));
  }

  function install(){
    enforceScope();
    if(isAcademic()&&typeof renderSidebar==='function')setTimeout(()=>{enforceScope();renderSidebar()},50);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
  window.__cqAcademicMasterTp=true;
})();
