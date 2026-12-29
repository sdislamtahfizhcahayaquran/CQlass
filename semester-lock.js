(function(){
'use strict';
const x=v=>String(v??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const MOD={nilai:'Nilai mapel',rapor:'Catatan rapor',kehadiran:'Kehadiran',ekskul:'Ekskul / Pramuka',pjbl:'PjBL',bilingual:'Bilingual',tahfizh:'Tahfizh'};
const token=()=>typeof getAuthToken==='function'?getAuthToken():localStorage.getItem('cqlass_session_token');
async function api(action,payload={}){
 const r=await fetch(SUPABASE_URL+'/rest/v1/rpc/semester_edit_api',{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY},body:JSON.stringify({p_session_token:token(),p_action:action,p_payload:payload})});
 const d=await r.json();if(!r.ok||!d.success)throw Error(d.error||d.message||'HTTP '+r.status);return d;
}
const btn=document.createElement('button');btn.type='button';btn.textContent='Izin edit Semester 1';btn.hidden=true;
btn.style.cssText='position:fixed;left:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:9000;padding:9px 14px;border-radius:20px;border:0;background:#0a6e6e;color:#fff;font:600 13px Tahoma,sans-serif;box-shadow:0 2px 8px #0004';
const dlg=document.createElement('dialog');dlg.style.cssText='width:min(520px,94vw);max-height:85vh;border:1px solid #9bb5a9;border-radius:12px;padding:16px;font:14px Tahoma,sans-serif';
document.body.append(btn,dlg);
function render(d,msg){
 const me=typeof currentUser!=='undefined'&&currentUser||{};
 dlg.innerHTML='<b>Semester 1 terkunci</b><p>Data bisa dilihat dan diunduh. Untuk mengubah, minta izin Admin. Izin berlaku 2 hari.</p>'
 +'<form>'+[['name','Nama Anda','<input name="name" required value="'+x(me.nama_lengkap||me.full_name||me.nama||me.name)+'">'],['class_id','Kelas','<select name="class_id" required>'+(d.classes||[]).map(c=>'<option value="'+x(c.id)+'">'+x(c.name)+'</option>').join('')+'</select>'],['module','Bagian','<select name="module">'+Object.entries(MOD).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select>'],['reason','Alasan (sebutkan mapel dan siswa)','<textarea name="reason" rows="3" required></textarea>']].map(f=>'<label style="display:block;margin:6px 0">'+f[1]+f[2].replace(' name=',' style="width:100%;box-sizing:border-box;padding:7px" name=')+'</label>').join('')+'<button>Kirim permintaan</button></form>'
 +'<p role="status">'+x(msg)+'</p><h4>'+(d.is_admin?'Permintaan masuk':'Permintaan saya')+'</h4>'
 +((d.requests||[]).map(q=>{const habis=q.status==='disetujui'&&new Date(q.expires_at)<new Date();return '<div style="border-top:1px solid #ddd;padding:8px 0"><b>'+x(q.requester)+'</b> · '+x(q.class)+' · '+x(MOD[q.module])+'<br>'+x(q.reason)+'<br>Status: '+(habis?'izin habis':x(q.status))+(q.status==='disetujui'&&!habis?' sampai '+x(new Date(q.expires_at).toLocaleString('id-ID')):'')+(d.is_admin&&q.status==='menunggu'?'<br><button data-id="'+q.id+'" data-s="disetujui">Setujui</button> <button data-id="'+q.id+'" data-s="ditolak">Tolak</button>':'')+(d.is_admin&&q.status==='disetujui'&&!habis?'<br><button data-id="'+q.id+'" data-s="ditutup">Kunci lagi sekarang</button>':'')+'</div>'}).join('')||'<p>Belum ada.</p>')+'<button data-close>Tutup</button>';
 dlg.querySelector('form').onsubmit=e=>{e.preventDefault();run('request',Object.fromEntries(new FormData(e.target)),'Permintaan terkirim.')};
 dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 dlg.querySelectorAll('[data-id]').forEach(b=>b.onclick=()=>run('decide',{id:b.dataset.id,status:b.dataset.s},'Tersimpan.'));
}
async function run(action,payload,msg){
 try{if(action!=='list')await api(action,payload);render(await api('list'),msg)}
 catch(e){const s=dlg.querySelector('[role=status]');if(s)s.textContent='Gagal: '+e.message;else dlg.innerHTML='<p>Gagal: '+x(e.message)+'</p><form method="dialog"><button>Tutup</button></form>'}
}
btn.onclick=()=>{dlg.innerHTML='<p>Memuat…</p>';dlg.showModal();run('list')};
setInterval(()=>{btn.hidden=!(typeof currentUser!=='undefined'&&currentUser&&token())},1500);
})();
