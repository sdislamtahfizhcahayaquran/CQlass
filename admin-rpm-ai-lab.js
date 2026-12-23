(function(){
'use strict';
// Beta release is simulation-only until production authorization tests pass.
const BETA_SIMULATION_ONLY=true;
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
 root.innerHTML=`<style>.rpm-lab{max-width:1200px;margin:auto;color:#173b39}.rpm-lab .rl-card{background:#fff;border:1px solid #dce6e5;border-radius:16px;padding:20px;margin:12px 0}.rpm-lab .rl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}.rpm-lab label{display:block;font-weight:700;font-size:13px}.rpm-lab input,.rpm-lab select,.rpm-lab textarea{width:100%;box-sizing:border-box;margin-top:5px;border:1px solid #b9d5d1;border-radius:8px;padding:10px;font:inherit}.rpm-lab input[type=checkbox]{width:auto}.rpm-lab button{border:0;border-radius:9px;background:#0a6e6e;color:#fff;padding:10px 14px;margin:5px;cursor:pointer;font-weight:700}.rpm-lab button:disabled{opacity:.5;cursor:default}.rpm-lab pre{white-space:pre-wrap;font:inherit;line-height:1.6}.rpm-lab .rl-secondary{background:#e8f4f1;color:#115b59}.rpm-lab .rl-kpi{background:#e8f4f1;padding:14px;border-radius:12px}.rpm-lab .rl-kpi b{font-size:24px;display:block}</style>
 <div class="rpm-lab"><h1>CQ AI · Uji Coba</h1><p>Khusus Admin · RPM 1 pertemuan (2 JP / 60 menit)</p><div class="rl-card"><p id="rl-status" role="status">Memeriksa akses server…</p><div class="rl-grid"><div class="rl-kpi">Request dilaporkan sesi ini<b id="rl-requests">0</b></div><div class="rl-kpi">Input token dilaporkan<b id="rl-in">0</b></div><div class="rl-kpi">Output token dilaporkan<b id="rl-out">0</b></div></div><p>Counter hanya sesi halaman ini, bukan sisa kuota provider. <a href="https://gateway.olagon.com/dashboard" target="_blank" rel="noopener noreferrer">Lihat kuota Olagon</a></p></div>
 <div class="rl-card"><h2>Kurikulum & kondisi kelas</h2><div class="rl-grid">
 <label>Guru pengampu<select id="rl-teacher" disabled></select></label><label>Mapel<select id="rl-subject" disabled></select></label><label>Rombel<select id="rl-class" disabled></select></label><label>Semester aktif<input id="rl-sem" readonly></label><label>Materi<input id="rl-topic"></label></div>
 <label>TP dari CQlass<select id="rl-tp-select" disabled></select></label><p id="rl-context" role="status">Memuat penugasan…</p>
 <div class="rl-grid"><label>LP / target pacing (simulasi/manual)<textarea id="rl-lp" rows="4"></textarea></label><label>Tujuan Pembelajaran<textarea id="rl-tp" rows="4" readonly></textarea></label><label>ATP (simulasi/manual)<textarea id="rl-atp" rows="4"></textarea></label><label>Kondisi kelas (tanpa identitas siswa)<textarea id="rl-conditions" rows="4"></textarea></label></div>
 <label><input type="checkbox" id="rl-confirm"> Saya hanya menggunakan data simulasi/tanpa identitas siswa; teks ini dikirim ke Olagon ketika memilih generate AI.</label><p>Simulasi menampilkan contoh tetap Matematika kelas IV (diagram batang); isian di atas belum menghasilkan dokumen baru. Olagon live dikunci selama Beta.</p><p><button id="rl-preview" disabled>Pratinjau Request RPM</button><button id="rl-mock" disabled>Jalankan simulasi contoh</button><button id="rl-live" disabled>Generate dengan Olagon</button></p></div><pre id="rl-request" hidden></pre><div id="rl-result"></div><div class="rl-card"><h2>Proposal Kegiatan</h2><div class="rl-grid"><label>Nama kegiatan<input id="rl-proposal-title"></label><label>Sasaran<input id="rl-proposal-audience"></label><label>Tanggal dan tempat<input id="rl-proposal-date"></label><label>Rencana kegiatan dan anggaran<textarea id="rl-proposal-details" rows="3"></textarea></label></div><button id="rl-proposal">Buat Kerangka Proposal</button><pre id="rl-proposal-output" aria-live="polite"></pre></div></div>`;
 const page=root.querySelector('.rpm-lab'), $=id=>page.querySelector('#rl-'+id);
 let output=null, live=false, busy=false, enabled=false, items=[], assignments=[], selected=null, semester=null, revision=0, count={requests:0,input_tokens:0,output_tokens:0};
 const active=()=>admin()&&page.isConnected;
 const status=t=>{if(active())$('status').textContent=t};
 const setButtons=()=>{if(!active())return;$('mock').disabled=busy||!enabled;$('live').disabled=busy||!live||!$('confirm').checked||!valid();$('preview').disabled=busy||!valid()};
 function usage(u){if(!u)return;for(const k in count)count[k]+=Number(u[k])||0;if(active()){$('requests').textContent=count.requests;$('in').textContent=count.input_tokens;$('out').textContent=count.output_tokens}}
 $('confirm').onchange=setButtons;
 const context=t=>{if(active())$('context').textContent=t};
 const valid=()=>Boolean(selected&&$('tp-select').value&&$('tp').value.trim()&&$('topic').value.trim());
 const options=(id,rows,placeholder)=>{
   const field=$(id);
   field.replaceChildren(new Option(placeholder,''));
   rows.forEach(([key,label])=>field.add(new Option(label,key)));
   field.disabled=!rows.length;
   if(rows.length===1)field.value=String(rows[0][0]);
 };
 const unique=(rows,key,label)=>[...new Map(rows.map(x=>[x[key],x[label]])).entries()];
 const resetPreview=()=>{$('request').hidden=true;$('request').textContent='';setButtons()};
 async function selectClass(){
   const version=++revision;
   selected=assignments.find(x=>x.id===$('class').value)||null;
   items=[];$('tp').value='';$('topic').value='';
   options('tp-select',[],'Pilih TP');
   resetPreview();
   if(!selected){context('Pilih guru, mapel, dan rombel.');return}
   const assignment=selected;
   context('Memuat TP…');
   try{
     const result=await call('objectives',{grade:assignment.grade_level,semester_no:semester});
     if(!active()||version!==revision)return;
     items=(result.items||[]).filter(x=>String(x.subject_id)===String(assignment.subject_id));
     options('tp-select',items.map(x=>[x.id,x.description]),items.length?'Pilih TP':'Belum ada TP untuk mapel ini');
     selectTp();
     context(items.length?'TP diambil dari Master TP CQlass.':'Belum ada TP aktif untuk penugasan ini.');
   }catch(e){if(version===revision)context('TP gagal dimuat: '+e.message)}
 }
 function selectTp(){
   const item=items.find(x=>String(x.id)===$('tp-select').value);
   $('tp').value=item?.description||'';$('topic').value=item?.topic||'';
   resetPreview();
 }
 function selectSubject(){
   const rows=assignments.filter(x=>x.teacher_id===$('teacher').value&&x.subject_id===$('subject').value);
   const classes=[...new Map(rows.map(x=>[x.class_id,x])).values()];
   options('class',classes.map(x=>[x.id,x.class_name]),'Pilih rombel');
   selectClass();
 }
 function selectTeacher(){
   options('subject',unique(assignments.filter(x=>x.teacher_id===$('teacher').value),'subject_id','subject_name'),'Pilih mapel');
   selectSubject();
 }
 $('teacher').onchange=selectTeacher;
 $('subject').onchange=selectSubject;
 $('class').onchange=selectClass;
 $('tp-select').onchange=selectTp;
 for(const id of ['topic','lp','atp','conditions'])$(id).oninput=resetPreview;
 function payload(){
   return {grade:selected.grade_level,subject:selected.subject_name,topic:$('topic').value.trim(),lp:$('lp').value,tp:$('tp').value,atp:$('atp').value,conditions:$('conditions').value,confirm_simulated_data:$('confirm').checked};
 }
 $('preview').onclick=()=>{
   if(!valid())return;
   const {confirm_simulated_data,...input}=payload();
   $('request').textContent=JSON.stringify({jenis:'RPM',rombel:selected.class_name,semester,pertemuan:1,durasi_menit:60,...input,dalil:'Carikan ayat atau hadis sahih yang relevan. Cantumkan rujukan yang dapat dicek dan hubungan dengan materi. Hilangkan dalil jika rujukan tidak pasti.'},null,2);
   $('request').hidden=false;
 };
 $('proposal').onclick=()=>{
   const title=$('proposal-title').value.trim();
   if(!title){$('proposal-output').textContent='Isi nama kegiatan.';$('proposal-title').focus();return}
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
 academicGridRequest('bootstrap').then(d=>{
   if(!active())return;
   assignments=(d.assignments||[]).filter(x=>x.teacher_id&&x.grade_level&&x.subject_id);
   semester=d.semester_no;
   $('sem').value=[d.academic_year,semester&&'Semester '+semester].filter(Boolean).join(' · ');
   options('teacher',unique(assignments,'teacher_id','teacher_name').sort((a,b)=>a[1].localeCompare(b[1],'id')),'Pilih guru');
   selectTeacher();
   if(!assignments.length)context('Belum ada penugasan mengajar pada semester aktif.');
 }).catch(e=>context('Penugasan gagal dimuat: '+e.message));
 function show(d){if(!active())return;output=d.output;const el=$('result');el.innerHTML='<div class="rl-card"><h2>'+ (d.mode==='simulation'?'Hasil simulasi tetap: Diagram Batang IV':'Hasil AI · perlu validasi guru')+'</h2><p><button data-action="text">Unduh RPM + LKPD + asesmen (.txt)</button><button data-action="slides">Unduh slide HTML 16:9</button><button data-action="game">Unduh game HTML</button></p><h3>RPM</h3><pre></pre><h3>LKPD</h3><pre></pre><h3>Asesmen & rubrik</h3><pre></pre><h3>Rancangan slide</h3><ol></ol><h3>Pratinjau game</h3><div class="rl-quiz"></div></div>';const pre=el.querySelectorAll('pre');['rpm','lkpd','assessment'].forEach((k,i)=>pre[i].textContent=output[k]);el.querySelector('ol').innerHTML=output.slides.map(s=>'<li><b>'+esc(s.title)+'</b> — '+esc(s.body)+'<br><small>Visual: '+esc(s.visual)+'</small></li>').join('');let qi=0,score=0;
 function quiz(){const q=output.quiz[qi],box=el.querySelector('.rl-quiz');box.replaceChildren();if(!q){box.textContent='Skor '+score+'/'+output.quiz.length;return}const p=document.createElement('p');p.textContent=q.question;box.append(p);q.options.forEach((o,i)=>{const b=document.createElement('button');b.textContent=o;b.onclick=()=>{if(!active())return;if(i===q.answer)score++;qi++;quiz()};box.append(b)})}quiz();
 el.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>{if(!active())return;const action=b.dataset.action;if(action==='text')download('RPM-LKPD-Asesmen',[output.rpm,output.lkpd,output.assessment].join('\n\n'),'text/plain;charset=utf-8');if(action==='slides')download('RPM-Slide-16x9','<!doctype html><meta charset="utf-8"><title>RPM Slide</title><style>body{margin:0;background:#dcebe7;font:24px Arial}section{box-sizing:border-box;width:min(100%,1280px);aspect-ratio:16/9;background:white;margin:16px auto;padding:6%;break-after:page;display:flex;flex-direction:column;justify-content:center}h1{color:#0a6e6e}@media print{section{margin:0;width:100%;break-after:page}}</style>'+output.slides.map(s=>'<section><h1>'+esc(s.title)+'</h1><p>'+esc(s.body)+'</p><small>Visual: '+esc(s.visual)+'</small></section>').join(''),'text/html');if(action==='game')download('RPM-Game',gameHtml(output.quiz),'text/html')});
 }
 function gameHtml(quiz){const data=JSON.stringify(quiz).replace(/</g,'\\u003c');return '<!doctype html><meta charset="utf-8"><title>Game RPM</title><style>body{font:20px Arial;margin:4%;background:#e8f4f1;color:#173b39}button{display:block;margin:12px;padding:14px;background:#0a6e6e;color:white;border:0;border-radius:9px}</style><h1>Game Pembelajaran</h1><main></main><script>const qs='+data+';let i=0,score=0;const m=document.querySelector("main");function draw(){m.replaceChildren();const q=qs[i];if(!q){m.textContent="Skor "+score+"/"+qs.length;return}const p=document.createElement("p");p.textContent=q.question;m.append(p);q.options.forEach((o,n)=>{const b=document.createElement("button");b.textContent=o;b.onclick=()=>{if(n===q.answer)score++;m.replaceChildren();const p=document.createElement("p");p.textContent=(n===q.answer?"Benar! ":"Coba lagi lain kali. ")+q.explanation;m.append(p);const next=document.createElement("button");next.textContent="Lanjut";next.onclick=()=>{i++;draw()};m.append(next)};m.append(b)})}draw();<\/script>'}
 async function run(action){if(busy||!enabled||!active()||(action==='generate'&&(!live||!$('confirm').checked||!valid())))return;busy=true;setButtons();status('Memproses…');$('result').replaceChildren();try{const p=action==='mock'?{}:payload();const d=await call(action,p);usage(d.usage);show(d);status('Selesai'+(d.duration_ms?' · '+Math.round(d.duration_ms/1000)+' detik':''))}catch(e){usage(e.usage);status('Gagal: '+e.message)}finally{busy=false;setButtons()}}
 $('mock').onclick=()=>run('mock');$('live').onclick=()=>run('generate');
 call('status').then(d=>{if(!active())return;enabled=true;live=!BETA_SIMULATION_ONLY&&d.live;status(live?'Server terhubung · live tersedia':'Server terhubung · simulasi saja');setButtons()}).catch(e=>status('Backend belum siap: '+e.message));
};
})();
