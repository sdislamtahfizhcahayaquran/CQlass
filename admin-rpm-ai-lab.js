(function(){
'use strict';
const admin=()=>{try{return String(currentUser?.role).toLowerCase()==='admin'}catch{return false}};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const download=(name,content,type)=>{const a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type}));a.href=url;a.download=name+'.'+(type==='text/html'?'html':'txt');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
async function call(action,payload={}){
 if(!admin())throw Error('Admin only');
 const token=typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token');
 if(!token)throw Error('Sesi tidak tersedia');
 const r=await fetch(SUPABASE_URL+'/functions/v1/rpm-ai-lab',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY,'x-session-token':token},body:JSON.stringify({action,...payload})});
 const d=await r.json().catch(()=>({}));if(!r.ok||!d.success){const err=Error(d.error||'HTTP '+r.status);err.usage=d.usage;throw err}return d;
}
window.renderAdminRpmAiLab=function(root){
 if(!admin()||!root)return;
 root.innerHTML=`<style>
 .rpm-lab{--ink:#17352d;--muted:#526960;--line:#dce8e1;--accent:#17654e;max-width:1240px;margin:0 auto;padding:clamp(14px,2.5vw,30px);color:var(--ink);background:#f3f7f4;border-radius:24px;font:inherit}
 .rpm-lab *{box-sizing:border-box}.rpm-lab [hidden]{display:none!important}
 .rpm-lab h1,.rpm-lab h2,.rpm-lab h3,.rpm-lab p{margin:0}.rpm-lab h2{font-size:20px;line-height:1.3}.rpm-lab h3{font-size:16px}
 .rpm-lab .rl-hero{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:22px;padding:clamp(22px,4vw,42px);border-radius:19px;color:#fff;background:radial-gradient(ellipse at 100% 0%,#318477,transparent 62%),linear-gradient(125deg,#102f28,#185948);box-shadow:0 10px 25px #12382e24}
 .rpm-lab .rl-hero h1{font-size:clamp(32px,5vw,48px);line-height:1.08;letter-spacing:-.045em;color:inherit}
 .rpm-lab .rl-hero p{margin-top:8px;color:#e0f0e9}
 .rpm-lab .rl-badge{border:1px solid #ffffff55;background:#ffffff18;border-radius:999px;padding:8px 12px;font-size:13px;font-weight:700}
 .rpm-lab .rl-nav{display:flex;flex-wrap:wrap;gap:6px;padding:5px;margin:22px 0 16px;border:1px solid var(--line);border-radius:14px;background:#eaf1ed;width:fit-content}
 .rpm-lab .rl-nav button{background:transparent;color:#3b5b4f;min-height:42px}
 .rpm-lab .rl-nav button[aria-current="true"]{background:#fff;color:#174b39;box-shadow:0 2px 6px #12382e1a}
 .rpm-lab .rl-work{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:16px;align-items:start}
 .rpm-lab .rl-card{min-width:0;background:#fff;border:1px solid var(--line);border-radius:17px;padding:clamp(16px,2.4vw,24px);box-shadow:0 4px 14px #17352d08}
 .rpm-lab .rl-card>h2{margin-bottom:14px}.rpm-lab .rl-card>h3{margin-top:18px}
 .rpm-lab .rl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
 .rpm-lab .rl-wide{grid-column:1/-1}.rpm-lab label{display:grid;gap:6px;min-width:0;font-weight:650;font-size:13px}
 .rpm-lab input,.rpm-lab select,.rpm-lab textarea{width:100%;min-width:0;min-height:42px;border:1px solid #bacdc3;background:#fff;color:var(--ink);border-radius:9px;padding:9px 11px;font:inherit;font-weight:400}
 .rpm-lab textarea{resize:vertical}.rpm-lab input[readonly],.rpm-lab textarea[readonly],.rpm-lab select:disabled{background:#f3f7f4;color:#526960}
 .rpm-lab button{min-height:41px;border:0;border-radius:9px;background:var(--accent);color:#fff;padding:9px 14px;font:inherit;font-weight:700;cursor:pointer}
 .rpm-lab button:disabled{opacity:.55;cursor:default}.rpm-lab button:focus-visible,.rpm-lab input:focus-visible,.rpm-lab select:focus-visible,.rpm-lab textarea:focus-visible,.rpm-lab summary:focus-visible{outline:2px solid #218569;outline-offset:2px}
 .rpm-lab .rl-note{color:var(--muted);font-size:13px;line-height:1.5}.rpm-lab .rl-actions,.rpm-lab #rl-result h2+p{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
 .rpm-lab .rl-extra{margin-top:16px;border-top:1px solid var(--line);padding-top:14px}.rpm-lab summary{width:fit-content;cursor:pointer;font-weight:700}.rpm-lab details[open] summary{margin-bottom:12px}
 .rpm-lab pre{margin:14px 0 0;max-height:450px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;font-size:14px;line-height:1.55;padding:14px;border-radius:10px;background:#f0f6f2}
 .rpm-lab .rl-placeholder{padding:18px;border:1px dashed #b9cec2;border-radius:10px;background:#f9fbfa}
 .rpm-lab .rl-usage{margin:16px 0}.rpm-lab .rl-kpis{display:flex;gap:12px;flex-wrap:wrap;margin:10px 0;color:var(--muted);font-size:13px}.rpm-lab .rl-kpis b{color:var(--ink)}
 .rpm-lab .rl-confirm{display:flex;align-items:flex-start;margin:12px 0;color:var(--muted)}.rpm-lab .rl-confirm input{width:auto;min-height:auto}
 .rpm-lab #rl-result{margin-top:16px}.rpm-lab #rl-result li{margin:8px 0}.rpm-lab .rl-quiz button{margin:6px 6px 0 0}
 @media(max-width:850px){.rpm-lab .rl-work{grid-template-columns:minmax(0,1fr)}}
 @media(max-width:530px){.rpm-lab .rl-grid{grid-template-columns:minmax(0,1fr)}.rpm-lab .rl-nav{width:100%}.rpm-lab .rl-nav button{flex:1}}
 
 .rpm-lab{max-width:1440px;background:#fbf8ef;border:1px solid #e9e4d5;border-radius:18px;color:#142d22}
 .rpm-lab .rl-hero{position:relative;overflow:hidden;background:#f6f3e7;color:#153d2c;border:1px solid #e5e4d5;border-radius:13px;box-shadow:none;padding:23px 25px;isolation:isolate}
 .rpm-lab .rl-hero:after{content:"";position:absolute;z-index:-1;inset:0 0 0 auto;width:155px;opacity:.65;background:radial-gradient(circle at 100% 0,#edc469 0 42px,transparent 43px),radial-gradient(circle at 47% 100%,#a9c6a3 0 51px,transparent 52px),radial-gradient(circle at 4% 0,#eec0a9 0 24px,transparent 25px)}
 .rpm-lab .rl-hero h1{font-size:clamp(25px,3.3vw,39px);letter-spacing:-.035em}.rpm-lab .rl-hero p{color:#405e50;font-size:14px}
 .rpm-lab .rl-badge{color:#19432c;background:#e1ecdb;border:1px solid #cfdfc8}
 .rpm-lab .rl-nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));width:auto;border:0;background:none;padding:0;gap:10px;margin:15px 0}
 .rpm-lab .rl-nav button{display:flex;align-items:center;text-align:left;gap:9px;min-width:0;min-height:84px;padding:12px 10px;border:2px solid transparent;border-radius:12px;color:#17352a;background:var(--tile);box-shadow:0 2px 6px #26392c0d;line-height:1.22;font-size:clamp(12px,1.25vw,15px)}
 .rpm-lab .rl-nav button[aria-current="true"]{background:var(--tile);border-color:#286546;box-shadow:0 2px 6px #26392c16}
 .rpm-lab .rl-icon{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;border-radius:9px;background:#ffffff8f;color:var(--tone);font-size:20px;line-height:1}.rpm-lab .rl-icon svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
 .rpm-lab .rl-work{grid-template-columns:minmax(245px,1fr) minmax(0,1.8fr);gap:13px;align-items:stretch}
 .rpm-lab .rl-card{padding:18px;border-color:#dce4d7;background:#fffefb;border-radius:13px}
 .rpm-lab .rl-work>.rl-card>h2{margin:-18px -18px 16px;padding:13px 18px;background:#e5eddf;border-radius:12px 12px 0 0;color:#173a28;font-size:17px}
 .rpm-lab .rl-work .rl-grid{gap:11px}.rpm-lab input,.rpm-lab select,.rpm-lab textarea{border-color:#c3cec2}
 .rpm-lab .rl-work .rl-actions button{width:100%;background:#195737}
 .rpm-lab .rl-paper{min-height:320px;background:linear-gradient(145deg,#fffefb,#fcfbf5)}
 .rpm-lab .rl-doc{margin-top:21px}.rpm-lab .rl-doc h3{font-size:clamp(21px,3vw,32px);margin-bottom:12px;color:#163b29;overflow-wrap:anywhere}
 .rpm-lab .rl-doc dl{margin:0}.rpm-lab .rl-doc dt{padding:11px 0 4px;border-top:1px solid #e5eadf;color:#225a3e;font-weight:750;font-size:13px}
 .rpm-lab .rl-doc dd{margin:0 0 13px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.5}
 .rpm-lab #rl-proposal-output{max-height:none;background:transparent;padding:0}
 .rpm-lab #rl-result[data-output="slides"] [data-output-section]:not([data-output-section="slides"]),
 .rpm-lab #rl-result[data-output="assessment"] [data-output-section]:not([data-output-section="assessment"]),
 .rpm-lab #rl-result[data-output="game"] [data-output-section]:not([data-output-section="game"]){display:none}
 @media(max-width:1050px){.rpm-lab .rl-nav{grid-template-columns:repeat(auto-fit,minmax(125px,1fr))}}
 @media(max-width:850px){.rpm-lab .rl-work{grid-template-columns:minmax(0,1fr)}.rpm-lab .rl-paper{min-height:230px}}
 @media(max-width:530px){.rpm-lab .rl-nav{grid-template-columns:repeat(2,minmax(0,1fr))}.rpm-lab .rl-nav button{min-height:61px}.rpm-lab .rl-hero{padding:17px}}
 .rpm-lab .rl-outputs{margin:18px 0 0;padding:0;border:0;min-inline-size:0}
 .rpm-lab .rl-outputs legend{margin-bottom:8px;padding:0;color:#173a28;font-size:14px;font-weight:750}
 .rpm-lab .rl-output-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
 .rpm-lab .rl-output-grid label{display:flex;align-items:center;gap:8px;min-height:44px;padding:8px 10px;background:#fff;border:1px solid #d6e1d9;border-radius:9px;cursor:pointer}
 .rpm-lab .rl-output-grid label:has(input:checked){border-color:#478060;background:#edf5ec;color:#174c32}
 .rpm-lab .rl-output-grid input,.rpm-lab .rl-confirm input{flex:0 0 16px;width:16px;height:16px;min-height:0;margin:0;accent-color:#246645}
 .rpm-lab .rl-output-grid span{overflow-wrap:anywhere}
 .rpm-lab .rl-confirm{gap:8px;align-items:flex-start;line-height:1.4}
 @media(max-width:345px){.rpm-lab .rl-output-grid{grid-template-columns:1fr}}
 </style>
 <div class="rpm-lab">
  <header class="rl-hero"><div><h1>Buat Materi Pembelajaran</h1><p>CQ AI</p></div></header>
  <nav class="rl-nav" aria-label="Fitur CQ AI"><button type="button" data-view="rpm" aria-current="true" aria-controls="rl-rpm" style="--tile:#e4f1df;--tone:#357a44"><span class="rl-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 3h14v18H5zM8 8h8m-8 4h8m-8 4h5"/></svg></span><span>Rencana Pembelajaran</span></button>
<button type="button" data-view="slides" aria-current="false" aria-controls="rl-rpm" style="--tile:#e1eff8;--tone:#317494"><span class="rl-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 5h18v12H3zM10 8l5 3-5 3zM8 21l4-4 4 4"/></svg></span><span>Slide Pembelajaran</span></button>
<button type="button" data-view="assessment" aria-current="false" aria-controls="rl-rpm" style="--tile:#f7e3da;--tone:#a54e34"><span class="rl-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5H5v16h14V5h-3M8 3h8v4H8zM8 12l1 1 2-2m2 2h3m-8 4l1 1 2-2m2 2h3"/></svg></span><span>Asesmen</span></button>
<button type="button" data-view="game" aria-current="false" aria-controls="rl-rpm" style="--tile:#faefd0;--tone:#866300"><span class="rl-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M7 8h10c3 0 5 6 4 8s-3 1-5-1H8c-2 2-4 3-5 1s1-8 4-8zm1 2v4m-2-2h4m5 0h.1m2 1h.1"/></svg></span><span>Game Edukasi</span></button>
<button type="button" data-view="proposal" aria-current="false" aria-controls="rl-proposal-view" style="--tile:#eee7f5;--tone:#70528a"><span class="rl-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/></svg></span><span>Proposal Kegiatan</span></button></nav>
  <section class="rl-work" id="rl-rpm" data-panel="rpm" aria-label="Rencana pembelajaran">
   <div class="rl-card">
    <h2>Pengaturan Materi</h2>
    <div class="rl-grid">
     <label>Guru pengampu<select id="rl-teacher" disabled></select></label>
     <label>Mata pelajaran<select id="rl-subject" disabled></select></label>
     <label id="rl-class-choice" hidden>Kelas<select id="rl-class" disabled></select></label>
     <label id="rl-class-fixed">Kelas<input id="rl-class-display" value="—" readonly></label>
     <label>Semester aktif<input id="rl-sem" readonly></label>
     <label class="rl-wide">TP dari CQlass<select id="rl-tp-select" disabled></select></label>
     <p class="rl-note rl-wide" id="rl-context" role="status">Memuat penugasan…</p>
     <label class="rl-wide">Tujuan pembelajaran<textarea id="rl-tp" rows="2" readonly></textarea></label>
     <label class="rl-wide">Bahasa keluaran<select id="rl-language"><option value="id">Indonesia</option><option value="en">Inggris</option><option value="ar">Arab</option><option value="id_en">Indonesia + Inggris</option><option value="id_ar">Indonesia + Arab</option></select></label>
    </div>
    <details class="rl-extra"><summary>Tambahkan konteks pembelajaran</summary><div class="rl-grid">
     <label>LP / target mingguan<textarea id="rl-lp" rows="3"></textarea></label>
     <label>ATP<textarea id="rl-atp" rows="3"></textarea></label>
     
    </div></details>
    <fieldset class="rl-outputs"><legend>Materi pendamping</legend>
     <div class="rl-output-grid">
      <label><input type="checkbox" value="lkpd" data-extra><span>LKPD</span></label>
      <label><input type="checkbox" value="assessment" data-extra><span>Asesmen</span></label>
      <label><input type="checkbox" value="slides" data-extra><span>PowerPoint</span></label>
      <label><input type="checkbox" value="quiz" data-extra><span>Game edukasi</span></label>
     </div>
    </fieldset>
    <label class="rl-confirm"><input type="checkbox" id="rl-confirm"> Saya hanya memakai data latihan tanpa identitas siswa.</label>
    <label class="rl-extra">Arahan tambahan (opsional)<textarea id="rl-conditions" rows="3" maxlength="1900" placeholder="Contoh: buat dua tingkat latihan dan gunakan contoh dari lingkungan sekolah."></textarea></label>
    <div class="rl-actions"><button type="button" id="rl-live" disabled>Buat dengan AI</button></div>
    <p id="rl-live-status" class="rl-note" role="status">Memeriksa akses AI…</p><p id="rl-live-help" class="rl-note" aria-live="polite" hidden></p>
   </div>
   <div class="rl-card rl-paper"><h2>Diskusi dengan CQ AI</h2>
    <div id="rl-chat-log" aria-live="polite" style="max-height:420px;overflow:auto;white-space:pre-wrap;line-height:1.5"><p class="rl-note">Tanya ide kegiatan, soal, atau cara menyampaikan materi. Jangan tulis identitas siswa.</p></div>
    <label class="rl-extra">Pesan<textarea id="rl-chat-input" rows="3" maxlength="3000"></textarea></label>
    <div class="rl-actions"><button type="button" id="rl-chat-send">Kirim</button><button type="button" id="rl-chat-use" hidden>Pakai jawaban untuk RPM</button></div>
   </div>
  </section>
  <section class="rl-work" id="rl-proposal-view" data-panel="proposal" aria-label="Proposal kegiatan" hidden>
   <div class="rl-card"><h2>Proposal kegiatan</h2><div class="rl-grid">
    <label class="rl-wide">Nama kegiatan<input id="rl-proposal-title" placeholder="Contoh: Qur’an Fair"></label>
    <label>Sasaran<input id="rl-proposal-audience"></label><label>Tanggal dan tempat<input id="rl-proposal-date"></label>
    <label class="rl-wide">Rencana kegiatan dan anggaran<textarea id="rl-proposal-details" rows="5"></textarea></label>
   </div><div class="rl-actions"><button type="button" id="rl-proposal">Buat Kerangka Proposal</button></div></div>
   <div class="rl-card rl-paper"><h2>Kerangka Proposal</h2><p class="rl-note rl-placeholder" id="rl-proposal-empty">Isi nama kegiatan untuk membuat kerangka.</p><pre id="rl-proposal-output" aria-live="polite" hidden></pre></div>
  </section>
<div id="rl-result" aria-live="polite"></div>
 </div>`;
 const page=root.querySelector('.rpm-lab'), $=id=>page.querySelector('#rl-'+id);
 const viewButtons=[...page.querySelectorAll('[data-view]')];
 const panels=[...page.querySelectorAll('[data-panel]')];
 viewButtons.forEach(button=>button.addEventListener('click',()=>{
   viewButtons.forEach(item=>item.setAttribute('aria-current',String(item===button)));
   const view=button.dataset.view;
   const proposal=view==='proposal';
   panels.forEach(panel=>{panel.hidden=panel.dataset.panel!==(proposal?'proposal':'rpm')});
   $('result').hidden=proposal;
   const extra={slides:'slides',assessment:'assessment',game:'quiz'}[view];
   if(extra)page.querySelector('[data-extra][value="'+extra+'"]').checked=true;
 }));
 let live=false, busy=false, enabled=false, items=[], assignments=[], selected=null, semester=null, revision=0, count={requests:0,input_tokens:0,output_tokens:0};
 const active=()=>admin()&&page.isConnected;
 const status=t=>{if(active())$('live-status').textContent=t};
 const setButtons=()=>{
   if(!active())return;
   $('live').disabled=busy||!live||!$('confirm').checked||!valid();
   const help=$('live-help');
   const missing=!selected?'Pilih guru, mapel, dan kelas.'
     :!$('tp-select').value||!$('tp').value.trim()?'Pilih tujuan pembelajaran (TP).'
     :!$('confirm').checked?'Centang konfirmasi penggunaan data latihan.':'';
   help.hidden=busy||!live||!missing;
   help.textContent=help.hidden?'':missing;
 };
 function usage(){}
 $('confirm').onchange=setButtons;
 const context=t=>{if(active())$('context').textContent=t};
 const valid=()=>Boolean(selected&&$('tp-select').value&&$('tp').value.trim());
 const options=(id,rows,placeholder)=>{
   const field=$(id);
   field.replaceChildren(new Option(placeholder,''));
   rows.forEach(([key,label])=>field.add(new Option(label,key)));
   field.disabled=!rows.length;
   if(rows.length===1)field.value=String(rows[0][0]);
 };
 const unique=(rows,key,label)=>[...new Map(rows.map(x=>[x[key],x[label]])).entries()];
 const resetPreview=()=>setButtons();
 const subjectKey=row=>String(row.subject_name||'').trim().toLowerCase();
 const subjectRows=()=>assignments.filter(row=>row.teacher_id===$('teacher').value&&subjectKey(row)===$('subject').value);
 async function selectClass(){
   const version=++revision;
   const rows=subjectRows().filter(row=>String(row.grade_level)===$('class').value);
   selected=rows[0]||null;
   items=[];$('tp').value='';
   options('tp-select',[],'Pilih TP');
   resetPreview();
   if(!selected){context('Pilih guru, mapel, dan tingkat kelas.');return}
   const assignment=selected;
   context('Memuat TP…');
   try{
     const result=await call('objectives',{grade:assignment.grade_level,semester_no:semester});
     if(!active()||version!==revision)return;
     const subjectIds=new Set(rows.map(row=>String(row.subject_id)));
     const matching=(result.items||[]).filter(item=>subjectIds.has(String(item.subject_id)));
     items=[...new Map(matching.map(item=>[JSON.stringify([item.description?.trim(),item.topic?.trim()||'']),item])).values()];
     options('tp-select',items.map(x=>[x.id,x.description]),items.length?'Pilih TP':'Belum ada TP untuk mapel ini');
     selectTp();
     context(items.length?'TP diambil dari Master TP CQlass.':'Belum ada TP aktif untuk penugasan ini.');
   }catch(e){if(version===revision)context('TP gagal dimuat: '+e.message)}
 }
 const selectedTp=()=>items.find(x=>String(x.id)===$('tp-select').value);
 const topic=()=>selectedTp()?.topic?.trim()||$('tp').value.trim();
 function selectTp(){
   const item=selectedTp();
   $('tp').value=item?.description||'';
   resetPreview();
 }
 function selectSubject(){
   const grades=[...new Set(subjectRows().map(row=>Number(row.grade_level)))].sort((a,b)=>a-b);
   options('class',grades.map(grade=>[grade,'Kelas '+grade]),'Pilih kelas');
   $('class-choice').hidden=grades.length<2;
   $('class-fixed').hidden=grades.length>=2;
   $('class-display').value=grades.length===1?'Kelas '+grades[0]:'—';
   selectClass();
 }
 function selectTeacher(){
   const rows=assignments.filter(row=>row.teacher_id===$('teacher').value&&subjectKey(row));
   options('subject',[...new Map(rows.map(row=>[subjectKey(row),row.subject_name.trim()]))],'Pilih mapel');
   selectSubject();
 }
 $('teacher').onchange=selectTeacher;
 $('subject').onchange=selectSubject;
 $('class').onchange=selectClass;
 $('tp-select').onchange=selectTp;
 for(const id of ['lp','atp','conditions','language'])$(id).oninput=resetPreview;
 page.querySelectorAll('[data-extra]').forEach(el=>el.onchange=resetPreview);
 function payload(){
   return {language:$('language').value,extras:[...page.querySelectorAll('[data-extra]:checked')].map(el=>el.value),grade:selected.grade_level,subject:selected.subject_name,topic:topic().slice(0,200),lp:$('lp').value,tp:$('tp').value,atp:$('atp').value,conditions:$('conditions').value.trim()?'Arahan pembelajaran: '+$('conditions').value.trim():'',confirm_simulated_data:$('confirm').checked};
 }

 const history=[];
 async function ask(){
   const text=$('chat-input').value.trim();
   if(!text||$('chat-send').disabled||!active())return;
   const bubble=(who,content)=>{const p=document.createElement('p');p.dir='auto';p.style.margin='0 0 10px';const b=document.createElement('b');b.textContent=who+': ';p.append(b,content);$('chat-log').append(p);$('chat-log').scrollTop=$('chat-log').scrollHeight;return p};
   const mine=bubble('Anda',text);history.push({role:'user',content:text});
   $('chat-input').value='';$('chat-send').disabled=true;
   try{
     const r=await fetch(SUPABASE_URL+'/functions/v1/cq-ai-chat',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY,'x-session-token':typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token')},body:JSON.stringify({messages:history.slice(-11).map(m=>({role:m.role,content:m.content.slice(0,8000)}))})});
     const d=await r.json().catch(()=>({}));
     if(!r.ok||!d.success)throw Error(d.error||'HTTP '+r.status);
     history.push({role:'assistant',content:d.reply});bubble('CQ AI',d.reply);$('chat-use').hidden=false;
   }catch(e){history.pop();mine.remove();$('chat-input').value=text;bubble('Gagal',e.message)}
   finally{$('chat-send').disabled=false}
 }
 $('chat-send').onclick=ask;
 $('chat-use').onclick=()=>{const last=history.filter(m=>m.role==='assistant').pop();if(last){$('conditions').value=last.content.slice(0,1900);setButtons()}};
 $('proposal').onclick=()=>{
   const title=$('proposal-title').value.trim();
   if(!title){$('proposal-title').focus();return}
   $('proposal-empty').hidden=true;
   $('proposal-output').hidden=false;
   const audience=$('proposal-audience').value.trim()||'[Isi sasaran]';
   const date=$('proposal-date').value.trim()||'[Isi tanggal dan tempat]';
   const details=$('proposal-details').value.trim()||'[Isi rencana dan anggaran]';
   $('proposal-output').textContent=[
     'PROPOSAL KEGIATAN','SD ISLAM TAHFIZH CAHAYA QUR’AN',title,'',
     '1. Latar belakang dan tujuan','[Uraikan kebutuhan dan hasil yang diharapkan]','',
     '2. Sasaran, waktu, dan tempat',audience,date,'',
     '3. Panitia dan penanggung jawab','[Isi susunan panitia]','',
     '4. Teknis, rundown, dan rencana anggaran',details,'',
     '5. Penutup dan pengesahan','[Isi permohonan persetujuan dan penanda tangan]'
   ].join('\n');
 };
 Promise.resolve().then(()=>academicGridRequest('bootstrap')).then(d=>{
   if(!active())return;
   assignments=(d.assignments||[]).filter(x=>x.teacher_id&&x.grade_level&&x.subject_id);
   semester=d.semester_no;
   $('sem').value=[d.academic_year,semester&&'Semester '+semester].filter(Boolean).join(' · ');
   options('teacher',unique(assignments,'teacher_id','teacher_name').sort((a,b)=>String(a[1]).localeCompare(String(b[1]),'id')),'Pilih guru');
   selectTeacher();
   if(!assignments.length)context('Belum ada penugasan mengajar pada semester aktif.');
 }).catch(e=>context('Penugasan gagal dimuat: '+e.message));
 async function powerPoint(slides,language){
   const url='https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
   if(!window.PptxGenJS&&typeof window.pptxgen!=='function'){
     await new Promise((resolve,reject)=>{
       const script=document.createElement('script');
       script.src=url;script.onload=resolve;
       script.onerror=()=>{script.remove();reject(Error('Pustaka PowerPoint gagal dimuat.'))};
       document.head.append(script);
     });
   }
   const PowerPoint=window.PptxGenJS||window.pptxgen;
   const ppt=new PowerPoint();
   ppt.layout='LAYOUT_WIDE';ppt.author='SD Islam Tahfizh Cahaya Qur’an';
   const rtl=language==='ar', align=rtl?'right':'left';
   slides.forEach((item,i)=>{
     const slide=ppt.addSlide();slide.background={color:'F5F7EF'};
     slide.addText(item.title,{x:.75,y:.65,w:11.8,h:1.4,fontSize:32,bold:true,color:'18523B',align,rtlMode:rtl,fit:'shrink'});
     slide.addText(item.body,{x:.75,y:2.25,w:11.8,h:4,fontSize:23,color:'17352D',align,rtlMode:rtl,valign:'top',fit:'shrink'});
     slide.addText(String(i+1),{x:11.7,y:6.8,w:.7,h:.3,align:'right',fontSize:11,color:'526960'});
     slide.addNotes(item.visual);
   });
   await ppt.writeFile({fileName:'CQ-AI-Slide-Pembelajaran.pptx'});
 }
 // Editor dokumen: hasil AI bisa diedit dulu, baru disimpan ke Word atau PDF.
 const DOC_CSS='@page{size:A4;margin:2cm}body{font-family:Tahoma,sans-serif;font-size:11pt;line-height:1.5;color:#000}h1{font-size:14pt;text-align:center}h2{font-size:12pt;margin:12pt 0 4pt}p{margin:0 0 6pt}table{border-collapse:collapse;width:100%}td,th{border:1px solid #000;padding:4pt;vertical-align:top}';
 const toHtml=text=>String(text).split(/\n+/).map(l=>l.replace(/\*\*|^#+\s*/g,'').trim()).filter(Boolean).map(l=>(l.length<80&&(/:$/.test(l)||/^([IVX]+|[A-H])\.\s/.test(l)))?'<h2>'+esc(l)+'</h2>':'<p>'+esc(l)+'</p>').join('');
 const docPage=(title,body,dir)=>'<!doctype html><html dir="'+dir+'"><head><meta charset="utf-8"><title>'+esc(title)+'</title><style>'+DOC_CSS+'</style></head><body><h1>'+esc(title)+'</h1>'+body+'</body></html>';
 function saveWord(title,editor,dir){
   const a=document.createElement('a'),url=URL.createObjectURL(new Blob(['\ufeff',docPage(title,editor.innerHTML,dir)],{type:'application/msword'}));
   a.href=url;a.download='CQ-AI-'+title.replace(/\s+/g,'-')+'.doc';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function savePdf(title,editor,dir){
   const w=window.open('','_blank');
   if(!w)throw Error('Izinkan pop-up untuk menyimpan PDF.');
   w.document.write(docPage(title,editor.innerHTML,dir));w.document.close();
   setTimeout(()=>{w.focus();w.print()},300);
 }
 function show(d,language){
   if(!active())return;
   const o=d.output, el=$('result');
   el.innerHTML='<div class="rl-card"><h2>'+(d.mode==='simulation'?'Contoh · Diagram Batang':'Hasil AI · tinjau sebelum digunakan')+'</h2></div>';
   const card=el.firstElementChild;
   const section=(key,label,exportAction)=>{
     const block=document.createElement('section');block.dataset.outputSection=key;
     const heading=document.createElement('h3');heading.textContent=label;block.append(heading);
     const actions=document.createElement('div');actions.className='rl-actions';
     const button=document.createElement('button');button.type='button';button.textContent=exportAction.label;
     button.onclick=async()=>{button.disabled=true;try{await exportAction.run()}catch(e){status(e.message)}finally{button.disabled=false}};
     actions.append(button);block.append(actions);card.append(block);
     return block;
   };
   for(const [key,label] of [['rpm','RPM'],['lkpd','LKPD'],['assessment','Asesmen dan Rubrik']]){
     if(!o[key])continue;
     const dir=language==='ar'?'rtl':'auto';
     const block=section(key,label,{label:'Simpan Word',run:()=>saveWord(label,editor,dir)});
     const pdf=document.createElement('button');pdf.type='button';pdf.textContent='Simpan PDF';
     pdf.onclick=()=>{try{savePdf(label,editor,dir)}catch(e){status(e.message)}};
     block.querySelector('.rl-actions').append(pdf);
     const editor=document.createElement('div');editor.dir=dir;editor.contentEditable='true';editor.setAttribute('aria-label','Edit '+label);
     editor.style.cssText='background:#fff;color:#000;border:1px solid #9bb5a9;border-radius:8px;padding:16px;font-family:Tahoma,sans-serif;line-height:1.5;max-height:60vh;overflow:auto';
     editor.innerHTML=toHtml(o[key]);
     block.append(editor);
   }
   if(o.slides){
     const block=section('slides','Slide Pembelajaran',{label:'Unduh PowerPoint (.pptx)',run:()=>powerPoint(o.slides,language)});
     const list=document.createElement('ol');
     list.innerHTML=o.slides.map(item=>'<li dir="auto"><b>'+esc(item.title)+'</b> — '+esc(item.body)+'</li>').join('');
     block.append(list);
   }
   if(o.quiz){
     const block=section('game','Game Edukasi',{label:'Unduh Game (.html)',run:()=>download('CQ-AI-Game',gameHtml(o.quiz),'text/html')});
     const box=document.createElement('div');box.className='rl-quiz';block.append(box);
     let index=0,score=0;
     function quiz(){
       box.replaceChildren();
       const item=o.quiz[index];
       if(!item){box.textContent='Skor '+score+'/'+o.quiz.length;return}
       const q=document.createElement('p');q.dir='auto';q.textContent=item.question;box.append(q);
       item.options.forEach((option,i)=>{
         const button=document.createElement('button');button.type='button';button.textContent=option;
         button.onclick=()=>{if(i===item.answer)score++;index++;quiz()};box.append(button);
       });
     }
     quiz();
   }
 }
 function gameHtml(quiz){const data=JSON.stringify(quiz).replace(/</g,'\\u003c');return '<!doctype html><meta charset="utf-8"><title>Game RPM</title><style>body{font:20px Arial;margin:4%;background:#e8f4f1;color:#173b39}button{display:block;margin:12px;padding:14px;background:#0a6e6e;color:white;border:0;border-radius:9px}</style><h1>Game Pembelajaran</h1><main></main><script>const qs='+data+';let i=0,score=0;const m=document.querySelector("main");function draw(){m.replaceChildren();const q=qs[i];if(!q){m.textContent="Skor "+score+"/"+qs.length;return}const p=document.createElement("p");p.textContent=q.question;m.append(p);q.options.forEach((o,n)=>{const b=document.createElement("button");b.textContent=o;b.onclick=()=>{if(n===q.answer)score++;m.replaceChildren();const p=document.createElement("p");p.textContent=(n===q.answer?"Benar! ":"Coba lagi lain kali. ")+q.explanation;m.append(p);const next=document.createElement("button");next.textContent="Lanjut";next.onclick=()=>{i++;draw()};m.append(next)};m.append(b)})}draw();<\/script>'}
 async function run(action){if(busy||!enabled||!active()||(action==='generate'&&(!live||!$('confirm').checked||!valid())))return;busy=true;setButtons();status('Memproses…');$('result').replaceChildren();try{const p=action==='mock'?{}:payload();const d=await call(action,p);usage(d.usage);show(d,p.language);status('Selesai'+(d.duration_ms?' · '+Math.round(d.duration_ms/1000)+' detik':''))}catch(e){usage(e.usage);status(({output_truncated:'Jawaban AI terpotong. Coba buat RPM dengan lebih sedikit materi pendamping.',invalid_output_format:'Format jawaban AI belum sesuai. Coba buat ulang.',invalid_or_truncated_output:'Jawaban AI belum lengkap. Coba buat ulang.'})[e.message]||'Gagal: '+e.message)}finally{busy=false;setButtons()}}
 $('live').onclick=()=>run('generate');
 call('status').then(d=>{if(!active())return;enabled=true;live=d.supports_options===true&&d.live===true;status(live?'AI siap digunakan':d.reason==='live_disabled'?'Pembuatan materi sedang dijeda di pengaturan server.':d.reason==='secret_missing'?'Pembuatan materi belum tersedia karena kunci API belum terbaca di server.':'AI live belum aktif');setButtons()}).catch(e=>status('Backend belum siap: '+e.message));
};
})();
