/* CQlass — Data Siswa untuk role non-Admin.
   Operator (role "operator"): menu "Data Siswa" = halaman Data Siswa Admin (tanpa pindah kelas).
   Walas: menu "Data Siswa Kelasku" — hanya kelasnya; daftar nama + kartu pop-up (NIS, NISN, nama, nama panggilan, TTL, orang tua, telepon).
   Hanya Nama Panggilan yang bisa diubah walas (dipakai di narasi Capaian Kompetensi rapor). */
(function(){
'use strict';
if(window.__cqStudentDataRoles)return;window.__cqStudentDataRoles=true;
const API=(typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co')+'/functions/v1/admin-academic-period/student-profiles';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function user(){try{return typeof currentUser!=='undefined'?currentUser:null}catch(_){return null}}
function roles(){const u=user();if(!u)return[];return [u.role,...(Array.isArray(u.roles)?u.roles:[])].map(x=>String(x||'').toLowerCase().replace(/[\s-]+/g,'_'))}
const isAdmin=()=>roles().includes('admin');
const isOperator=()=>!isAdmin()&&roles().includes('operator');
const isWalas=()=>!isAdmin()&&String(user()?.role||'').toLowerCase()==='walas';
function token(){try{return typeof getAuthToken==='function'?getAuthToken():''}catch(_){return''}}
async function api(action,p={}){const k=typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:'';const r=await fetch(API,{method:'POST',headers:{'Content-Type':'application/json',apikey:k,Authorization:'Bearer '+k,'x-session-token':token()},body:JSON.stringify({action,...p})});const d=await r.json().catch(()=>({}));if(!r.ok||d.success===false)throw Error(d.error==='unauthorized'?'Sesi berakhir. Silakan login ulang.':d.error==='forbidden'?'Tidak punya akses.':(d.error||'Data siswa belum dapat dimuat.'));return d}
const MOD_OP='operator-data-siswa',MOD_WALAS='walas-data-siswa';
function active(){try{return activeModule}catch(_){return''}}
function setActive(id){try{activeModule=id}catch(_){}}

/* ---------- Sidebar: satu item, dipasang ulang setiap sidebar digambar ulang ---------- */
function ensureMenu(){const sb=document.getElementById('sidebar');if(!sb)return;const old=sb.querySelector('[data-cq-student-data]');
 const mode=isOperator()?'op':isWalas()?'walas':'';
 if(!mode){if(old)old.remove();return}
 const mod=mode==='op'?MOD_OP:MOD_WALAS,label=mode==='op'?'Data Siswa':'Data Siswa Kelasku';
 if(old&&old.dataset.cqStudentData===mode){old.classList.toggle('active',active()===mod);return}
 if(old)old.remove();
 const item=document.createElement('div');item.className='nav-item'+(active()===mod?' active':'');item.dataset.cqStudentData=mode;item.innerHTML=`<span>${label}</span>`;item.onclick=open;
 if(mode==='op')sb.insertBefore(item,sb.firstChild);else sb.appendChild(item)}
function open(){const op=isOperator();setActive(op?MOD_OP:MOD_WALAS);try{if(typeof renderSidebar==='function')renderSidebar()}catch(_){}ensureMenu();const c=document.getElementById('content');if(!c)return;
 if(op){if(typeof window.renderAdminStudentProfiles==='function')return window.renderAdminStudentProfiles(c);c.innerHTML='<div class="card">Data Siswa belum termuat. Muat ulang halaman.</div>';return}
 renderWalas(c)}
window.openStudentDataForRole=open;
(function watch(){const sb=document.getElementById('sidebar');if(!sb){document.addEventListener('DOMContentLoaded',watch,{once:true});return}
 let busy=false;new MutationObserver(()=>{if(busy)return;busy=true;try{ensureMenu()}finally{busy=false}}).observe(sb,{childList:true});ensureMenu()})();
/* Akun yang role utamanya Operator tidak punya menu lain: langsung buka Data Siswa setelah login. */
(function bootOperator(){let n=0;const t=setInterval(()=>{n++;const u=user();if(u&&String(u.role||'').toLowerCase()==='operator'){clearInterval(t);setTimeout(open,300)}else if(n>120)clearInterval(t)},500)})();

/* ---------- Walas: daftar nama + kartu pop-up. Semua hanya lihat, kecuali Nama Panggilan (dipakai di narasi Capaian Kompetensi rapor). ---------- */
const W={data:null,classId:'',q:'',open:'',saving:false,msg:''};
const IC={x:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
 eye:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
 pen:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>'};
const dash=v=>v?esc(v):'<span class="wds-empty">—</span>';
function telp(x){return [x.telp_ayah&&`Ayah ${x.telp_ayah}`,x.telp_ibu&&`Ibu ${x.telp_ibu}`,x.telp_rumah&&`Rumah ${x.telp_rumah}`].filter(Boolean)}
function cur(){const cls=W.data?.classes||[];return cls.find(x=>x.id===W.classId)||cls[0]||null}
function walasView(){const d=W.data;if(!d)return'';const cls=d.classes||[];if(!cls.length)return `<div class="wds"><div class="wds-title">Data Siswa Kelasku</div><div class="wds-card">Anda belum tercatat sebagai wali kelas pada periode ${esc(d.academic_year||'')} Semester ${esc(d.semester_no||'')}.</div></div>`;
 const c=cur(),q=W.q.trim().toLowerCase(),all=c.students||[],empty=all.filter(x=>!x.panggilan).length;
 const list=all.filter(x=>!q||(x.nama+' '+x.panggilan+' '+x.nis+' '+x.nisn).toLowerCase().includes(q));
 return `<div class="wds"><div class="wds-head"><div><div class="wds-title">Data Siswa Kelasku</div><div class="wds-sub">${esc(c.name)} · ${all.length} siswa${empty?` · <b class="wds-warn">${empty} belum punya nama panggilan</b>`:''}</div></div>
 <div class="wds-tools">${cls.length>1?`<select onchange="cqWdsClass(this.value)">${cls.map(x=>`<option value="${esc(x.id)}" ${x.id===c.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`:''}<input type="search" placeholder="Cari nama, panggilan, NIS…" value="${esc(W.q)}" oninput="cqWdsSearch(this.value)"></div></div>
 <div class="wds-card wds-table"><table><thead><tr><th>No</th><th>NIS</th><th>Nama Siswa</th><th>Nama Panggilan</th><th></th></tr></thead><tbody>
 ${list.length?list.map((x,i)=>`<tr class="wds-row" onclick="cqWdsOpen('${esc(x.id)}')"><td>${i+1}</td><td>${esc(x.nis)}</td><td><b>${esc(x.nama)}</b></td><td>${x.panggilan?esc(x.panggilan):'<span class="wds-chip">Belum diisi</span>'}</td><td class="wds-act"><button type="button" class="wds-btn ghost" onclick="event.stopPropagation();cqWdsOpen('${esc(x.id)}')">${IC.eye}Lihat</button></td></tr>`).join(''):'<tr><td colspan="5" class="wds-none">Tidak ada siswa yang cocok.</td></tr>'}
 </tbody></table></div>
 <p class="wds-sub">Klik nama siswa untuk melihat datanya. Nama Panggilan bisa diubah walas dan dipakai di kalimat Capaian Kompetensi rapor. Data lain yang salah atau kosong: sampaikan ke Operator atau Admin.</p></div>${modal()}`}
function modal(){if(!W.open)return'';const x=(cur()?.students||[]).find(s=>s.id===W.open);if(!x)return'';
 const row=(k,v)=>`<div class="wds-f"><div class="wds-k">${k}</div><div class="wds-v">${v}</div></div>`;
 return `<div class="wds-back" onclick="if(event.target===this)cqWdsClose()"><div class="wds-modal" role="dialog" aria-modal="true" aria-label="Data ${esc(x.nama)}">
 <div class="wds-mhead"><div><div class="wds-mname">${esc(x.nama)}</div><div class="wds-sub">${esc(cur().name)} · NIS ${esc(x.nis)||'-'}</div></div><button type="button" class="wds-x" onclick="cqWdsClose()" aria-label="Tutup">${IC.x}</button></div>
 <div class="wds-nick"><label for="wds-nick-in">${IC.pen} Nama Panggilan <span>(bisa diubah walas)</span></label><div class="wds-nick-row"><input id="wds-nick-in" maxlength="40" value="${esc(x.panggilan)}" placeholder="mis. Ubay" onkeydown="if(event.key==='Enter')cqWdsSaveNick()"><button type="button" class="wds-btn" onclick="cqWdsSaveNick()" ${W.saving?'disabled':''}>${W.saving?'Menyimpan…':'Simpan'}</button></div>
 <div class="wds-hint">Dipakai di rapor: "Ananda ${esc(x.panggilan||x.nama)} …". Kosongkan untuk memakai nama lengkap.</div>${W.msg?`<div class="wds-msg ${W.msg.startsWith('!')?'err':''}">${esc(W.msg.replace(/^!/,''))}</div>`:''}</div>
 <div class="wds-grid">${row('NIS',dash(x.nis))}${row('NISN',dash(x.nisn))}${row('Nama Lengkap',dash(x.nama))}${row('Tempat, Tanggal Lahir',dash(x.ttl))}${row('Nama Ayah',dash(x.ayah))}${row('Nama Ibu',dash(x.ibu))}${row('No. Telepon',telp(x).map(t=>`<div>${esc(t)}</div>`).join('')||dash(''))}</div>
 <div class="wds-foot">Selain Nama Panggilan, data hanya bisa dilihat. Perbaikan data lain lewat Operator atau Admin.</div></div></div>`}
window.cqWdsOpen=id=>{W.open=id;W.msg='';paint();setTimeout(()=>document.getElementById('wds-nick-in')?.focus(),30)};
window.cqWdsClose=()=>{W.open='';W.msg='';paint()};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&W.open&&active()===MOD_WALAS)window.cqWdsClose()});
window.cqWdsSaveNick=async()=>{if(W.saving)return;const x=(cur()?.students||[]).find(s=>s.id===W.open);const inp=document.getElementById('wds-nick-in');if(!x||!inp)return;
 const v=inp.value.trim().replace(/\s+/g,' ');W.saving=true;W.msg='';paint();
 try{const d=await api('walas_nickname_save',{student_id:x.id,nama_panggilan:v});x.panggilan=d.nama_panggilan??v;W.msg=d.unchanged?'Tidak ada perubahan.':(x.panggilan?'Tersimpan.':'Dikosongkan. Rapor memakai nama lengkap.')}
 catch(e){W.msg='!'+e.message}finally{W.saving=false;paint();const i=document.getElementById('wds-nick-in');if(i&&W.msg.startsWith('!'))i.value=v}};
function paint(){const c=document.getElementById('content');if(!c||active()!==MOD_WALAS)return;c.innerHTML=walasView()}
window.cqWdsClass=v=>{W.classId=v;paint()};
let qt=0;window.cqWdsSearch=v=>{W.q=v;clearTimeout(qt);qt=setTimeout(()=>{paint();const i=document.querySelector('.wds input[type=search]');if(i){i.focus();i.setSelectionRange(v.length,v.length)}},200)};
async function renderWalas(c){css();c.innerHTML='<div class="wds"><div class="wds-card">Memuat data siswa…</div></div>';
 try{W.data=await api('walas_class');if(!W.classId&&W.data.classes?.[0])W.classId=W.data.classes[0].id;paint()}
 catch(e){if(active()===MOD_WALAS)c.innerHTML=`<div class="wds"><div class="wds-card">${esc(e.message)}</div></div>`}}
function css(){if(document.getElementById('wds-css'))return;const s=document.createElement('style');s.id='wds-css';s.textContent=`
.wds{max-width:1180px;margin:0 auto;color:#123634}.wds *{box-sizing:border-box}
.wds-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:14px}.wds-title{font-size:clamp(21px,2.3vw,25px);font-weight:800;letter-spacing:-.02em}.wds-sub{font-size:12.5px;color:#5f7775;margin-top:4px}
.wds-tools{display:flex;gap:8px;flex-wrap:wrap}.wds-tools select,.wds-tools input{height:40px;border:1px solid #cddfdc;border-radius:10px;padding:0 12px;font:inherit;font-size:13px;background:#fff;color:#123634;min-width:220px}
.wds-card{background:#fff;border:1px solid #dbe8e6;border-radius:18px;padding:18px;box-shadow:0 6px 22px rgba(10,80,76,.05);margin-bottom:12px}
.wds-table{padding:0;overflow:auto;max-height:calc(100vh - 230px)}.wds-table table{width:100%;border-collapse:collapse;font-size:12.5px}.wds-table th{position:sticky;top:0;background:#f4f8f8;text-align:left;padding:10px 12px;font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#5f7775;white-space:nowrap}.wds-table td{padding:9px 12px;border-top:1px solid #edf3f3;vertical-align:top}.wds-table td:first-child{color:#7a908e}
.wds-addr{min-width:220px;max-width:320px}.wds-empty{color:#a3b5b3}.wds-none{text-align:center;color:#5f7775;padding:18px}
.wds-row{cursor:pointer}.wds-row:hover td{background:#f6fbfa}.wds-act{text-align:right;width:1%;white-space:nowrap}
.wds-chip{display:inline-block;font-size:11px;font-weight:700;color:#8a5a00;background:#fff4e0;border-radius:6px;padding:2px 7px}.wds-warn{color:#8a5a00}
.wds-btn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:10px;border:1px solid #0f766e;background:#0f766e;color:#fff;font:inherit;font-size:13px;font-weight:700;cursor:pointer}.wds-btn:disabled{opacity:.6;cursor:default}
.wds-btn.ghost{height:30px;padding:0 10px;background:#fff;color:#0f766e;border-color:#cddfdc;font-size:12px}.wds-btn.ghost:hover{background:#eef7f6}
.wds-back{position:fixed;inset:0;background:rgba(9,40,38,.42);display:flex;align-items:center;justify-content:center;padding:16px;z-index:9000}
.wds-modal{background:#fff;border-radius:20px;width:min(560px,100%);max-height:calc(100vh - 32px);overflow:auto;box-shadow:0 24px 60px rgba(0,0,0,.25);padding:20px 22px}
.wds-mhead{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:14px}.wds-mname{font-size:19px;font-weight:800;letter-spacing:-.01em}
.wds-x{border:0;background:#f1f6f5;color:#36504e;width:34px;height:34px;border-radius:10px;display:grid;place-items:center;cursor:pointer;flex:none}.wds-x:hover{background:#e3eeec}
.wds-nick{background:#f2faf8;border:1px solid #cfe6e2;border-radius:14px;padding:12px 14px;margin-bottom:14px}.wds-nick label{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800;color:#0f5e58;margin-bottom:8px}.wds-nick label span{font-weight:600;color:#5f7775}
.wds-nick-row{display:flex;gap:8px}.wds-nick-row input{flex:1;height:38px;border:1px solid #b9d6d1;border-radius:10px;padding:0 12px;font:inherit;font-size:14px;background:#fff;color:#123634;min-width:0}.wds-nick-row input:focus{outline:2px solid #0f766e33;border-color:#0f766e}
.wds-hint{font-size:11.5px;color:#5f7775;margin-top:6px}.wds-msg{font-size:12px;font-weight:700;color:#1d7a46;margin-top:6px}.wds-msg.err{color:#b42318}
.wds-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 18px}.wds-f{min-width:0}.wds-k{font-size:10.5px;text-transform:uppercase;letter-spacing:.06em;color:#7a908e;font-weight:700;margin-bottom:2px}.wds-v{font-size:13.5px;color:#123634;overflow-wrap:anywhere}
.wds-foot{margin-top:16px;padding-top:12px;border-top:1px solid #edf3f3;font-size:11.5px;color:#7a908e}
@media(max-width:640px){.wds-tools,.wds-tools select,.wds-tools input{width:100%;min-width:0}.wds-grid{grid-template-columns:1fr}}`;document.head.appendChild(s)}
})();
