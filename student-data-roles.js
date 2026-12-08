/* CQlass — Data Siswa untuk role non-Admin.
   Operator (role "operator"): menu "Data Siswa" = halaman Data Siswa Admin (tanpa pindah kelas).
   Walas: menu "Data Siswa Kelasku" — hanya lihat, hanya kelasnya, isian terbatas (NIS, NISN, nama, orang tua, alamat, telepon). */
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

/* ---------- Walas: hanya lihat ---------- */
const W={data:null,classId:'',q:''};
function telp(x){return [x.telp_ayah&&`Ayah ${x.telp_ayah}`,x.telp_ibu&&`Ibu ${x.telp_ibu}`,x.telp_rumah&&`Rumah ${x.telp_rumah}`].filter(Boolean)}
function walasView(){const d=W.data;if(!d)return'';const cls=d.classes||[];if(!cls.length)return `<div class="wds"><div class="wds-title">Data Siswa Kelasku</div><div class="wds-card">Anda belum tercatat sebagai wali kelas pada periode ${esc(d.academic_year||'')} Semester ${esc(d.semester_no||'')}.</div></div>`;
 const c=cls.find(x=>x.id===W.classId)||cls[0],q=W.q.trim().toLowerCase();const list=(c.students||[]).filter(x=>!q||(x.nama+' '+x.nis+' '+x.nisn+' '+x.ayah+' '+x.ibu).toLowerCase().includes(q));
 return `<div class="wds"><div class="wds-head"><div><div class="wds-title">Data Siswa Kelasku</div><div class="wds-sub">${esc(c.name)} · ${(c.students||[]).length} siswa · hanya lihat</div></div>
 <div class="wds-tools">${cls.length>1?`<select onchange="cqWdsClass(this.value)">${cls.map(x=>`<option value="${esc(x.id)}" ${x.id===c.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`:''}<input type="search" placeholder="Cari nama, NIS, orang tua…" value="${esc(W.q)}" oninput="cqWdsSearch(this.value)"></div></div>
 <div class="wds-card wds-table"><table><thead><tr><th>No</th><th>NIS</th><th>NISN</th><th>Nama Siswa</th><th>Nama Ayah</th><th>Nama Ibu</th><th>Alamat</th><th>No. Telepon</th></tr></thead><tbody>
 ${list.length?list.map((x,i)=>`<tr><td>${i+1}</td><td>${esc(x.nis)}</td><td>${x.nisn?esc(x.nisn):'<span class="wds-empty">—</span>'}</td><td><b>${esc(x.nama)}</b></td><td>${esc(x.ayah)||'<span class="wds-empty">—</span>'}</td><td>${esc(x.ibu)||'<span class="wds-empty">—</span>'}</td><td class="wds-addr">${esc(x.alamat)||'<span class="wds-empty">—</span>'}</td><td>${telp(x).map(t=>`<div>${esc(t)}</div>`).join('')||'<span class="wds-empty">—</span>'}</td></tr>`).join(''):'<tr><td colspan="8" class="wds-none">Tidak ada siswa yang cocok.</td></tr>'}
 </tbody></table></div>
 <p class="wds-sub">Ada data yang salah atau kosong? Sampaikan ke Operator atau Admin untuk diperbaiki.</p></div>`}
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
@media(max-width:640px){.wds-tools,.wds-tools select,.wds-tools input{width:100%;min-width:0}}`;document.head.appendChild(s)}
})();
