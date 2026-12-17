/* CQlass — Absensi karyawan lewat HP (halaman absen.html).
   Karyawan: absen masuk/pulang dengan swafoto + lokasi, riwayat bulanan, pengajuan izin/sakit/cuti/dinas.
   Admin, HRD, Pimpinan: absensi hari ini, rekap bulanan + unduh Excel (Tahoma), persetujuan, pengaturan.
   Pratinjau tanpa server: absen.html?demo=1 (data contoh, tidak menyentuh database). */
(function(){
'use strict';
const SUPABASE_URL='https://lmglkxzemtvxcgktiord.supabase.co';
const SUPABASE_KEY='sb_publishable_3HyNVUYXakILMKo2SK-DJw_ka7-Yx93';
const FN_URL=SUPABASE_URL+'/functions/v1/staff-attendance';
const AUTH_URL=SUPABASE_URL+'/functions/v1/auth-user';
const ST={TOKEN:'cqlass_session_token',EXPIRES:'cqlass_session_expires_at',USER:'cqlass_user',DEVICE:'cq_staff_device_id'};
const DEMO=/[?&]demo=1\b/.test(location.search)||window.__CQ_ABSEN_DEMO===true;
const EXCELJS='https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
const DAYS=['','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu','Ahad'];
const MONTHS=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const STATUS={
  hadir:['Hadir','b-ok','#1f8a5b','H'],terlambat:['Terlambat','b-warn','#d08a1d','T'],izin:['Izin','b-info','#2c6aa0','I'],sakit:['Sakit','b-info','#4f8fc6','S'],
  cuti:['Cuti','b-pur','#7a4bb0','C'],dinas:['Dinas luar','b-pur','#9b72c9','D'],alfa:['Tanpa keterangan','b-bad','#b9453c','A'],libur:['Libur','b-gray','#c5cfce','L'],
  hadir_libur:['Masuk saat libur','b-p','#0A6E6E','HL'],belum_absen:['Belum absen','b-gray','#9aa8a7','-'],akan_datang:['','b-gray','#e3eeec',''],belum_berlaku:['Belum berlaku','b-gray','#e3eeec','']
};
const KIND_LABEL={izin:'Izin',sakit:'Sakit',cuti:'Cuti',dinas:'Dinas luar'};
const LEAVE_STATUS={pending:['Menunggu','b-warn'],approved:['Disetujui','b-ok'],rejected:['Ditolak','b-bad'],cancelled:['Dibatalkan','b-gray']};

/* ---------- ikon SVG (tanpa emoji) ---------- */
const P={
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  camera:'<path d="M3 8a2 2 0 0 1 2-2h2l2-2h6l2 2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle cx="12" cy="13" r="4"/>',
  pin:'<path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  cal:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  doc:'<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
  chart:'<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  login:'<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
  logout:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  home:'<path d="m3 11 9-8 9 8"/><path d="M5 10v10h14V10"/>',
  check:'<path d="M20 6 9 17l-5-5"/>',x:'<path d="M18 6 6 18M6 6l12 12"/>',
  alert:'<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  phone:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>',
  gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  users:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
  download:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  edit:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
  left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',refresh:'<path d="M21 12a9 9 0 1 1-2.6-6.4L21 8"/><path d="M21 3v5h-5"/>',
  shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',trash:'<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>'
};
const ic=(n,s)=>`<svg class="sa-ico" viewBox="0 0 24 24"${s?` style="width:${s}px;height:${s}px"`:''} aria-hidden="true">${P[n]||''}</svg>`;
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];

/* ---------- waktu (WIB) ---------- */
function jkt(d=new Date()){
  const p={};for(const x of new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit',weekday:'short',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false}).formatToParts(d)) if(x.type!=='literal')p[x.type]=x.value;
  const h=Number(p.hour)%24;
  return {date:`${p.year}-${p.month}-${p.day}`,month:`${p.year}-${p.month}`,dow:({Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6,Sun:7})[p.weekday],seconds:h*3600+Number(p.minute)*60+Number(p.second),time:`${String(h).padStart(2,'0')}:${p.minute}`,iso:d.toISOString()};
}
const dowOf=d=>new Date(d+'T12:00:00Z').getUTCDay()||7;
function fmtDate(d,withDay=true){if(!d)return'';const [y,m,dd]=d.split('-').map(Number);return `${withDay?DAYS[dowOf(d)]+', ':''}${dd} ${MONTHS[m-1]} ${y}`;}
function fmtShort(d){const [,m,dd]=d.split('-').map(Number);return `${dd} ${MONTHS[m-1].slice(0,3)}`;}
const fmtMonth=m=>{const [y,mm]=m.split('-').map(Number);return `${MONTHS[mm-1]} ${y}`;};
function shiftMonth(m,n){let [y,mm]=m.split('-').map(Number);mm+=n;while(mm<1){mm+=12;y--;}while(mm>12){mm-=12;y++;}return `${y}-${String(mm).padStart(2,'0')}`;}
function distanceM(a,b,c,d){const R=6371000,r=Math.PI/180;const x=Math.sin((c-a)*r/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin((d-b)*r/2)**2;return 2*R*Math.asin(Math.sqrt(x));}

/* ---------- state ---------- */
const S={boot:null,tab:'absen',month:jkt().month,mtab:'hari',mdate:jkt().date,mmonth:jkt().month,cache:{}};
function deviceId(){
  let v='';try{v=localStorage.getItem(ST.DEVICE)||'';}catch(_){}
  if(v.length<16){v=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+Date.now())+'-'+Math.random().toString(36).slice(2,10);try{localStorage.setItem(ST.DEVICE,v);}catch(_){}}
  return v;
}
const token=()=>{try{return localStorage.getItem(ST.TOKEN)||'';}catch(_){return'';}};
function clearSession(){[ST.TOKEN,ST.EXPIRES,ST.USER].forEach(k=>{try{localStorage.removeItem(k);}catch(_){}});}

/* ---------- pesan galat ---------- */
function errMsg(r){
  const e=r&&r.error;
  const m={
    session_expired:'Sesi sudah berakhir. Silakan masuk lagi.',forbidden:'Akun ini tidak punya akses ke menu tersebut.',
    not_eligible:r&&r.message||'Akun ini belum wajib absen lewat HP.',location_not_set:'Admin belum mengatur titik lokasi sekolah di Pengaturan.',
    too_early:`Absen dibuka mulai pukul ${r&&r.open_from||'05:00'}.`,location_required:'Lokasi HP belum terbaca. Nyalakan GPS dan izinkan akses lokasi, lalu coba lagi.',
    accuracy_low:`Lokasi kurang akurat (sekitar ${r&&r.accuracy_m} m, batas ${r&&r.max_accuracy_m} m). Coba di tempat terbuka lalu ulangi.`,
    out_of_radius:`Anda berada sekitar ${r&&r.distance_m} m dari titik sekolah, batasnya ${r&&r.radius_m} m.`,
    device_pending:'HP ini belum disetujui admin. Admin bisa menyetujuinya di Kelola, bagian Persetujuan.',device_revoked:'HP ini sudah tidak bisa dipakai absen. Hubungi admin.',
    already_checked:'Absen ini sudah tercatat hari ini.',masuk_first:'Absen masuk dulu sebelum absen pulang.',
    early_note_required:`Belum jam pulang (${r&&r.out}). Tulis alasan pulang lebih awal.`,photo_required:'Foto wajah belum diambil.',photo_too_large:'Ukuran foto terlalu besar.',photo_type_invalid:'Format foto tidak dikenali.',
    invalid_leave:'Periksa lagi jenis dan tanggal pengajuan.',leave_date_range:'Tanggal pengajuan paling lambat 30 hari ke belakang dan 120 hari ke depan.',leave_note_required:'Tulis alasan singkat.',leave_overlap:'Sudah ada pengajuan di tanggal tersebut.',
    manual_reason_required:'Tulis alasan koreksi.',invalid_manual:'Periksa lagi tanggal dan jam koreksi.',future_date:'Tanggal koreksi tidak boleh di masa depan.',
    invalid_work_hours:'Jam pulang harus setelah jam masuk.',invalid_radius:'Radius harus 10 sampai 1000 meter.',invalid_accuracy:'Batas akurasi harus 10 sampai 1000 meter.',invalid_tolerance:'Toleransi terlambat 0 sampai 120 menit.',invalid_location:'Titik lokasi tidak valid.',
    not_found:'Data tidak ditemukan atau sudah diproses.',server_error:'Server sedang bermasalah. Coba lagi sebentar lagi.',network:'Koneksi internet terputus. Coba lagi.'
  };
  return m[e]||(r&&r.message)||'Terjadi kendala. Coba lagi.';
}
function toast(msg,bad){const t=document.createElement('div');t.className='sa-toast'+(bad?' bad':'');t.textContent=msg;document.body.appendChild(t);setTimeout(()=>t.remove(),bad?5200:3200);}

/* ---------- API ---------- */
async function api(action,body={}){
  if(DEMO) return Demo.api(action,body);
  const tk=token();
  try{
    const res=await fetch(FN_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'x-session-token':tk},body:JSON.stringify({action,device_id:deviceId(),...body})});
    const data=await res.json().catch(()=>({success:false,error:'server_error'}));
    if(res.status===401){clearSession();renderLogin('Sesi sudah berakhir. Silakan masuk lagi.');throw Object.assign(new Error('session'),{handled:true});}
    return data;
  }catch(e){if(e.handled)throw e;return {success:false,error:'network'};}
}

/* ---------- tampilan dasar ---------- */
function shell(inner){
  const b=S.boot,me=b.me;
  const tabs=[['absen','Absen','camera'],['riwayat','Riwayat','cal'],['izin','Izin','doc']];
  if(me.can_manage) tabs.push(['kelola','Kelola','chart']);
  $('#app').className='sa-app'+(S.tab==='kelola'?' wide':'');
  $('#app').innerHTML=`${DEMO?'<div class="sa-demo">Pratinjau dengan data contoh. Tidak ada data yang tersimpan ke CQlass.</div>':''}
  <header class="sa-head"><div class="sa-head-logo">${ic('clock',22)}</div><div class="sa-grow"><h1>Absensi Karyawan</h1><p>${esc(me.name)}${me.position?' · '+esc(me.position):''}</p></div>
  <div class="sa-head-act"><a class="sa-iconbtn" href="./" title="Kembali ke CQlass" aria-label="Kembali ke CQlass">${ic('home')}</a><button class="sa-iconbtn" id="sa-out" title="Keluar" aria-label="Keluar">${ic('logout')}</button></div></header>
  <main class="sa-main" id="sa-main">${inner}</main>
  <nav class="sa-tabs"><div class="sa-tabs-in">${tabs.map(t=>`<button class="sa-tab${S.tab===t[0]?' on':''}" data-tab="${t[0]}">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}</div></nav>`;
  $('#sa-out').onclick=()=>{if(confirm('Keluar dari akun CQlass di HP ini?')){if(!DEMO)fetch(AUTH_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY,'x-session-token':token()},body:JSON.stringify({action:'logout',session_token:token()})}).catch(()=>{});clearSession();renderLogin();}};
  $$('.sa-tab').forEach(x=>x.onclick=()=>{S.tab=x.dataset.tab;route();window.scrollTo(0,0);});
}
const loadingCard=t=>`<div class="sa-card"><div class="sa-loading" style="min-height:120px"><span class="sa-spin"></span>${esc(t||'Memuat…')}</div></div>`;
function badge(code,extra){const s=STATUS[code]||[code,'b-gray'];return s[0]?`<span class="sa-badge ${s[1]}">${esc(s[0])}${extra?' '+esc(extra):''}</span>`:'';}
function zoom(url){if(!url)return;const z=document.createElement('div');z.className='sa-zoom';z.innerHTML=`<img src="${esc(url)}" alt="Foto absen">`;z.onclick=()=>z.remove();document.body.appendChild(z);}
function sheet(title,html,onMount){
  const bg=document.createElement('div');bg.className='sa-sheet-bg';
  bg.innerHTML=`<div class="sa-sheet" role="dialog" aria-modal="true"><div class="sa-sheet-h"><h2>${esc(title)}</h2><button class="sa-x" aria-label="Tutup">${ic('x')}</button></div><div class="sa-sheet-b">${html}</div></div>`;
  const close=()=>{bg.remove();bg.__onclose&&bg.__onclose();};
  bg.querySelector('.sa-x').onclick=close;bg.addEventListener('click',e=>{if(e.target===bg)close();});
  document.body.appendChild(bg);bg.close=close;onMount&&onMount(bg);return bg;
}
async function route(){
  if(S.tab==='absen')return viewAbsen();
  if(S.tab==='riwayat')return viewRiwayat();
  if(S.tab==='izin')return viewIzin();
  if(S.tab==='kelola')return viewKelola();
}

/* ---------- masuk akun ---------- */
function renderLogin(msg){
  $('#app').className='sa-app';
  $('#app').innerHTML=`${DEMO?'<div class="sa-demo">Pratinjau dengan data contoh.</div>':''}<div class="sa-login"><div class="logo">${ic('clock',28)}</div><h1>Absensi Karyawan</h1><p>Masuk dengan akun CQlass Anda.</p>
  ${msg?`<div class="sa-note warn" style="margin-bottom:14px">${ic('info')}<span>${esc(msg)}</span></div>`:''}
  <form id="sa-login"><div class="sa-field"><label for="u">Username</label><input class="sa-in" id="u" autocomplete="username" autocapitalize="none" required></div>
  <div class="sa-field"><label for="pw">Password</label><input class="sa-in" id="pw" type="password" autocomplete="current-password" required></div>
  <div id="sa-lerr"></div><button class="sa-btn pri big" id="sa-lbtn">${ic('login')}Masuk</button></form></div>`;
  $('#sa-login').onsubmit=async e=>{
    e.preventDefault();const btn=$('#sa-lbtn');btn.disabled=true;btn.innerHTML='<span class="sa-spin"></span>Memeriksa…';
    try{
      let r;
      if(DEMO)r={success:true,session_token:'demo',expires_at:new Date(Date.now()+864e5).toISOString(),user:{username:$('#u').value}};
      else{const res=await fetch(AUTH_URL,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_KEY,Authorization:'Bearer '+SUPABASE_KEY},body:JSON.stringify({action:'login',username:$('#u').value.trim(),password:$('#pw').value})});r=await res.json().catch(()=>({success:false}));}
      if(!r.success||!r.session_token){
        const m={invalid_credentials:'Username atau password salah.',account_locked:'Akun terkunci sementara karena terlalu banyak percobaan. Coba lagi nanti.',account_inactive:'Akun ini tidak aktif.'};
        $('#sa-lerr').innerHTML=`<div class="sa-note bad" style="margin-bottom:12px">${ic('alert')}<span>${esc(m[r.error]||r.message||'Gagal masuk. Periksa username dan password.')}</span></div>`;
        btn.disabled=false;btn.innerHTML=ic('login')+'Masuk';return;
      }
      localStorage.setItem(ST.TOKEN,r.session_token);if(r.expires_at)localStorage.setItem(ST.EXPIRES,r.expires_at);if(r.user)localStorage.setItem(ST.USER,JSON.stringify(r.user));
      start();
    }catch(_){btn.disabled=false;btn.innerHTML=ic('login')+'Masuk';$('#sa-lerr').innerHTML=`<div class="sa-note bad" style="margin-bottom:12px">${ic('alert')}<span>Koneksi terputus. Coba lagi.</span></div>`;}
  };
}

/* ---------- Absen hari ini ---------- */
let clockTimer=null;
async function viewAbsen(fresh){
  shell(loadingCard('Memuat absen hari ini…'));
  if(fresh||!S.boot.today){const r=await api('bootstrap');if(!r.success){$('#sa-main').innerHTML=`<div class="sa-note bad">${ic('alert')}<span>${esc(errMsg(r))}</span></div>`;return;}S.boot=r;}
  const b=S.boot,t=b.today,d=t.day,rule=t.rule;
  const masuk=t.records.find(x=>x.kind==='masuk'),pulang=t.records.find(x=>x.kind==='pulang');
  let notes='';
  if(!b.eligible) notes+=`<div class="sa-note info">${ic('info')}<span>${esc(b.eligible_reason)}</span></div>`;
  else if(!b.settings.location_set) notes+=`<div class="sa-note warn">${ic('pin')}<span>Titik lokasi sekolah belum diatur. ${b.me.can_settings?'Atur di Kelola, bagian Pengaturan.':'Admin perlu mengaturnya dulu.'}</span></div>`;
  if(b.eligible&&t.device&&t.device.status==='pending') notes+=`<div class="sa-note warn">${ic('phone')}<span>HP ini menunggu persetujuan admin. Absen bisa dilakukan setelah disetujui.</span></div>`;
  if(b.eligible&&t.device&&t.device.status==='new') notes+=`<div class="sa-note warn">${ic('phone')}<span>Akun ini sudah terdaftar di HP lain. Absen pertama dari HP ini akan diajukan ke admin untuk disetujui.</span></div>`;
  if(b.eligible&&t.device&&t.device.status==='revoked') notes+=`<div class="sa-note bad">${ic('phone')}<span>HP ini sudah tidak bisa dipakai absen. Hubungi admin.</span></div>`;
  if(d.leave) notes+=`<div class="sa-note info">${ic('doc')}<span>Hari ini tercatat ${esc(KIND_LABEL[d.leave.kind]||d.leave.kind)} yang sudah disetujui.</span></div>`;
  const ruleTxt=rule.work?`Jam masuk ${rule.in}, pulang ${rule.out}`:esc(rule.title||'Libur');
  const canAct=b.eligible&&b.settings.location_set&&!(t.device&&['pending','revoked'].includes(t.device.status));
  const shot=(r,label)=>r?`<div class="sa-shot">${r.photo_url?`<img src="${esc(r.photo_url)}" alt="" data-zoom="${esc(r.photo_url)}">`:`<span class="sa-thumb" style="display:grid;place-items:center">${ic('edit',16)}</span>`}<div><small>${label}</small><b>${esc(r.time)}</b><small>${r.method==='manual'?'Koreksi admin':r.distance_m!=null?r.distance_m+' m dari sekolah':''}</small></div></div>`:`<div class="sa-shot" style="opacity:.6"><span class="sa-thumb" style="display:grid;place-items:center">${ic('clock',16)}</span><div><small>${label}</small><b>--:--</b></div></div>`;
  let extra='';
  if(d.late_min>0) extra+=` · terlambat ${d.late_min} menit`;
  if(d.early_min>0) extra+=` · pulang ${d.early_min} menit lebih awal`;
  $('#sa-main').innerHTML=`${notes?`<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">${notes}</div>`:''}
  <div class="sa-card"><div class="sa-row"><div class="sa-grow"><p class="sa-sub">${esc(fmtDate(t.date))}</p><div class="sa-clock" id="sa-clock">${esc(jkt().time)}</div><p class="sa-sub">${ruleTxt}${b.settings.late_tolerance_min?` · toleransi ${b.settings.late_tolerance_min} menit`:''}</p></div><div>${badge(d.code)}</div></div>
  <div class="sa-shots">${shot(masuk,'Masuk')}${shot(pulang,'Pulang')}</div>${extra?`<p class="sa-sub sa-mt">${esc(extra.slice(3))}</p>`:''}</div>
  ${b.eligible?`<div class="sa-two">
    <button class="sa-btn pri big" id="sa-in" ${!canAct||masuk?'disabled':''}>${ic('login')}Absen Masuk</button>
    <button class="sa-btn pri big" id="sa-outw" ${!canAct||!masuk||pulang?'disabled':''} style="${masuk&&!pulang?'':'background:#5f9e9c'}">${ic('logout')}Absen Pulang</button></div>
  <p class="sa-sub sa-mt" style="text-align:center">${ic('shield',14)} Absen memakai foto wajah dan lokasi HP, dalam radius ${b.settings.radius_m} m dari sekolah${b.settings.location_name?' ('+esc(b.settings.location_name)+')':''}.</p>`:''}`;
  $$('[data-zoom]').forEach(x=>x.onclick=()=>zoom(x.dataset.zoom));
  if($('#sa-in'))$('#sa-in').onclick=()=>checkFlow('masuk');
  if($('#sa-outw'))$('#sa-outw').onclick=()=>checkFlow('pulang');
  clearInterval(clockTimer);clockTimer=setInterval(()=>{const c=$('#sa-clock');if(!c){clearInterval(clockTimer);return;}c.textContent=jkt().time;},1000*15);
}

/* kamera + lokasi */
function checkFlow(kind){
  const b=S.boot,rule=b.today.rule,now=jkt();
  const early=kind==='pulang'&&rule.work&&now.time<rule.out;
  let stream=null,watch=null,best=null,photo='';
  const sh=sheet(kind==='masuk'?'Absen Masuk':'Absen Pulang',`
    <div class="sa-cam" id="sa-cam"><video id="sa-v" playsinline autoplay muted></video><div class="ring"></div><div class="msg" id="sa-cmsg">Membuka kamera…</div></div>
    <div class="sa-geo b-gray" id="sa-geo"><span class="sa-spin"></span><span>Membaca lokasi HP…</span></div>
    ${early?`<div class="sa-field"><label for="sa-note">Belum jam pulang (${esc(rule.out)}). Alasan pulang lebih awal</label><textarea class="sa-in" id="sa-note" maxlength="300" placeholder="Contoh: izin keperluan keluarga, sudah disampaikan ke kepala sekolah"></textarea></div>`:''}
    <div class="sa-two"><button class="sa-btn" id="sa-retake" disabled>${ic('refresh')}Ulangi foto</button><button class="sa-btn pri" id="sa-snap" disabled>${ic('camera')}Ambil foto</button></div>
    <button class="sa-btn pri big sa-mt" id="sa-send" disabled>${ic('check')}Kirim absen ${kind}</button>`,null);
  const cam=$('#sa-cam',sh),v=$('#sa-v',sh),geo=$('#sa-geo',sh),snap=$('#sa-snap',sh),retake=$('#sa-retake',sh),send=$('#sa-send',sh);
  const stop=()=>{if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;if(watch!=null&&navigator.geolocation)navigator.geolocation.clearWatch(watch);watch=null;};
  sh.__onclose=stop;
  const ready=()=>{send.disabled=!(photo&&best);};
  const showGeo=()=>{
    if(!best)return;const s=b.settings;
    const dist=s.school_lat!=null?Math.round(distanceM(best.lat,best.lng,s.school_lat,s.school_lng)):null;
    const okAcc=best.acc<=s.max_accuracy_m,okDist=dist==null||dist<=s.radius_m;
    geo.className='sa-geo '+(okAcc&&okDist?'b-ok':'b-warn');
    geo.innerHTML=`${ic('pin')}<span>${okDist?`Di area sekolah, sekitar ${dist} m dari titik`:`Sekitar ${dist} m dari titik sekolah, batasnya ${s.radius_m} m`}${okAcc?'':` · akurasi masih ${Math.round(best.acc)} m, tunggu sebentar`}</span>`;
    ready();
  };
  let live=v;
  async function openCam(){
    retake.disabled=true;snap.disabled=true;photo='';ready();
    cam.innerHTML='<video playsinline autoplay muted></video><div class="ring"></div><div class="msg">Membuka kamera…</div>';
    live=$('video',cam);const m=$('.msg',cam);
    if(DEMO){m.textContent='';Demo.fakeCam(cam);snap.disabled=false;return;}
    try{
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:720},height:{ideal:960}},audio:false});
      live.srcObject=stream;await live.play().catch(()=>{});m.textContent='';snap.disabled=false;
    }catch(e){m.textContent='Kamera tidak bisa dibuka. Izinkan akses kamera untuk halaman ini di pengaturan browser, lalu coba lagi.';}
  }
  function capture(){
    const src=DEMO?cam.querySelector('canvas'):live;
    const w=DEMO?src.width:live.videoWidth,h=DEMO?src.height:live.videoHeight;
    if(!w||!h)return toast('Kamera belum siap, tunggu sebentar.',true);
    const scale=Math.min(1,480/Math.max(w,h)),c=document.createElement('canvas');c.width=Math.round(w*scale);c.height=Math.round(h*scale);
    const g=c.getContext('2d');g.translate(c.width,0);g.scale(-1,1);g.drawImage(src,0,0,c.width,c.height);
    photo=c.toDataURL('image/jpeg',0.72);
    if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
    cam.innerHTML=`<img src="${photo}" alt="Foto absen">`;snap.disabled=true;retake.disabled=false;ready();
  }
  snap.onclick=capture;
  retake.onclick=openCam;
  function readGeo(){
    if(DEMO){setTimeout(()=>{best=Demo.fakeGeo();showGeo();},700);return;}
    if(!navigator.geolocation){geo.className='sa-geo b-bad';geo.innerHTML=`${ic('alert')}<span>HP ini tidak mendukung lokasi.</span>`;return;}
    watch=navigator.geolocation.watchPosition(p=>{const n={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy};if(!best||n.acc<=best.acc)best=n;showGeo();},
      e=>{if(best)return;geo.className='sa-geo b-bad';geo.innerHTML=`${ic('alert')}<span>${e.code===1?'Akses lokasi ditolak. Izinkan lokasi untuk halaman ini di pengaturan browser.':'Lokasi belum terbaca. Pastikan GPS menyala.'}</span>`;},
      {enableHighAccuracy:true,maximumAge:0,timeout:30000});
  }
  send.onclick=async()=>{
    const note=early?($('#sa-note',sh).value||'').trim():'';
    if(early&&note.length<3){toast('Tulis alasan pulang lebih awal.',true);$('#sa-note',sh).focus();return;}
    send.disabled=true;send.innerHTML='<span class="sa-spin"></span>Mengirim…';
    const r=await api('check',{kind,lat:best.lat,lng:best.lng,accuracy:best.acc,photo_base64:photo,note});
    if(!r.success){send.disabled=false;send.innerHTML=ic('check')+'Kirim absen '+kind;toast(errMsg(r),true);if(['device_pending','device_revoked','already_checked'].includes(r.error)){sh.close();viewAbsen(true);}return;}
    sh.close();toast(`Absen ${kind} tercatat pukul ${r.time}.`);viewAbsen(true);
  };
  openCam();readGeo();
}

/* ---------- Riwayat ---------- */
async function viewRiwayat(){
  shell(loadingCard('Memuat riwayat…'));
  const r=await api('history',{month:S.month});
  if(!r.success){$('#sa-main').innerHTML=`<div class="sa-note bad">${ic('alert')}<span>${esc(errMsg(r))}</span></div>`;return;}
  $('#sa-main').innerHTML=monthNav(S.month,'rw')+personMonth(r);
  bindMonthNav('rw',m=>{S.month=m;viewRiwayat();});
  bindDays(r);
}
function monthNav(m,id){return `<div class="sa-row" style="margin-bottom:12px"><button class="sa-btn sm" id="${id}-prev" aria-label="Bulan sebelumnya">${ic('left')}</button><div class="sa-grow" style="text-align:center;font-weight:800">${esc(fmtMonth(m))}</div><button class="sa-btn sm" id="${id}-next" aria-label="Bulan berikutnya" ${m>=jkt().month?'disabled':''}>${ic('right')}</button></div>`;}
function bindMonthNav(id,fn){$('#'+id+'-prev').onclick=()=>fn(shiftMonth(currentMonth(id),-1));$('#'+id+'-next').onclick=()=>fn(shiftMonth(currentMonth(id),1));}
function currentMonth(id){return id==='rw'?S.month:id==='pm'?S.pmonth:S.mmonth;}
function personMonth(r){
  const s=r.summary;
  const first=dowOf(r.days[0].date);
  const cells=Array(first-1).fill('<div></div>').concat(r.days.map((d,i)=>{const st=STATUS[d.code]||STATUS.libur;return `<div class="sa-day${d.work?'':' off'}" data-i="${i}"><b>${Number(d.date.slice(8))}</b>${st[3]&&d.code!=='akan_datang'?`<span class="dot" style="background:${st[2]}"></span>`:''}<span>${esc(d.masuk||'')}</span></div>`;}));
  const used=[...new Set(r.days.map(d=>d.code))].filter(c=>STATUS[c]&&STATUS[c][0]&&c!=='akan_datang');
  return `<div class="sa-stats"><div class="sa-stat"><b>${s.hadir}</b><span>Hadir</span></div><div class="sa-stat"><b>${s.terlambat}</b><span>Terlambat</span></div><div class="sa-stat"><b>${s.izin+s.sakit+s.cuti+s.dinas}</b><span>Izin, sakit, cuti</span></div><div class="sa-stat"><b>${s.alfa}</b><span>Tanpa ket.</span></div></div>
  <div class="sa-card"><div class="sa-cal">${['Sen','Sel','Rab','Kam','Jum','Sab','Ahd'].map(x=>`<div class="dh">${x}</div>`).join('')}${cells.join('')}</div>
  <div class="sa-legend">${used.map(c=>`<span class="sa-badge ${STATUS[c][1]}"><span class="dot" style="width:7px;height:7px;border-radius:50%;background:${STATUS[c][2]}"></span>${STATUS[c][0]}</span>`).join('')}</div>
  ${s.menit_terlambat?`<p class="sa-sub sa-mt">Total terlambat ${s.menit_terlambat} menit. ${s.tidak_absen_pulang?`Lupa absen pulang ${s.tidak_absen_pulang} kali. `:''}${s.pulang_cepat?`Pulang lebih awal ${s.pulang_cepat} kali.`:''}</p>`:''}</div>
  <div class="sa-card"><h3>Rincian</h3><div class="sa-list">${r.days.filter(d=>d.masuk||(STATUS[d.code]&&STATUS[d.code][0]&&!['libur','akan_datang','belum_berlaku'].includes(d.code))).reverse().map(dayLine).join('')||'<div class="sa-empty">Belum ada catatan di bulan ini.</div>'}</div></div>`;
}
function dayLine(d){
  const bits=[];if(d.masuk)bits.push('Masuk '+d.masuk);if(d.pulang)bits.push('Pulang '+d.pulang);if(d.no_pulang)bits.push('Tidak absen pulang');if(d.early_min)bits.push(`Pulang ${d.early_min} menit lebih awal`);if(d.manual)bits.push('Ada koreksi admin');if(d.leave&&d.leave.note)bits.push(d.leave.note);
  return `<div class="sa-item"><div class="sa-grow"><div class="nm">${esc(fmtDate(d.date))}</div><div class="mt">${esc(bits.join(' · ')||'')}</div></div>${badge(d.code,d.late_min?d.late_min+' mnt':'')}</div>`;
}
function bindDays(r){$$('.sa-day[data-i]').forEach(x=>x.onclick=()=>{const d=r.days[Number(x.dataset.i)];sheet(fmtDate(d.date),`<div class="sa-list">${dayLine(d)}</div>${d.title?`<p class="sa-sub">${esc(d.title)}</p>`:''}<p class="sa-sub">${d.work?`Jam kerja ${d.in} sampai ${d.out}`:''}</p>`);});}

/* ---------- Izin ---------- */
async function viewIzin(){
  shell(loadingCard('Memuat pengajuan…'));
  const r=await api('my_leaves');
  const today=jkt().date;
  const list=(r.leaves||[]).map(l=>{const st=LEAVE_STATUS[l.status]||[l.status,'b-gray'];return `<div class="sa-item"><div class="sa-grow"><div class="nm">${esc(KIND_LABEL[l.kind]||l.kind)} · ${esc(l.start_date===l.end_date?fmtDate(l.start_date,false):fmtShort(l.start_date)+' sampai '+fmtDate(l.end_date,false))}</div><div class="mt">${esc(l.note||'')}${l.decision_note?' · Catatan: '+esc(l.decision_note):''}</div></div><span class="sa-badge ${st[1]}">${st[0]}</span>${l.status==='pending'?`<button class="sa-btn sm ghost" data-cancel="${esc(l.id)}">Batalkan</button>`:''}</div>`;}).join('');
  $('#sa-main').innerHTML=`${S.boot.eligible?`<div class="sa-card"><h2>Ajukan izin</h2><p class="sa-sub" style="margin-bottom:12px">Pengajuan dikirim ke Admin, HRD, atau Pimpinan untuk disetujui.</p>
   <form id="sa-lv"><div class="sa-field"><label for="lk">Jenis</label><select class="sa-in" id="lk"><option value="izin">Izin</option><option value="sakit">Sakit</option><option value="cuti">Cuti</option><option value="dinas">Dinas luar</option></select></div>
   <div class="sa-two"><div class="sa-field"><label for="ls">Dari tanggal</label><input class="sa-in" type="date" id="ls" value="${today}" required></div><div class="sa-field"><label for="le">Sampai tanggal</label><input class="sa-in" type="date" id="le" value="${today}" required></div></div>
   <div class="sa-field"><label for="ln">Alasan</label><textarea class="sa-in" id="ln" maxlength="500" required placeholder="Tulis alasan singkat"></textarea></div>
   <div class="sa-field"><label for="lf">Foto surat (tidak wajib)</label><input class="sa-in" type="file" id="lf" accept="image/*"></div>
   <button class="sa-btn pri big" id="lbtn">${ic('check')}Kirim pengajuan</button></form></div>`:`<div class="sa-note info">${ic('info')}<span>${esc(S.boot.eligible_reason)}</span></div>`}
   <div class="sa-card"><h3>Pengajuan saya</h3><div class="sa-list">${list||'<div class="sa-empty">Belum ada pengajuan.</div>'}</div></div>`;
  $$('[data-cancel]').forEach(x=>x.onclick=async()=>{if(!confirm('Batalkan pengajuan ini?'))return;const rr=await api('leave_cancel',{id:x.dataset.cancel});if(!rr.success)return toast(errMsg(rr),true);toast('Pengajuan dibatalkan.');viewIzin();});
  const f=$('#sa-lv');if(!f)return;
  f.onsubmit=async e=>{
    e.preventDefault();const btn=$('#lbtn');btn.disabled=true;btn.innerHTML='<span class="sa-spin"></span>Mengirim…';
    let att='';const file=$('#lf').files[0];if(file){try{att=await shrink(file,1280,.75);}catch(_){toast('Foto surat tidak bisa dibaca.',true);btn.disabled=false;btn.innerHTML=ic('check')+'Kirim pengajuan';return;}}
    const rr=await api('leave_submit',{kind:$('#lk').value,start_date:$('#ls').value,end_date:$('#le').value,note:$('#ln').value,attachment_base64:att});
    if(!rr.success){btn.disabled=false;btn.innerHTML=ic('check')+'Kirim pengajuan';return toast(errMsg(rr),true);}
    toast('Pengajuan terkirim.');viewIzin();
  };
}
function shrink(file,max,q){return new Promise((ok,no)=>{const url=URL.createObjectURL(file),img=new Image();img.onload=()=>{const s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);let d=c.toDataURL('image/jpeg',q);if(d.length>1.3e6)d=c.toDataURL('image/jpeg',.55);ok(d);};img.onerror=no;img.src=url;});}

/* ---------- Kelola (Admin, HRD, Pimpinan) ---------- */
async function viewKelola(){
  const me=S.boot.me;
  const segs=[['hari','Hari ini'],['bulan','Rekap bulanan'],['setuju','Persetujuan'],['atur','Pengaturan']];
  shell(`<div class="sa-seg">${segs.map(s=>`<button data-m="${s[0]}" class="${S.mtab===s[0]?'on':''}">${s[1]}</button>`).join('')}</div><div id="sa-k">${loadingCard()}</div>`);
  $$('[data-m]').forEach(x=>x.onclick=()=>{S.mtab=x.dataset.m;viewKelola();});
  if(S.mtab==='hari')return kHari();if(S.mtab==='bulan')return kBulan();if(S.mtab==='setuju')return kSetuju();return kAtur(me);
}
const K=h=>{$('#sa-k').innerHTML=h;};
async function kHari(){
  const r=await api('day',{date:S.mdate});
  if(!r.success)return K(`<div class="sa-note bad">${ic('alert')}<span>${esc(errMsg(r))}</span></div>`);
  const c={};r.rows.forEach(x=>{c[x.code]=(c[x.code]||0)+1;});
  const leave=(c.izin||0)+(c.sakit||0)+(c.cuti||0)+(c.dinas||0);
  const order={alfa:0,belum_absen:1,terlambat:2,izin:3,sakit:3,cuti:3,dinas:3,hadir:4,hadir_libur:4,libur:5,belum_berlaku:6,akan_datang:7};
  const rows=[...r.rows].sort((a,b)=>(order[a.code]??9)-(order[b.code]??9)||a.name.localeCompare(b.name,'id'));
  const can=S.boot.me.can_settings;
  K(`<div class="sa-row wrap" style="margin-bottom:12px"><input class="sa-in" type="date" id="kd" value="${esc(S.mdate)}" max="${jkt().date}" style="max-width:200px"><span class="sa-sub">${r.rule.work?`Jam kerja ${r.rule.in} sampai ${r.rule.out}`:esc(r.rule.title||'Libur')}</span><button class="sa-btn sm sa-right" id="kref">${ic('refresh')}Muat ulang</button></div>
  <div class="sa-stats"><div class="sa-stat"><b>${(c.hadir||0)+(c.terlambat||0)+(c.hadir_libur||0)}</b><span>Sudah masuk</span></div><div class="sa-stat"><b>${c.terlambat||0}</b><span>Terlambat</span></div><div class="sa-stat"><b>${leave}</b><span>Izin, sakit, cuti</span></div><div class="sa-stat"><b>${(c.belum_absen||0)+(c.alfa||0)}</b><span>${S.mdate===jkt().date?'Belum absen':'Tanpa ket.'}</span></div></div>
  <div class="sa-card"><div class="sa-list">${rows.map(x=>{
    const m=x.masuk_detail,p=x.pulang_detail;
    const t=[];if(m)t.push('Masuk '+m.time+(m.method==='manual'?' (koreksi)':''));if(p)t.push('Pulang '+p.time+(p.method==='manual'?' (koreksi)':''));if(x.no_pulang)t.push('Tidak absen pulang');if(x.early_min)t.push(`Pulang ${x.early_min} menit lebih awal${p&&p.note?': '+p.note:''}`);if(x.leave&&x.leave.note)t.push(x.leave.note);
    return `<div class="sa-item">${m&&m.photo_url?`<img class="sa-thumb" src="${esc(m.photo_url)}" data-zoom="${esc(m.photo_url)}" alt="">`:`<span class="sa-thumb" style="display:grid;place-items:center;color:var(--mut)">${ic('users',16)}</span>`}
      <div class="sa-grow"><div class="nm">${esc(x.name)}</div><div class="mt">${esc(t.join(' · ')||x.position||'')}</div></div>${p&&p.photo_url?`<img class="sa-thumb" src="${esc(p.photo_url)}" data-zoom="${esc(p.photo_url)}" alt="">`:''}${badge(x.code,x.late_min?x.late_min+' mnt':'')}
      ${can?`<button class="sa-btn sm ghost" data-fix="${esc(x.id)}" aria-label="Koreksi absen ${esc(x.name)}">${ic('edit',16)}</button>`:''}</div>`;}).join('')||'<div class="sa-empty">Belum ada karyawan yang wajib absen.</div>'}</div></div>`);
  $('#kd').onchange=e=>{S.mdate=e.target.value||jkt().date;kHari();};$('#kref').onclick=kHari;
  $$('[data-zoom]').forEach(x=>x.onclick=()=>zoom(x.dataset.zoom));
  $$('[data-fix]').forEach(x=>x.onclick=()=>manualSheet(r.rows.find(y=>y.id===x.dataset.fix),S.mdate));
}
function manualSheet(p,date){
  const sh=sheet('Koreksi absen',`<p class="sa-sub" style="margin-bottom:12px">${esc(p.name)} · ${esc(fmtDate(date))}. Koreksi tercatat atas nama Anda beserta alasannya.</p>
  <div class="sa-two"><div class="sa-field"><label for="mk">Jenis</label><select class="sa-in" id="mk"><option value="masuk">Masuk</option><option value="pulang">Pulang</option></select></div><div class="sa-field"><label for="mt">Jam</label><input class="sa-in" type="time" id="mt" value="${esc(p.masuk?p.pulang||p.out:p.in)}"></div></div>
  <div class="sa-field"><label for="mr">Alasan koreksi</label><textarea class="sa-in" id="mr" maxlength="300" placeholder="Contoh: HP rusak, hadir dan dikonfirmasi kepala sekolah"></textarea></div>
  <button class="sa-btn pri big" id="msv">${ic('check')}Simpan koreksi</button>`);
  $('#mk',sh).value=p.masuk?'pulang':'masuk';
  $('#mk',sh).onchange=e=>{$('#mt',sh).value=e.target.value==='masuk'?(p.masuk||p.in):(p.pulang||p.out);};
  $('#msv',sh).onclick=async()=>{const r=await api('manual',{user_account_id:p.id,date,kind:$('#mk',sh).value,time:$('#mt',sh).value,reason:$('#mr',sh).value});if(!r.success)return toast(errMsg(r),true);sh.close();toast('Koreksi tersimpan.');kHari();};
}
async function kBulan(){
  const r=await api('month',{month:S.mmonth});
  if(!r.success)return K(`<div class="sa-note bad">${ic('alert')}<span>${esc(errMsg(r))}</span></div>`);
  S.cache.month=r;
  K(`${monthNav(S.mmonth,'km')}<div class="sa-row" style="margin-bottom:12px"><span class="sa-sub">${r.rows.length} karyawan · klik nama untuk melihat rincian</span><button class="sa-btn sm pri sa-right" id="kx">${ic('download')}Unduh Excel</button></div>
  <div class="sa-tbl-wrap"><table class="sa-tbl"><thead><tr><th>Nama</th><th class="n">Hari kerja</th><th class="n">Hadir</th><th class="n">Terlambat</th><th class="n">Menit</th><th class="n">Izin</th><th class="n">Sakit</th><th class="n">Cuti</th><th class="n">Dinas</th><th class="n">Tanpa ket.</th><th class="n">Tdk absen pulang</th><th class="n">Pulang awal</th></tr></thead>
  <tbody>${r.rows.map(x=>{const s=x.summary;return `<tr class="click" data-p="${esc(x.id)}"><td><b>${esc(x.name)}</b><div class="sa-small sa-muted">${esc(x.position||'')}</div></td><td class="n">${s.hari_kerja}</td><td class="n">${s.hadir}</td><td class="n">${s.terlambat||''}</td><td class="n">${s.menit_terlambat||''}</td><td class="n">${s.izin||''}</td><td class="n">${s.sakit||''}</td><td class="n">${s.cuti||''}</td><td class="n">${s.dinas||''}</td><td class="n" style="${s.alfa?'color:var(--bad);font-weight:700':''}">${s.alfa||''}</td><td class="n">${s.tidak_absen_pulang||''}</td><td class="n">${s.pulang_cepat||''}</td></tr>`;}).join('')||'<tr><td colspan="12" class="sa-empty">Belum ada data.</td></tr>'}</tbody></table></div>`);
  bindMonthNav('km',m=>{S.mmonth=m;kBulan();});
  $('#kx').onclick=()=>exportExcel(r).catch(e=>toast('Excel gagal dibuat: '+(e.message||e),true));
  $$('[data-p]').forEach(x=>x.onclick=async()=>{
    const p=r.rows.find(y=>y.id===x.dataset.p);
    const sh=sheet(p.name,loadingCard());
    const rr=await api('person_month',{user_account_id:p.id,month:S.mmonth});
    $('.sa-sheet-b',sh).innerHTML=rr.success?`<p class="sa-sub" style="margin-bottom:10px">${esc(fmtMonth(S.mmonth))}</p>`+personMonth(rr):`<div class="sa-note bad">${esc(errMsg(rr))}</div>`;
    if(rr.success)bindDays(rr);
  });
}
function loadScript(src){return new Promise((ok,no)=>{if(window.ExcelJS)return ok();const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('pustaka Excel tidak termuat'));document.head.appendChild(s);});}
async function exportExcel(r){
  toast('Menyiapkan Excel…');
  await loadScript(EXCELJS);
  const wb=new ExcelJS.Workbook();wb.creator='CQlass';
  const F={name:'Tahoma',size:10},FB={name:'Tahoma',size:10,bold:true},FH={name:'Tahoma',size:10,bold:true,color:{argb:'FFFFFFFF'}};
  const fill=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}});
  const border={top:{style:'thin',color:{argb:'FFD5E4E2'}},left:{style:'thin',color:{argb:'FFD5E4E2'}},bottom:{style:'thin',color:{argb:'FFD5E4E2'}},right:{style:'thin',color:{argb:'FFD5E4E2'}}};
  const title=(ws,t,cols)=>{ws.mergeCells(1,1,1,cols);ws.getCell(1,1).value=t;ws.getCell(1,1).font={name:'Tahoma',size:13,bold:true};ws.mergeCells(2,1,2,cols);ws.getCell(2,1).value='SD Islam Tahfizh Cahaya Qur\'an · '+fmtMonth(r.month);ws.getCell(2,1).font=F;};
  const head=(ws,row,vals)=>{const rw=ws.getRow(row);vals.forEach((v,i)=>{const c=rw.getCell(i+1);c.value=v;c.font=FH;c.fill=fill('FF0A6E6E');c.alignment={horizontal:'center',vertical:'middle',wrapText:true};c.border=border;});rw.height=30;};
  // 1. Rekap
  const ws=wb.addWorksheet('Rekap',{views:[{state:'frozen',ySplit:4,xSplit:2}]});
  const cols=['No','Nama','Jabatan','Hari kerja','Hadir','Terlambat','Total menit terlambat','Izin','Sakit','Cuti','Dinas luar','Tanpa keterangan','Tidak absen pulang','Pulang lebih awal','Masuk saat libur'];
  title(ws,'Rekap Absensi Karyawan',cols.length);head(ws,4,cols);
  r.rows.forEach((x,i)=>{const s=x.summary;const row=ws.addRow([i+1,x.name,x.position,s.hari_kerja,s.hadir,s.terlambat,s.menit_terlambat,s.izin,s.sakit,s.cuti,s.dinas,s.alfa,s.tidak_absen_pulang,s.pulang_cepat,s.hadir_libur]);row.eachCell({includeEmpty:true},(c,n)=>{c.font=F;c.border=border;if(n!==2&&n!==3)c.alignment={horizontal:'center'};});});
  ws.columns.forEach((c,i)=>{c.width=[5,30,20,10,8,10,12,7,7,7,9,11,11,11,10][i];});
  // 2. Harian (kode per tanggal)
  const wd=wb.addWorksheet('Harian',{views:[{state:'frozen',ySplit:4,xSplit:2}]});
  const dcols=['No','Nama',...r.dates.map(d=>Number(d.date.slice(8)))];
  title(wd,'Absensi Harian Karyawan',dcols.length);head(wd,4,dcols);
  const codeFill={H:'FFE6F5EE',T:'FFFDF3E1',I:'FFE8F1FA',S:'FFE8F1FA',C:'FFF2EBFA',D:'FFF2EBFA',A:'FFFDECEB',L:'FFEEF2F2',HL:'FFE8F4F4'};
  r.dates.forEach((d,i)=>{if(!d.work){const c=wd.getRow(4).getCell(i+3);c.fill=fill('FF7B9A98');}});
  r.rows.forEach((x,i)=>{const row=wd.addRow([i+1,x.name,...x.days.map(d=>(STATUS[d.code]||[])[3]||'')]);row.eachCell({includeEmpty:true},(c,n)=>{c.font=F;c.border=border;if(n>2){c.alignment={horizontal:'center'};const f=codeFill[c.value];if(f)c.fill=fill(f);}});});
  wd.getColumn(1).width=5;wd.getColumn(2).width=30;for(let i=3;i<=dcols.length;i++)wd.getColumn(i).width=4.5;
  const lg=wd.addRow([]);lg.getCell(2).value='Keterangan: H hadir, T terlambat, I izin, S sakit, C cuti, D dinas luar, A tanpa keterangan, L libur, HL masuk saat libur. Kolom gelap adalah hari libur.';lg.getCell(2).font={name:'Tahoma',size:9,italic:true};
  // 3. Jam masuk dan pulang
  const wj=wb.addWorksheet('Jam Masuk Pulang',{views:[{state:'frozen',ySplit:4}]});
  const jcols=['Nama','Tanggal','Hari','Status','Masuk','Pulang','Terlambat (menit)','Pulang lebih awal (menit)','Keterangan'];
  title(wj,'Jam Masuk dan Pulang Karyawan',jcols.length);head(wj,4,jcols);
  r.rows.forEach(x=>x.days.forEach(d=>{if(!d.masuk&&!d.pulang&&['libur','akan_datang','belum_berlaku'].includes(d.code))return;const ket=[];if(d.no_pulang)ket.push('Tidak absen pulang');if(d.manual)ket.push('Ada koreksi admin');const row=wj.addRow([x.name,fmtDate(d.date,false),DAYS[dowOf(d.date)],(STATUS[d.code]||[d.code])[0],d.masuk||'',d.pulang||'',d.late_min||'',d.early_min||'',ket.join(', ')]);row.eachCell({includeEmpty:true},c=>{c.font=F;c.border=border;});}));
  [28,18,9,18,8,8,11,13,26].forEach((w,i)=>wj.getColumn(i+1).width=w);
  [ws,wd,wj].forEach(s=>{s.getRow(1).height=20;s.pageSetup={orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0,paperSize:9};});
  const buf=await wb.xlsx.writeBuffer();
  if(window.__CQ_ABSEN_PREVIEW){toast('File Excel siap ('+Math.round(buf.byteLength/1024)+' KB). Di pratinjau ini file tidak bisa diunduh, di CQlass tombol ini langsung mengunduhnya.');return;}
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([buf],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));a.download=`Rekap Absensi Karyawan ${fmtMonth(r.month)}.xlsx`;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
}
async function kSetuju(){
  const r=await api('approvals');
  if(!r.success)return K(`<div class="sa-note bad">${ic('alert')}<span>${esc(errMsg(r))}</span></div>`);
  const lv=r.leaves.map(l=>`<div class="sa-item" style="align-items:flex-start"><div class="sa-grow"><div class="nm">${esc(l.name)}</div><div class="mt"><b>${esc(KIND_LABEL[l.kind]||l.kind)}</b> · ${esc(l.start_date===l.end_date?fmtDate(l.start_date):fmtShort(l.start_date)+' sampai '+fmtDate(l.end_date,false))}</div><div class="mt">${esc(l.note||'')}</div>${l.attachment_url?`<button class="sa-btn sm ghost" style="padding-left:0" data-zoom="${esc(l.attachment_url)}">${ic('doc',16)}Lihat surat</button>`:''}</div>
    <div style="display:flex;flex-direction:column;gap:6px"><button class="sa-btn sm pri" data-lv="${esc(l.id)}" data-d="approved">${ic('check',16)}Setujui</button><button class="sa-btn sm bad" data-lv="${esc(l.id)}" data-d="rejected">Tolak</button></div></div>`).join('');
  const dv=r.devices.map(d=>`<div class="sa-item"><div class="sa-grow"><div class="nm">${esc(d.name)}</div><div class="mt">HP baru · diajukan ${esc(fmtDate(jkt(new Date(d.created_at)).date,false))} ${esc(jkt(new Date(d.created_at)).time)}${d.user_agent?' · '+esc(uaShort(d.user_agent)):''}</div></div><button class="sa-btn sm pri" data-dv="${esc(d.id)}" data-d="approved">Setujui</button><button class="sa-btn sm bad" data-dv="${esc(d.id)}" data-d="revoked">Tolak</button></div>`).join('');
  const rc=r.recent.map(l=>{const st=LEAVE_STATUS[l.status];return `<div class="sa-item"><div class="sa-grow"><div class="nm">${esc(l.name)}</div><div class="mt">${esc(KIND_LABEL[l.kind]||l.kind)} · ${esc(l.start_date===l.end_date?fmtShort(l.start_date):fmtShort(l.start_date)+' sampai '+fmtShort(l.end_date))}${l.decision_note?' · '+esc(l.decision_note):''}</div></div><span class="sa-badge ${st[1]}">${st[0]}</span></div>`;}).join('');
  K(`<div class="sa-card"><h3>Pengajuan izin, sakit, cuti, dinas</h3><div class="sa-list">${lv||'<div class="sa-empty">Tidak ada pengajuan yang menunggu.</div>'}</div></div>
  <div class="sa-card"><h3>Pendaftaran HP baru</h3><p class="sa-sub" style="margin-bottom:6px">Satu akun hanya bisa absen dari satu HP. Menyetujui HP baru otomatis menonaktifkan HP lama karyawan tersebut.</p><div class="sa-list">${dv||'<div class="sa-empty">Tidak ada HP baru yang menunggu.</div>'}</div></div>
  ${rc?`<div class="sa-card"><h3>Keputusan terakhir</h3><div class="sa-list">${rc}</div></div>`:''}`);
  $$('[data-zoom]').forEach(x=>x.onclick=()=>zoom(x.dataset.zoom));
  $$('[data-lv]').forEach(x=>x.onclick=async()=>{let note='';if(x.dataset.d==='rejected'){note=prompt('Alasan menolak (tidak wajib):')||'';}const rr=await api('leave_decide',{id:x.dataset.lv,decision:x.dataset.d,note});if(!rr.success)return toast(errMsg(rr),true);toast(x.dataset.d==='approved'?'Pengajuan disetujui.':'Pengajuan ditolak.');kSetuju();});
  $$('[data-dv]').forEach(x=>x.onclick=async()=>{const rr=await api('device_decide',{id:x.dataset.dv,decision:x.dataset.d});if(!rr.success)return toast(errMsg(rr),true);toast(x.dataset.d==='approved'?'HP disetujui.':'HP ditolak.');kSetuju();});
}
function uaShort(ua){const m=ua.match(/\(([^)]+)\)/);return (m?m[1].split(';').slice(0,2).join(',').trim():ua).slice(0,60);}
async function kAtur(me){
  const r=await api('settings_get');
  if(!r.success)return K(`<div class="sa-note bad">${ic('alert')}<span>${esc(errMsg(r))}</span></div>`);
  const s=r.settings,can=r.can_edit,dis=can?'':'disabled';
  const ovs=r.overrides.filter(o=>o.work_date>=jkt().date).concat(r.overrides.filter(o=>o.work_date<jkt().date).slice(-5));
  const req=r.staff.filter(x=>!x.yayasan);
  K(`${can?'':`<div class="sa-note info" style="margin-bottom:12px">${ic('info')}<span>Pengaturan hanya bisa diubah Admin dan HRD.</span></div>`}
  <div class="sa-card"><h3>Status absensi</h3>${s.rollout==='all'?`<div class="sa-note ok">${ic('check')}<span>Berlaku untuk semua karyawan sejak ${esc(fmtDate(s.active_since))}.</span></div>${can?`<button class="sa-btn sm sa-mt" id="ro-back">Kembalikan ke uji coba</button>`:''}`:`<div class="sa-note warn">${ic('info')}<span>Masih uji coba. Saat ini hanya Admin, HRD, dan Pimpinan yang bisa absen lewat HP. Hari tanpa keterangan baru dihitung setelah absensi berlaku untuk semua.</span></div>${can?`<button class="sa-btn pri sa-mt" id="ro-all">${ic('users')}Berlakukan untuk semua karyawan</button>`:''}`}</div>
  <div class="sa-card"><h3>Lokasi sekolah</h3>
    <div class="sa-field"><label for="ln">Nama lokasi</label><input class="sa-in" id="ln" value="${esc(s.location_name)}" placeholder="Contoh: Gedung SD" ${dis}></div>
    <div class="sa-two"><div class="sa-field"><label for="lat">Garis lintang</label><input class="sa-in" id="lat" inputmode="decimal" value="${s.school_lat??''}" ${dis}></div><div class="sa-field"><label for="lng">Garis bujur</label><input class="sa-in" id="lng" inputmode="decimal" value="${s.school_lng??''}" ${dis}></div></div>
    ${can?`<div class="sa-row wrap" style="margin-bottom:12px"><button class="sa-btn sm" id="here">${ic('pin',16)}Pakai lokasi saya sekarang</button>${s.school_lat!=null?`<a class="sa-btn sm ghost" target="_blank" rel="noopener" href="https://www.google.com/maps?q=${encodeURIComponent(s.school_lat+','+s.school_lng)}">Lihat di peta</a>`:''}</div><p class="sa-sub" id="here-msg" style="margin:-4px 0 12px">Untuk mengisi titik, buka halaman ini di HP sambil berdiri di tengah area sekolah.</p>`:''}
    <div class="sa-two"><div class="sa-field"><label for="rad">Radius absen (meter)</label><input class="sa-in" id="rad" type="number" min="10" max="1000" value="${s.radius_m}" ${dis}></div><div class="sa-field"><label for="acc">Batas akurasi GPS (meter)</label><input class="sa-in" id="acc" type="number" min="10" max="1000" value="${s.max_accuracy_m}" ${dis}></div></div></div>
  <div class="sa-card"><h3>Jam kerja</h3>
    <div class="sa-hours">${[1,2,3,4,5,6,7].map(d=>{const h=s.work_hours[d];return `<label><input type="checkbox" class="sa-check" data-on="${d}" ${h.on?'checked':''} ${dis}>${DAYS[d]}</label><input class="sa-in" type="time" data-in="${d}" value="${h.in}" ${dis}><input class="sa-in" type="time" data-out="${d}" value="${h.out}" ${dis}>`;}).join('')}</div>
    <p class="sa-sub sa-mt">Hari yang tidak dicentang dihitung libur. Kolom kiri jam masuk, kanan jam pulang.</p>
    <div class="sa-two sa-mt"><div class="sa-field"><label for="tol">Toleransi terlambat (menit)</label><input class="sa-in" id="tol" type="number" min="0" max="120" value="${s.late_tolerance_min}" ${dis}></div><div class="sa-field"><label for="opn">Absen dibuka mulai</label><input class="sa-in" id="opn" type="time" value="${esc(s.open_from)}" ${dis}></div></div>
    ${can?`<button class="sa-btn pri big" id="save">${ic('check')}Simpan pengaturan</button>`:''}</div>
  <div class="sa-card"><h3>Libur dan hari masuk khusus</h3><p class="sa-sub" style="margin-bottom:10px">Libur dari kalender akademik sudah otomatis dihitung. Tambahkan di sini bila karyawan punya jadwal berbeda, misalnya tetap masuk saat libur siswa.</p>
    ${can?`<div class="sa-row wrap" style="margin-bottom:10px"><input class="sa-in" type="date" id="od" style="max-width:170px"><select class="sa-in" id="ow" style="max-width:150px"><option value="0">Libur</option><option value="1">Masuk</option></select><input class="sa-in sa-grow" id="ot" placeholder="Keterangan" style="min-width:140px"><button class="sa-btn sm pri" id="oadd">Tambah</button></div>`:''}
    <div class="sa-list">${ovs.map(o=>`<div class="sa-item"><div class="sa-grow"><div class="nm">${esc(fmtDate(o.work_date))}</div><div class="mt">${esc(o.title||'')}</div></div><span class="sa-badge ${o.is_workday?'b-p':'b-gray'}">${o.is_workday?'Masuk':'Libur'}</span>${can?`<button class="sa-btn sm ghost" data-odel="${esc(o.work_date)}" aria-label="Hapus">${ic('trash',16)}</button>`:''}</div>`).join('')||'<div class="sa-empty">Belum ada.</div>'}</div></div>
  <div class="sa-card"><h3>Karyawan yang tidak wajib absen</h3><p class="sa-sub" style="margin-bottom:10px">Akun Yayasan otomatis tidak wajib absen. Centang karyawan lain yang dibebaskan.</p>
    <input class="sa-in" id="ex-q" placeholder="Cari nama" style="margin-bottom:8px">
    <div class="sa-list" id="ex-list" style="max-height:300px;overflow:auto">${req.map(x=>`<label class="sa-item" data-nm="${esc(x.name.toLowerCase())}"><input type="checkbox" class="sa-check" data-ex="${esc(x.id)}" ${x.excluded?'checked':''} ${dis}><div class="sa-grow"><div class="nm">${esc(x.name)}</div><div class="mt">${esc(x.position||'')}</div></div></label>`).join('')}</div>
    ${can?`<button class="sa-btn pri sa-mt" id="ex-save">${ic('check')}Simpan daftar</button>`:''}</div>`);
  $('#ex-q').oninput=e=>{const q=e.target.value.toLowerCase();$$('#ex-list [data-nm]').forEach(x=>x.style.display=x.dataset.nm.includes(q)?'':'none');};
  if(!can)return;
  const save=async(body,msg)=>{const rr=await api('settings_save',body);if(!rr.success){toast(errMsg(rr),true);return false;}toast(msg||'Pengaturan tersimpan.');const b=await api('bootstrap');if(b.success)S.boot=b;kAtur(me);return true;};
  $('#here').onclick=()=>{
    const m=$('#here-msg');m.textContent='Membaca lokasi…';
    if(DEMO){const g=Demo.fakeGeo();$('#lat').value=g.lat.toFixed(6);$('#lng').value=g.lng.toFixed(6);m.textContent=`Lokasi terbaca dengan akurasi sekitar ${Math.round(g.acc)} m. Tekan Simpan pengaturan.`;return;}
    if(!navigator.geolocation){m.textContent='HP ini tidak mendukung lokasi.';return;}
    navigator.geolocation.getCurrentPosition(p=>{$('#lat').value=p.coords.latitude.toFixed(6);$('#lng').value=p.coords.longitude.toFixed(6);m.textContent=`Lokasi terbaca dengan akurasi sekitar ${Math.round(p.coords.accuracy)} m. Tekan Simpan pengaturan.`;},e=>{m.textContent=e.code===1?'Akses lokasi ditolak. Izinkan lokasi untuk halaman ini.':'Lokasi belum terbaca. Coba lagi di tempat terbuka.';},{enableHighAccuracy:true,timeout:30000,maximumAge:0});
  };
  $('#save').onclick=()=>{
    const wh={};for(let d=1;d<=7;d++)wh[d]={on:$(`[data-on="${d}"]`).checked,in:$(`[data-in="${d}"]`).value,out:$(`[data-out="${d}"]`).value};
    const body={location_name:$('#ln').value,radius_m:$('#rad').value,max_accuracy_m:$('#acc').value,work_hours:wh,late_tolerance_min:$('#tol').value,open_from:$('#opn').value};
    if($('#lat').value||$('#lng').value){body.school_lat=$('#lat').value;body.school_lng=$('#lng').value;}
    save(body);
  };
  if($('#ro-all'))$('#ro-all').onclick=()=>{if(s.school_lat==null)return toast('Atur titik lokasi sekolah dulu.',true);if(confirm('Mulai hari ini semua karyawan wajib absen lewat HP, dan hari tanpa absen akan tercatat tanpa keterangan. Lanjutkan?'))save({rollout:'all'},'Absensi berlaku untuk semua karyawan.');};
  if($('#ro-back'))$('#ro-back').onclick=()=>{if(confirm('Kembalikan ke uji coba? Karyawan selain Admin, HRD, dan Pimpinan tidak bisa absen sementara.'))save({rollout:'admin'},'Absensi kembali ke uji coba.');};
  $('#oadd').onclick=async()=>{const d=$('#od').value;if(!d)return toast('Pilih tanggal.',true);const rr=await api('override_save',{date:d,is_workday:$('#ow').value==='1',title:$('#ot').value});if(!rr.success)return toast(errMsg(rr),true);toast('Tanggal tersimpan.');kAtur(me);};
  $$('[data-odel]').forEach(x=>x.onclick=async()=>{const rr=await api('override_save',{date:x.dataset.odel,remove:true});if(!rr.success)return toast(errMsg(rr),true);kAtur(me);});
  $('#ex-save').onclick=()=>save({excluded_account_ids:$$('[data-ex]').filter(x=>x.checked).map(x=>x.dataset.ex)},'Daftar tersimpan.');
}

/* ---------- mulai ---------- */
async function start(){
  $('#app').innerHTML='<div class="sa-loading"><span class="sa-spin"></span>Memuat absensi…</div>';
  if(!DEMO&&!token())return renderLogin();
  try{const exp=localStorage.getItem(ST.EXPIRES);if(!DEMO&&exp&&Date.parse(exp)<=Date.now()){clearSession();return renderLogin('Sesi sudah berakhir. Silakan masuk lagi.');}}catch(_){}
  let r;try{r=await api('bootstrap');}catch(e){return;}
  if(!r.success){$('#app').innerHTML=`<div class="sa-login"><div class="sa-note bad">${ic('alert')}<span>${esc(errMsg(r))}</span></div><button class="sa-btn pri big sa-mt" onclick="location.reload()">${ic('refresh')}Coba lagi</button></div>`;return;}
  S.boot=r;
  if(/[?&]tab=kelola\b/.test(location.search)&&r.me.can_manage)S.tab='kelola';
  route();
}

window.__cqAbsen={start,api,jkt,distanceM,STATUS};

/* ---------- Mode pratinjau (data contoh, tanpa server) ---------- */
const Demo=(()=>{
  let seed=20261217;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
  const pad=n=>String(n).padStart(2,'0');
  const addMin=(t,m)=>{let x=Number(t.slice(0,2))*60+Number(t.slice(3))+m;return pad(Math.floor(x/60))+':'+pad(x%60);};
  const secs=t=>Number(t.slice(0,2))*3600+Number(t.slice(3,5))*60;
  const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10);};
  const now0=jkt();
  const firstPrev=shiftMonth(now0.month,-1)+'-01';
  const settings={school_lat:-6.402480,school_lng:106.794240,location_name:'Gedung SD (contoh)',radius_m:75,max_accuracy_m:100,rollout:'all',
    work_hours:{1:{on:true,in:'07:00',out:'16:00'},2:{on:true,in:'07:00',out:'16:00'},3:{on:true,in:'07:00',out:'16:00'},4:{on:true,in:'07:00',out:'16:00'},5:{on:true,in:'07:00',out:'16:00'},6:{on:false,in:'07:30',out:'12:00'},7:{on:false,in:'07:00',out:'12:00'}},
    late_tolerance_min:0,open_from:'05:00',excluded_account_ids:[],active_since:firstPrev};
  const names=[['Admin Contoh','Admin'],['Ahmad Fauzi','Guru Kelas'],['Siti Rahmawati','Guru Kelas'],['Budi Santoso','Guru PJOK'],['Dewi Lestari','Guru Kelas'],['Fajar Nugroho','Guru Tahfizh'],['Hana Pratiwi','Guru Kelas'],['Irfan Hakim','Operator'],['Laila Kurnia','HRD'],['Muhammad Rizki','Guru Tahfizh'],['Nur Aisyah','Guru Bahasa Inggris'],['Rina Marlina','Tata Usaha'],['Taufik Hidayat','Sapras'],['Yusuf Maulana','Guru Kelas']];
  const staff=names.map((n,i)=>({id:'demo-'+(i+1),name:n[0],position:n[1],yayasan:false}));
  staff.push({id:'demo-yys',name:'Pengurus Yayasan (contoh)',position:'Yayasan',yayasan:true});
  const ME=staff[0];
  const recs=[],leaves=[],overrides=[{work_date:'2026-12-25',is_workday:false,title:'Libur nasional (contoh)'}],devices=[{id:'dv1',user_account_id:'demo-6',user_agent:'Mozilla/5.0 (Linux; Android 14; Redmi Note 13)',status:'pending',created_at:new Date(Date.now()-3*3600e3).toISOString()}];
  const photos={};
  function face(name,hue){
    if(photos[name])return photos[name];
    const c=document.createElement('canvas');c.width=120;c.height=150;const g=c.getContext('2d');
    const gr=g.createLinearGradient(0,0,0,150);gr.addColorStop(0,`hsl(${hue},45%,82%)`);gr.addColorStop(1,`hsl(${hue},40%,62%)`);g.fillStyle=gr;g.fillRect(0,0,120,150);
    g.fillStyle=`hsl(${hue},30%,38%)`;g.beginPath();g.arc(60,62,26,0,7);g.fill();g.beginPath();g.ellipse(60,150,46,40,0,0,7);g.fill();
    g.fillStyle='#fff';g.font='700 16px Inter,sans-serif';g.textAlign='center';g.fillText(name.split(' ').map(x=>x[0]).slice(0,2).join(''),60,68);
    return photos[name]=c.toDataURL('image/jpeg',.8);
  }
  function rule(date){
    const h=settings.work_hours[dowOf(date)],base=h.on?h:settings.work_hours[1];
    const ov=overrides.find(o=>o.work_date===date);
    if(ov)return {work:ov.is_workday,title:ov.title||(ov.is_workday?'Hari masuk khusus':'Libur karyawan'),in:base.in,out:base.out};
    return {work:h.on,title:h.on?'':(dowOf(date)===7?'Ahad':'Sabtu'),in:h.in,out:h.out};
  }
  // isi data contoh dari awal bulan lalu sampai hari ini
  staff.filter(p=>!p.yayasan).forEach((p,pi)=>{
    for(let d=firstPrev;d<=now0.date;d=addDays(d,1)){
      const r=rule(d);if(!r.work)continue;
      const x=rnd();
      if(x<0.03&&d<now0.date){const len=rnd()<.5?1:2;leaves.push({id:'lv'+leaves.length,user_account_id:p.id,start_date:d,end_date:addDays(d,len-1),kind:['sakit','izin','dinas','cuti'][Math.floor(rnd()*4)],note:'Contoh pengajuan',status:'approved',created_at:d+'T00:00:00Z'});d=addDays(d,len-1);continue;}
      if(x<0.05&&d<now0.date)continue;// tanpa keterangan
      const late=rnd()<0.1;const tin=late?addMin('07:01',Math.floor(rnd()*35)):addMin('06:25',Math.floor(rnd()*34));
      if(d===now0.date&&now0.seconds<secs(tin))continue;
      recs.push({uid:p.id,date:d,kind:'masuk',time:tin,method:'selfie',dist:8+Math.floor(rnd()*50),photo:p.name,hue:pi*27});
      const noOut=rnd()<0.03;const tout=rnd()<0.05?addMin('14:30',Math.floor(rnd()*60)):addMin('16:00',Math.floor(rnd()*40));
      if(!noOut&&(d<now0.date||now0.seconds>secs(tout)))recs.push({uid:p.id,date:d,kind:'pulang',time:tout,method:'selfie',dist:8+Math.floor(rnd()*50),photo:p.name,hue:pi*27,note:secs(tout)<secs('16:00')?'Mengantar anak ke dokter (contoh)':''});
    }
  });
  // satu pengajuan menunggu persetujuan
  leaves.push({id:'lvp',user_account_id:'demo-5',start_date:addDays(now0.date,1),end_date:addDays(now0.date,1),kind:'izin',note:'Menghadiri pernikahan saudara (contoh)',status:'pending',created_at:new Date().toISOString()});
  const myRecs=()=>recs.filter(r=>r.uid===ME.id&&r.date===now0.date);
  // tanpa absen admin hari ini supaya tombol bisa dicoba
  for(let i=recs.length-1;i>=0;i--)if(recs[i].uid===ME.id&&recs[i].date===jkt().date)recs.splice(i,1);

  function compute(date,r,uid,now){
    const m=recs.find(x=>x.uid===uid&&x.date===date&&x.kind==='masuk'),p=recs.find(x=>x.uid===uid&&x.date===date&&x.kind==='pulang');
    const lv=leaves.find(l=>l.user_account_id===uid&&l.status==='approved'&&l.start_date<=date&&l.end_date>=date);
    const o={date,work:r.work,title:r.title,in:r.in,out:r.out,masuk:m?m.time:'',pulang:p?p.time:'',late_min:0,early_min:0,no_pulang:false,manual:!!(m&&m.method==='manual'||p&&p.method==='manual'),leave:lv?{id:lv.id,kind:lv.kind,note:lv.note}:null};
    if(m){if(r.work&&secs(m.time)>secs(r.in)+settings.late_tolerance_min*60)o.late_min=Math.ceil((secs(m.time)-secs(r.in))/60);
      if(p){if(r.work&&secs(p.time)<secs(r.out))o.early_min=Math.ceil((secs(r.out)-secs(p.time))/60);}else if(date<now.date||(date===now.date&&now.seconds>secs(r.out)+3*3600))o.no_pulang=true;
      o.code=!r.work?'hadir_libur':o.late_min>0?'terlambat':'hadir';return o;}
    if(!r.work){o.code='libur';return o;}if(lv){o.code=lv.kind;return o;}if(date>now.date){o.code='akan_datang';return o;}
    if(!settings.active_since||date<settings.active_since){o.code='belum_berlaku';return o;}
    if(date===now.date&&now.seconds<=secs(r.out)){o.code='belum_absen';return o;}o.code='alfa';return o;
  }
  function summarize(days){const s={hari_kerja:0,hadir:0,terlambat:0,menit_terlambat:0,izin:0,sakit:0,cuti:0,dinas:0,alfa:0,tidak_absen_pulang:0,pulang_cepat:0,hadir_libur:0};
    for(const d of days){if(d.work&&!['akan_datang','belum_berlaku'].includes(d.code))s.hari_kerja++;if(['hadir','terlambat'].includes(d.code))s.hadir++;if(d.code==='hadir_libur')s.hadir_libur++;if(d.code==='terlambat'){s.terlambat++;s.menit_terlambat+=d.late_min;}if(s[d.code]!==undefined&&['izin','sakit','cuti','dinas'].includes(d.code))s[d.code]++;if(d.code==='alfa')s.alfa++;if(d.no_pulang)s.tidak_absen_pulang++;if(d.early_min>0)s.pulang_cepat++;}return s;}
  const monthDates=m=>{const [y,mm]=m.split('-').map(Number),n=new Date(Date.UTC(y,mm,0)).getUTCDate();return Array.from({length:n},(_,i)=>`${m}-${pad(i+1)}`);};
  const required=()=>staff.filter(p=>!p.yayasan&&!settings.excluded_account_ids.includes(p.id));
  const shot=r=>r?{time:r.time,method:r.method,distance_m:r.dist??null,photo_url:r.method==='manual'?'':(r.img||face(r.photo,r.hue||0)),note:r.note||r.reason||''}:null;
  const ok=o=>Promise.resolve(Object.assign({success:true},o));
  const fail=(e,x)=>Promise.resolve(Object.assign({success:false,error:e},x||{}));
  function api(action,b){
    const now=jkt();
    if(action==='bootstrap'){const r=rule(now.date);return ok({me:{id:ME.id,name:ME.name,position:ME.position,can_manage:true,can_settings:true},eligible:true,eligible_reason:'',
      settings:{location_set:true,location_name:settings.location_name,radius_m:settings.radius_m,max_accuracy_m:settings.max_accuracy_m,rollout:settings.rollout,open_from:settings.open_from,late_tolerance_min:settings.late_tolerance_min,school_lat:settings.school_lat,school_lng:settings.school_lng},
      today:{date:now.date,server_time:now.time,rule:r,day:compute(now.date,r,ME.id,now),records:myRecs().map(x=>({kind:x.kind,...shot(x)})),device:{status:'approved'}}});}
    if(action==='check'){
      const r=rule(now.date),has=k=>myRecs().some(x=>x.kind===k);
      if(has(b.kind))return fail('already_checked');if(b.kind==='pulang'&&!has('masuk'))return fail('masuk_first');
      if(b.kind==='pulang'&&r.work&&now.time<r.out&&(b.note||'').trim().length<3)return fail('early_note_required',{out:r.out});
      const dist=Math.round(distanceM(b.lat,b.lng,settings.school_lat,settings.school_lng));if(dist>settings.radius_m)return fail('out_of_radius',{distance_m:dist,radius_m:settings.radius_m});
      recs.push({uid:ME.id,date:now.date,kind:b.kind,time:now.time,method:'selfie',dist,img:b.photo_base64,note:b.note||''});return ok({kind:b.kind,time:now.time,distance_m:dist});}
    if(action==='history'||action==='person_month'){const uid=action==='history'?ME.id:b.user_account_id;const days=monthDates(b.month).map(d=>compute(d,rule(d),uid,now));return ok({month:b.month,days,summary:summarize(days)});}
    if(action==='my_leaves')return ok({leaves:leaves.filter(l=>l.user_account_id===ME.id).sort((a,c)=>c.created_at.localeCompare(a.created_at))});
    if(action==='leave_submit'){if((b.note||'').trim().length<3)return fail('leave_note_required');if(!b.start_date||b.end_date<b.start_date)return fail('invalid_leave');leaves.push({id:'lv'+Date.now(),user_account_id:ME.id,start_date:b.start_date,end_date:b.end_date,kind:b.kind,note:b.note,status:'pending',created_at:new Date().toISOString(),att:b.attachment_base64||''});return ok({});}
    if(action==='leave_cancel'){const l=leaves.find(x=>x.id===b.id&&x.status==='pending');if(!l)return fail('not_found');l.status='cancelled';return ok({});}
    if(action==='day'){const r=rule(b.date);return ok({date:b.date,rule:r,rows:required().map(p=>{const m=recs.find(x=>x.uid===p.id&&x.date===b.date&&x.kind==='masuk'),q=recs.find(x=>x.uid===p.id&&x.date===b.date&&x.kind==='pulang');return {id:p.id,name:p.name,position:p.position,...compute(b.date,r,p.id,now),masuk_detail:shot(m),pulang_detail:shot(q)};})});}
    if(action==='month'){const ds=monthDates(b.month);return ok({month:b.month,dates:ds.map(d=>({date:d,...rule(d)})),rows:required().map(p=>{const days=ds.map(d=>compute(d,rule(d),p.id,now));return {id:p.id,name:p.name,position:p.position,summary:summarize(days),days};})});}
    if(action==='approvals'){const nm=id=>(staff.find(p=>p.id===id)||{}).name||'Karyawan';return ok({leaves:leaves.filter(l=>l.status==='pending').map(l=>({...l,name:nm(l.user_account_id),attachment_url:l.att||''})),devices:devices.filter(d=>d.status==='pending').map(d=>({...d,name:nm(d.user_account_id)})),recent:leaves.filter(l=>['approved','rejected'].includes(l.status)&&l.decided_at).map(l=>({...l,name:nm(l.user_account_id)}))});}
    if(action==='leave_decide'){const l=leaves.find(x=>x.id===b.id&&x.status==='pending');if(!l)return fail('not_found');l.status=b.decision;l.decided_at=new Date().toISOString();l.decision_note=b.note||'';return ok({});}
    if(action==='device_decide'){const d=devices.find(x=>x.id===b.id);if(!d)return fail('not_found');d.status=b.decision;return ok({});}
    if(action==='manual'){if((b.reason||'').trim().length<3)return fail('manual_reason_required');for(let i=recs.length-1;i>=0;i--)if(recs[i].uid===b.user_account_id&&recs[i].date===b.date&&recs[i].kind===b.kind)recs.splice(i,1);recs.push({uid:b.user_account_id,date:b.date,kind:b.kind,time:b.time,method:'manual',reason:b.reason});return ok({});}
    if(action==='settings_get')return ok({can_edit:true,settings:JSON.parse(JSON.stringify(settings)),overrides:overrides.slice().sort((a,c)=>a.work_date.localeCompare(c.work_date)),staff:staff.map(p=>({...p,excluded:settings.excluded_account_ids.includes(p.id)}))});
    if(action==='settings_save'){
      if(b.work_hours){for(const k in b.work_hours){const h=b.work_hours[k];if(secs(h.in)>=secs(h.out))return fail('invalid_work_hours');}settings.work_hours=b.work_hours;}
      ['location_name','open_from','excluded_account_ids'].forEach(k=>{if(b[k]!==undefined)settings[k]=b[k];});
      ['radius_m','max_accuracy_m','late_tolerance_min','school_lat','school_lng'].forEach(k=>{if(b[k]!==undefined)settings[k]=Number(b[k]);});
      if(b.rollout){settings.rollout=b.rollout;if(b.rollout==='all'&&!settings.active_since)settings.active_since=now.date;}
      return ok({});}
    if(action==='override_save'){const i=overrides.findIndex(o=>o.work_date===b.date);if(i>=0)overrides.splice(i,1);if(!b.remove)overrides.push({work_date:b.date,is_workday:!!b.is_workday,title:b.title||''});return ok({});}
    return fail('unknown_action');
  }
  function fakeCam(cam){
    cam.querySelector('video')&&cam.querySelector('video').remove();
    const c=document.createElement('canvas');c.width=360;c.height=480;const g=c.getContext('2d');
    const gr=g.createLinearGradient(0,0,0,480);gr.addColorStop(0,'#cfe9e6');gr.addColorStop(1,'#7fb7b2');g.fillStyle=gr;g.fillRect(0,0,360,480);
    g.fillStyle='#3d6f6b';g.beginPath();g.arc(180,200,78,0,7);g.fill();g.beginPath();g.ellipse(180,480,140,120,0,0,7);g.fill();
    g.fillStyle='#fff';g.font='600 15px Inter,sans-serif';g.textAlign='center';g.fillText('Kamera contoh',180,40);
    cam.prepend(c);
  }
  const fakeGeo=()=>({lat:settings.school_lat+0.00012,lng:settings.school_lng-0.00009,acc:12});
  return {api,fakeCam,fakeGeo};
})();

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
