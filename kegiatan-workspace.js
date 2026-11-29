/* CQlass — Ruang kerja Kabid Kegiatan (satu file, tanpa timer/pengawas halaman).
   Menggantikan: kegiatan-role-polish, kegiatan-dashboard-live, kegiatan-rapor-route,
   kegiatan-sidebar-clean, kegiatan-live-report(+coaches-only), kegiatan-exkul-attendance-live,
   kegiatan-exkul-settings.
   Isi: pemilih periode (tahun ajaran + semester), menu Kabid Kegiatan, Absensi Ekskul,
   Rapor Ekskul (PTS & ASAS), Pengaturan (target pertemuan & PIC kegiatan), tambahan dashboard.
   Hanya aktif untuk role Kabid Kegiatan; role lain tidak tersentuh. */
(function(){
  'use strict';
  if(window.__cqKegiatanWorkspaceV1)return;
  window.__cqKegiatanWorkspaceV1=true;

  const ROLES=['kegiatan','kabid_kegiatan'];
  const role=()=>{let r='';try{r=currentUser?.role||''}catch(_){}if(!r)try{r=JSON.parse(localStorage.getItem('cqlass_user')||'{}').role||''}catch(_){}return String(r).trim().toLowerCase().replace(/[\s-]+/g,'_')};
  const allowed=()=>ROLES.includes(role());
  const BASE=()=>(typeof SUPABASE_URL!=='undefined'&&SUPABASE_URL)||window.SUPABASE_URL||'';
  const KEY=()=>(typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'&&SUPABASE_PUBLISHABLE_KEY)||window.SUPABASE_PUBLISHABLE_KEY||'';
  const token=()=>typeof getAuthToken==='function'?getAuthToken():'';
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const low=v=>String(v==null?'':v).trim().toLowerCase();
  const toast=(m,bad)=>{if(typeof showToast==='function')showToast(m,bad)};
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  const fmtDate=v=>{if(!v)return'—';try{return new Intl.DateTimeFormat('id-ID',{weekday:'short',day:'numeric',month:'short',year:'numeric'}).format(new Date(v+'T12:00:00+07:00'))}catch(_){return v}};
  const fmtTime=v=>{if(!v)return'—';try{return new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'}).format(new Date(v))}catch(_){return'—'}};
  const ERR={forbidden:'Akun ini tidak memiliki akses.',readonly:'Data hanya dapat diubah Kabid Kegiatan.',session_invalid:'Sesi login sudah berakhir. Silakan masuk kembali.',period_archived:'Periode ini sudah diarsipkan dan hanya dapat dilihat.',period_not_found:'Periode yang dipilih tidak ditemukan.',active_semester_not_found:'Semester aktif belum diatur Admin.',invalid_target:'Target pertemuan harus angka 1–60.',invalid_assessment_period:'Jenis penilaian tidak valid.',grades_must_be_a_to_d:'Lengkapi Kehadiran, Kemampuan, dan Prestasi dengan A–D.',student_is_internal_extracurricular:'Siswa ini ikut ekskul internal; nilainya diisi pelatih.',external_student_not_found:'Data ekskul eksternal siswa tidak ditemukan pada periode ini.',invalid_pic_list:'Daftar PIC tidak valid.',invalid_category:'Jenis kegiatan tidak valid.',invalid_title:'Nama kegiatan minimal 3 huruf.',invalid_date:'Tanggal tidak valid.',date_outside_period:'Tanggal di luar rentang semester yang dipilih.',invalid_scope:'Pilih kelas/sasaran yang tersedia.'};

  async function call(fn,action,payload={}){
    const t=token();if(!t)throw new Error('Sesi login tidak ditemukan.');
    const ctl=new AbortController(),tm=setTimeout(()=>ctl.abort(),40000);
    try{
      const r=await fetch(BASE()+'/functions/v1/'+fn,{method:'POST',cache:'no-store',signal:ctl.signal,headers:{'Content-Type':'application/json',apikey:KEY(),Authorization:'Bearer '+KEY(),'x-session-token':t},body:JSON.stringify({action,...payload})});
      const raw=await r.text();let d={};try{d=raw?JSON.parse(raw):{}}catch(_){throw new Error('Respons server tidak valid.')}
      if(!r.ok||d.success===false)throw new Error(ERR[d.error]||d.message||d.error||('HTTP '+r.status));
      if(d.period_options)Period.absorb(d);
      return d;
    }catch(e){if(e?.name==='AbortError')throw new Error('Server terlalu lama merespons. Coba lagi.');throw e}
    finally{clearTimeout(tm)}
  }

  /* ---------- Ikon SVG (tanpa emoji) ---------- */
  const PATH={
    home:'<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    users:'<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6M15 15c3 0 5 1.6 5 5"/>',
    check:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 12l3 3 5-6"/>',
    award:'<circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 21l5-3 5 3-1.5-7.5"/>',
    settings:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
    download:'<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-8 8"/>'
  };
  const ic=(n,s=16)=>`<svg class="kgw-ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATH[n]||''}</svg>`;

  function css(){
    if(document.getElementById('kgw-style'))return;
    const s=document.createElement('style');s.id='kgw-style';s.textContent=`
    body.cq-role-kegiatan #content{padding-top:24px}
    .kgw{max-width:1280px;margin:0 auto}
    .kgw-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;margin-bottom:12px}.kgw-head h2{margin:0;font-size:23px;letter-spacing:-.02em;color:var(--text)}.kgw-head p{margin:5px 0 0;font-size:11px;color:var(--muted);line-height:1.5;max-width:760px}
    .kgw-period{display:flex;align-items:center;gap:8px;flex-wrap:wrap;background:#fff;border:1px solid var(--border);border-radius:13px;padding:9px 11px;margin-bottom:12px}
    .kgw-period label{font-size:9.5px;font-weight:850;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}.kgw-period select{min-width:230px}
    .kgw-chip{display:inline-flex;align-items:center;gap:5px;padding:5px 9px;border-radius:999px;font-size:9.5px;font-weight:850;background:#eef6f5;color:#1f6662}.kgw-chip.archive{background:#f1f1f3;color:#5f6670}.kgw-chip.upcoming{background:#eef3ff;color:#3f5a96}
    .kgw-hint{font-size:10px;color:var(--muted)}
    .kgw-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:11px}.kgw-tab{border:1px solid var(--border);background:#fff;border-radius:10px;padding:8px 13px;font:inherit;font-size:10.5px;font-weight:850;color:var(--muted);cursor:pointer;transition:background .15s,color .15s,border-color .15s}.kgw-tab:hover{border-color:#9fc8c5}.kgw-tab.active{background:var(--primary);border-color:var(--primary);color:#fff}
    .kgw-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px;margin-bottom:12px}.kgw-kpi{background:#fff;border:1px solid var(--border);border-radius:13px;padding:11px 12px;text-align:left;font:inherit;cursor:default}.kgw-kpi[data-click]{cursor:pointer}.kgw-kpi[data-click]:hover{border-color:#9fc8c5}.kgw-kpi.active{border-color:var(--primary);box-shadow:0 0 0 2px rgba(10,110,110,.09)}.kgw-kpi strong{display:block;font-size:22px;line-height:1.1;color:#075b59}.kgw-kpi span{display:block;font-size:9.5px;font-weight:850;color:var(--muted);margin-top:5px}.kgw-kpi.good strong{color:#2f7a52}.kgw-kpi.warn strong{color:#946200}.kgw-kpi.bad strong{color:#ad4c39}
    .kgw-card{background:#fff;border:1px solid var(--border);border-radius:14px;padding:14px;margin-bottom:12px}.kgw-card h3{margin:0 0 3px;font-size:13px}.kgw-card .kgw-sub{font-size:10px;color:var(--muted);margin-bottom:10px;line-height:1.45}
    .kgw-filters{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin-bottom:9px}.kgw-filters .kv2-input{min-width:200px;flex:1}
    .kgw-wrap{overflow:auto;border:1px solid var(--border);border-radius:12px;max-height:62vh}.kgw-table{width:100%;border-collapse:collapse;min-width:900px}.kgw-table th,.kgw-table td{padding:8px 9px;border-bottom:1px solid var(--border);text-align:left;vertical-align:middle;font-size:10.5px}.kgw-table th{position:sticky;top:0;background:#f4f8f8;color:var(--muted);font-size:9px;text-transform:uppercase;z-index:1}.kgw-table tr:last-child td{border-bottom:0}
    .kgw-table .kv2-btn{white-space:nowrap}.kgw-table td:first-child{white-space:nowrap}.kgw-table td b{font-weight:800}.kgw-name{min-width:150px}.kgw-recap td:first-child,.kgw-recap th:first-child{position:sticky;left:0;background:#fff;z-index:1;box-shadow:5px 0 10px rgba(0,0,0,.04)}.kgw-recap th:first-child{background:#f4f8f8;z-index:2}.kgw-rap td:last-child,.kgw-rap th:last-child{position:sticky;right:0;background:#fff;box-shadow:-5px 0 10px rgba(0,0,0,.05)}.kgw-rap th:last-child{background:#f4f8f8;z-index:2}
    .kgw-mini{font-size:9px;color:var(--muted);margin-top:2px;line-height:1.4}
    .kgw-g{display:inline-flex;min-width:26px;height:26px;align-items:center;justify-content:center;border-radius:8px;background:#edf7f5;color:#0b6864;font-weight:900;font-size:11px}.kgw-g.empty{background:#f3f4f4;color:#9aa}
    .kgw-st{display:inline-flex;padding:4px 8px;border-radius:999px;font-size:9px;font-weight:900;white-space:nowrap}.kgw-st.done{background:#e8f7ef;color:#357352}.kgw-st.part{background:#fff2de;color:#936500}.kgw-st.none{background:#fff0ec;color:#ad4c39}.kgw-st.off{background:#eef2f3;color:#667}
    .kgw-coaches{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:8px}.kgw-coach{border:1px solid var(--border);border-radius:12px;padding:10px;background:#fff;text-align:left;font:inherit;cursor:pointer}.kgw-coach:hover{border-color:#9fc8c5}.kgw-coach.active{border-color:var(--primary);box-shadow:0 0 0 2px rgba(10,110,110,.09)}.kgw-coach b{display:block;font-size:11px}.kgw-bar{height:6px;border-radius:99px;background:#edf2f2;overflow:hidden;margin:7px 0 4px}.kgw-bar i{display:block;height:100%;background:var(--primary)}
    .kgw-row{display:flex;justify-content:space-between;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--border)}.kgw-row:first-child{border-top:0}
    .kgw-grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
    .kgw-num{width:64px;text-align:center}
    .kgw-chips{display:flex;gap:5px;flex-wrap:wrap}.kgw-pchip{padding:4px 8px;border-radius:999px;background:#eef6f5;color:#1f6662;font-size:9.5px;font-weight:800}
    .kgw-overlay{position:fixed;inset:0;background:rgba(13,39,38,.46);z-index:99991;display:flex;align-items:center;justify-content:center;padding:16px}.kgw-modal{width:min(620px,96vw);max-height:90vh;overflow:auto;background:#fff;border-radius:16px;box-shadow:0 24px 70px rgba(0,0,0,.22)}.kgw-mhead{display:flex;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--border);position:sticky;top:0;background:#fff}.kgw-mbody{padding:14px 16px}.kgw-field{display:grid;gap:5px;margin-bottom:10px}.kgw-field label{font-size:9.5px;font-weight:850;color:var(--muted)}
    .kgw-picklist{max-height:320px;overflow:auto;border:1px solid var(--border);border-radius:10px}.kgw-pick{display:flex;gap:8px;align-items:center;padding:7px 10px;border-bottom:1px solid var(--border);font-size:10.5px}.kgw-pick:last-child{border-bottom:0}
    .kgw-ic{flex:none;vertical-align:-3px}
    #sidebar .kgw-nav{display:flex;align-items:center;gap:9px}
    .kgw-photo{display:inline-flex;align-items:center;gap:4px;color:var(--primary);font-weight:800;font-size:9.5px;text-decoration:none}
    @media(max-width:900px){.kgw-kpis{grid-template-columns:repeat(2,1fr)}.kgw-grid2{grid-template-columns:1fr}}
    @media(max-width:600px){.kgw-period select{min-width:0;width:100%}.kgw-head h2{font-size:20px}}
    `;document.head.appendChild(s);
  }

  /* ---------- Periode ---------- */
  const PKEY='cq_kegiatan_period_v1';
  const Period={
    sel:(()=>{try{return JSON.parse(sessionStorage.getItem(PKEY)||'null')}catch(_){return null}})(),
    options:[],loaded:false,loading:null,
    absorb(d){if(Array.isArray(d.period_options)&&d.period_options.length){this.options=d.period_options;this.loaded=true;if(this.sel&&!this.find(this.sel))this.set(null,true)}},
    find(s){return s&&this.options.find(o=>o.academic_year_id===s.academic_year_id&&Number(o.semester_no)===Number(s.semester_no))},
    active(){return this.options.find(o=>o.is_active)||null},
    current(){return this.find(this.sel)||this.active()},
    params(){const c=this.sel&&this.find(this.sel)?this.sel:null;return c?{academic_year_id:c.academic_year_id,semester_no:Number(c.semester_no)}:{}},
    key(){const c=this.current();return c?c.academic_year_id+'|'+c.semester_no:'active'},
    status(){return this.current()?.status||'active'},
    readonly(){return this.status()==='archive'},
    label(o=this.current()){return o?`${o.academic_year} · Semester ${o.semester_no}`:'Periode aktif'},
    set(o,silent){this.sel=o?{academic_year_id:o.academic_year_id,semester_no:Number(o.semester_no)}:null;try{this.sel?sessionStorage.setItem(PKEY,JSON.stringify(this.sel)):sessionStorage.removeItem(PKEY)}catch(_){}if(!silent)rerender()},
    async ensure(){if(this.loaded)return;if(!this.loading)this.loading=call('activity-report','period_options').catch(e=>{this.loading=null;throw e});await this.loading}
  };
  const STATUS_TEXT={active:'Aktif',archive:'Arsip · hanya lihat',upcoming:'Persiapan'};
  async function periodBar(el){
    if(!el)return;css();
    try{await Period.ensure()}catch(e){el.innerHTML=`<div class="kgw-period"><span class="kgw-hint">${esc(e.message)}</span></div>`;return}
    const cur=Period.current(),st=cur?.status||'active';
    el.innerHTML=`<div class="kgw-period" role="group" aria-label="Periode"><label for="kgw-period-select">${ic('calendar',14)} Periode</label><select id="kgw-period-select" class="kv2-select">${Period.options.slice().reverse().map(o=>`<option value="${esc(o.academic_year_id+'|'+o.semester_no)}" ${cur&&o.academic_year_id===cur.academic_year_id&&o.semester_no===cur.semester_no?'selected':''}>${esc(Period.label(o))}${o.is_active?' (aktif)':''}</option>`).join('')}</select><span class="kgw-chip ${esc(st)}">${st==='archive'?ic('lock',12):''}${esc(STATUS_TEXT[st]||st)}</span>${cur?.start_date?`<span class="kgw-hint">${esc(fmtDate(cur.start_date))} – ${esc(fmtDate(cur.end_date))}</span>`:''}${st==='upcoming'?'<span class="kgw-hint">Siapkan agenda dan target semester depan di sini.</span>':''}</div>`;
    el.querySelector('select').onchange=ev=>{const [y,n]=ev.target.value.split('|');const o=Period.options.find(x=>x.academic_year_id===y&&String(x.semester_no)===n);Period.set(o&&o.is_active?null:o)};
  }
  window.cqKegiatanPeriod={params:()=>Period.params(),key:()=>Period.key(),readonly:()=>Period.readonly(),status:()=>Period.status(),label:()=>Period.label(),bar:periodBar,absorb:d=>Period.absorb(d),ensure:()=>Period.ensure()};

  function rerender(){try{const id=typeof activeModule!=='undefined'&&activeModule?activeModule:'dashboard';setActiveModule(id)}catch(_){}}

  function modal(title,body,{onClose}={}){
    css();const o=document.createElement('div');o.className='kgw-overlay';o.innerHTML=`<div class="kgw-modal" role="dialog" aria-modal="true"><div class="kgw-mhead"><b style="font-size:13px">${esc(title)}</b><button type="button" class="kv2-btn ghost" data-close>Tutup</button></div><div class="kgw-mbody">${body}</div></div>`;
    const close=()=>{o.remove();onClose?.()};o.addEventListener('click',e=>{if(e.target===o||e.target.closest('[data-close]'))close()});document.body.appendChild(o);return{el:o,close};
  }
  function head(title,sub,actions=''){return`<div class="kgw-head"><div><h2>${esc(title)}</h2>${sub?`<p>${sub}</p>`:''}</div>${actions?`<div class="kv2-actions">${actions}</div>`:''}</div><div data-kgw-period></div>`}
  function csv(name,rows){const body=rows.map(r=>r.map(v=>{const s=String(v==null?'':v);return /[",\n;]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s}).join(';')).join('\n');const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['﻿'+body],{type:'text/csv;charset=utf-8'}));a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},500)}

  /* ======================= ABSENSI EKSKUL ======================= */
  const A={tab:'harian',date:'',rows:[],gaps:[],mode:'scheduled',status:'all',q:'',loadedAt:null,seq:0,ex:'',assign:'',recap:null,rseq:0};
  const ABS_ST={sudah:['Sudah lengkap','done'],sebagian:['Sebagian','part'],belum:['Belum diisi','none'],tidak_jadwal:['Tidak terjadwal','off']};
  async function renderAbsensi(c){
    css();if(!A.date)A.date=today();
    c.innerHTML=`<div class="kgw" id="kgw-abs">${head('Absensi Ekskul','Data dari portal pelatih ekskul: kelompok yang sudah/belum mengisi absensi, dan siapa saja siswa yang hadir di setiap pertemuan.',`<button class="kv2-btn ghost" onclick="kgwAbsReload()">${ic('refresh',14)} Muat Ulang</button>`)}<div class="kgw-tabs" role="tablist">${[['harian','Per Tanggal'],['rekap','Rekap Kehadiran Siswa']].map(([k,l])=>`<button type="button" role="tab" class="kgw-tab ${A.tab===k?'active':''}" aria-selected="${A.tab===k}" onclick="kgwAbsTab('${k}')">${l}</button>`).join('')}</div><div id="kgw-abs-body"><div class="kgw-card"><span class="spinner"></span> Memuat absensi...</div></div></div>`;
    periodBar(c.querySelector('[data-kgw-period]'));
    if(A.tab==='rekap')await loadRecapPage();else await loadAbsensi();
  }
  /* ---- Rekap kehadiran per siswa (siapa yang hadir di tiap pertemuan) ---- */
  const MARK={hadir:['H','done'],izin:['I','part'],sakit:['S','part'],alfa:['A','none'],alpa:['A','none']};
  function assignOptions(){const m=new Map();for(const r of A.rows)if(r.assignment_id)m.set(r.assignment_id,r);return[...m.values()].sort((a,b)=>a.extracurricular_name.localeCompare(b.extracurricular_name,'id')||String(a.assignment_label||a.coach_name).localeCompare(String(b.assignment_label||b.coach_name),'id',{numeric:true}))}
  async function loadRecapPage(){
    const body=document.getElementById('kgw-abs-body');if(!body)return;
    if(!A.rows.length){try{const d=await call('activity-extracurricular','attendance_live',{...Period.params(),date:A.date});A.rows=d.rows||[]}catch(e){body.innerHTML=`<div class="kgw-card kv2-empty">${esc(e.message)}</div>`;return}}
    const list=assignOptions(),exs=[...new Set(list.map(x=>x.extracurricular_name))];
    if(A.assign&&!list.some(x=>x.assignment_id===A.assign))A.assign='';
    if(A.assign)A.ex=list.find(x=>x.assignment_id===A.assign).extracurricular_name;
    const groups=list.filter(x=>!A.ex||x.extracurricular_name===A.ex);
    body.innerHTML=`<div class="kgw-card"><div class="kgw-filters"><select class="kv2-select" onchange="kgwRecapEx(this.value)"><option value="">Pilih ekskul...</option>${exs.map(n=>`<option ${A.ex===n?'selected':''}>${esc(n)}</option>`).join('')}</select><select class="kv2-select" onchange="kgwRecapOpen(this.value)" ${A.ex?'':'disabled'}><option value="">Pilih kelompok / pelatih...</option>${groups.map(g=>`<option value="${esc(g.assignment_id)}" ${A.assign===g.assignment_id?'selected':''}>${esc(g.assignment_label||'Kelompok')} · ${esc(g.coach_name||'')}</option>`).join('')}</select>${A.assign?`<button class="kv2-btn ghost" onclick="kgwRecapCsv()">${ic('download',14)} Unduh CSV</button>`:''}</div><div id="kgw-recap"><div class="kv2-empty">Pilih ekskul dan kelompok untuk melihat siapa saja yang hadir di setiap pertemuan pada ${esc(Period.label())}.</div></div></div>`;
    if(A.assign)await loadRecap();
  }
  async function loadRecap(){
    const box=document.getElementById('kgw-recap');if(!box||!A.assign)return;const seq=++A.rseq;box.innerHTML='<span class="spinner"></span> Memuat rekap...';
    try{const d=await call('activity-extracurricular','attendance_recap',{...Period.params(),assignment_id:A.assign});if(seq!==A.rseq)return;A.recap=d;paintRecap()}catch(e){if(seq===A.rseq)box.innerHTML=`<div class="kv2-empty">${esc(e.message)}</div>`}
  }
  function paintRecap(){
    const box=document.getElementById('kgw-recap'),d=A.recap;if(!box||!d)return;const ss=d.sessions||[],rows=d.students||[];
    const head=ss.map((x,i)=>`<th title="${esc(x.material||'')}" style="text-align:center;min-width:46px">${i+1}<div class="kgw-mini" style="text-transform:none">${esc(new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'short'}).format(new Date(x.session_date+'T12:00:00+07:00')))}</div></th>`).join('');
    const avg=rows.filter(r=>r.active&&r.percentage!=null),pct=avg.length?Math.round(avg.reduce((n,r)=>n+r.percentage,0)/avg.length):0;
    box.innerHTML=`<div class="kgw-kpis" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div class="kgw-kpi"><strong>${ss.length}</strong><span>Pertemuan tercatat</span></div><div class="kgw-kpi"><strong>${rows.filter(r=>r.active).length}</strong><span>Anggota aktif</span></div><div class="kgw-kpi good"><strong>${pct}%</strong><span>Rata-rata kehadiran</span></div><div class="kgw-kpi bad"><strong>${rows.filter(r=>r.active&&r.percentage!=null&&r.percentage<75).length}</strong><span>Kehadiran di bawah 75%</span></div></div>
      <div class="kgw-mini" style="margin-bottom:8px"><b>${esc(d.assignment.extracurricular_name)}</b> · ${esc(d.assignment.label||'')} · ${esc(d.assignment.coach_name||'')} · H = hadir, I = izin, S = sakit, A = alfa, kosong = belum diabsen.</div>
      ${ss.length?`<div class="kgw-wrap"><table class="kgw-table kgw-recap" style="min-width:${360+ss.length*48}px"><thead><tr><th>Siswa</th>${head}<th>H</th><th>I</th><th>S</th><th>A</th><th>Hadir</th></tr></thead><tbody>${rows.map(r=>`<tr${r.active?'':' style="opacity:.55"'}><td class="kgw-name"><b>${esc(r.name)}</b><div class="kgw-mini">${esc(r.class_name||'')}${r.active?'':' · bukan anggota aktif'}</div></td>${ss.map(x=>{const v=r.marks[x.id],m=MARK[low(v)];return`<td style="text-align:center" title="${esc((v||'Belum diabsen')+(r.notes[x.id]?' — '+r.notes[x.id]:''))}">${m?`<span class="kgw-st ${m[1]}" style="min-width:22px;justify-content:center">${m[0]}</span>`:'<span class="kgw-mini">·</span>'}</td>`}).join('')}<td>${r.hadir}</td><td>${r.izin}</td><td>${r.sakit}</td><td>${r.alfa}</td><td><b>${r.percentage==null?'—':r.percentage+'%'}</b></td></tr>`).join('')}</tbody></table></div>`:'<div class="kv2-empty">Belum ada pertemuan yang diisi pelatih pada periode ini.</div>'}`;
  }
  window.kgwAbsTab=t=>{A.tab=t==='rekap'?'rekap':'harian';rerender()};
  window.kgwRecapEx=v=>{A.ex=v;A.assign='';A.recap=null;loadRecapPage()};
  window.kgwRecapOpen=id=>{A.assign=id;A.recap=null;if(A.tab!=='rekap'){A.tab='rekap';return rerender()}loadRecapPage()};
  window.kgwRecapCsv=()=>{const d=A.recap;if(!d)return;const ss=d.sessions||[];csv(`kehadiran-${d.assignment.extracurricular_name}-${d.assignment.label||'kelompok'}.csv`.replace(/[^0-9A-Za-z.-]+/g,'-'),[['Nama','Kelas',...ss.map((x,i)=>'P'+(i+1)+' '+x.session_date),'Hadir','Izin','Sakit','Alfa','% Hadir'],...(d.students||[]).map(r=>[r.name,r.class_name,...ss.map(x=>r.marks[x.id]||''),r.hadir,r.izin,r.sakit,r.alfa,r.percentage==null?'':r.percentage])])};
  async function loadAbsensi(){
    const seq=++A.seq,body=document.getElementById('kgw-abs-body');if(body)body.innerHTML='<div class="kgw-card"><span class="spinner"></span> Memuat absensi...</div>';
    try{
      const p=Period.params();const [live,gaps]=await Promise.all([call('activity-extracurricular','attendance_live',{...p,date:A.date}),call('activity-extracurricular','attendance_gaps',p)]);
      if(seq!==A.seq)return;A.rows=live.rows||[];A.gaps=gaps.rows||[];A.loadedAt=new Date();paintAbsensi();
    }catch(e){if(seq===A.seq&&body)body.innerHTML=`<div class="kgw-card kv2-empty">${esc(e.message)}</div>`}
  }
  function absRows(){const q=low(A.q);return A.rows.filter(r=>{if(A.mode==='scheduled'&&!r.scheduled&&!['sudah','sebagian'].includes(r.status))return false;if(A.status!=='all'&&r.status!==A.status)return false;if(q&&!low([r.extracurricular_name,r.assignment_label,r.coach_name,r.material].join(' ')).includes(q))return false;return true})}
  function paintAbsensi(){
    const body=document.getElementById('kgw-abs-body');if(!body)return;
    const sch=A.rows.filter(r=>r.scheduled||['sudah','sebagian'].includes(r.status)),n=k=>sch.filter(r=>r.status===k).length,photo=sch.filter(r=>r.has_photo).length,rows=absRows();
    const grouped={};for(const g of A.gaps)(grouped[g.extracurricular_name]??=[]).push(g);
    body.innerHTML=`<div class="kgw-card"><div class="kgw-filters"><label class="kgw-hint">Tanggal <input type="date" class="kv2-input" style="min-width:0;flex:none" value="${esc(A.date)}" onchange="kgwAbsDate(this.value)"></label><button class="kv2-btn ghost" onclick="kgwAbsDate('${today()}')">Hari Ini</button><select class="kv2-select" onchange="kgwAbsSet('mode',this.value)"><option value="scheduled" ${A.mode==='scheduled'?'selected':''}>Hanya yang terjadwal</option><option value="all" ${A.mode==='all'?'selected':''}>Semua kelompok</option></select><select class="kv2-select" onchange="kgwAbsSet('status',this.value)"><option value="all">Semua status</option>${Object.entries(ABS_ST).map(([k,v])=>`<option value="${k}" ${A.status===k?'selected':''}>${v[0]}</option>`).join('')}</select><input class="kv2-input" placeholder="Cari ekskul / pelatih / materi..." value="${esc(A.q)}" oninput="kgwAbsSet('q',this.value,true)"><span class="kgw-hint">Diperbarui ${esc(fmtTime(A.loadedAt))}</span></div>
      <div class="kgw-kpis"><div class="kgw-kpi"><strong>${sch.length}</strong><span>Kelompok terjadwal</span></div><div class="kgw-kpi good"><strong>${n('sudah')}</strong><span>Sudah lengkap</span></div><div class="kgw-kpi warn"><strong>${n('sebagian')}</strong><span>Sebagian</span></div><div class="kgw-kpi bad"><strong>${n('belum')}</strong><span>Belum diisi</span></div><div class="kgw-kpi"><strong>${photo}</strong><span>Ada foto</span></div></div>
      <div class="kgw-wrap"><table class="kgw-table"><thead><tr><th>Ekskul</th><th>Kelompok / Pelatih</th><th>Status</th><th>Absensi</th><th>H / I / S / A</th><th>Materi</th><th>Foto</th></tr></thead><tbody id="kgw-abs-rows">${absBody(rows)}</tbody></table></div></div>
      <div class="kgw-card"><h3>Tanggal Absensi yang Belum Lengkap</h3><div class="kgw-sub">Sesi yang sudah dibuat pelatih pada ${esc(Period.label())}, tetapi masih ada peserta aktif yang absensinya kosong.</div>${A.gaps.length?Object.keys(grouped).sort((a,b)=>a.localeCompare(b,'id')).map(name=>`<details class="kgw-row" style="display:block"><summary style="cursor:pointer;font-size:11px"><b>${esc(name)}</b> <span class="kgw-mini">· ${grouped[name].length} tanggal</span></summary>${grouped[name].map(g=>`<div class="kgw-mini" style="margin:6px 0 0 12px"><b>${esc(fmtDate(g.session_date))}</b> — ${g.missing_count} siswa: ${esc((g.missing_students||[]).map(x=>x.name).join(', '))}</div>`).join('')}</details>`).join(''):'<div class="kv2-empty">Semua sesi yang tercatat sudah lengkap absensinya.</div>'}</div>`;
  }
  function absBody(rows){return rows.length?rows.map(r=>{const st=ABS_ST[r.status]||[r.status,'off'],s=r.attendance_summary||{};return`<tr style="cursor:pointer" title="Lihat siapa saja yang hadir" onclick="kgwRecapOpen('${esc(r.assignment_id)}')"><td><b>${esc(r.extracurricular_name)}</b><div class="kgw-mini">${esc([r.day_text,r.time_text].filter(Boolean).join(' · '))}</div></td><td>${esc(r.assignment_label||'—')}<div class="kgw-mini">${esc(r.coach_name||'')}</div></td><td><span class="kgw-st ${st[1]}">${esc(st[0])}</span></td><td>${r.attendance_records||0} / ${r.expected_students||0}</td><td>${s.Hadir||0} / ${s.Izin||0} / ${s.Sakit||0} / ${s.Alfa||0}</td><td style="max-width:260px">${esc(r.material||'—')}</td><td>${r.photo_url?`<a class="kgw-photo" href="${esc(r.photo_url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${ic('image',13)} Lihat</a>`:'<span class="kgw-mini">—</span>'}</td></tr>`}).join(''):'<tr><td colspan="7"><div class="kv2-empty">Tidak ada kelompok sesuai filter.</div></td></tr>'}
  window.kgwAbsReload=()=>A.tab==='rekap'?(A.rows=[],loadRecapPage()):loadAbsensi();
  window.kgwAbsDate=v=>{A.date=v||today();loadAbsensi()};
  window.kgwAbsSet=(k,v,soft)=>{A[k]=v;if(soft){const tb=document.getElementById('kgw-abs-rows');if(tb)tb.innerHTML=absBody(absRows());return}paintAbsensi()};

  /* ======================= RAPOR EKSKUL (PTS / ASAS) ======================= */
  const R={mode:'PTS',source:'all',coach:'',cls:'',act:'',status:'',q:'',data:null,cache:new Map(),seq:0,ext:null};
  const RST={complete:['Lengkap','done'],attendance_pending:['Absensi kurang','part'],grades_pending:['Nilai kurang','part'],partial:['Sebagian','part'],not_started:['Belum mulai','none']};
  async function gradesFor(mode,force){
    const k=Period.key()+'|'+mode,hit=R.cache.get(k);
    if(hit&&!force&&Date.now()-hit.at<120000)return hit.data;
    const d=await call('activity-extracurricular-report-grades','list',{...Period.params(),assessment_period:mode});
    R.cache.set(k,{at:Date.now(),data:d});return d;
  }
  async function renderRapor(c){
    css();
    c.innerHTML=`<div class="kgw" id="kgw-rap">${head('Rapor Ekskul','Kelengkapan nilai rapor ekskul per pelatih dan siswa. <b>PTS</b> memakai pertemuan awal sesuai target PTS; <b>ASAS</b> memakai pertemuan berikutnya sesuai target semester.',`<button class="kv2-btn ghost" onclick="kgwRapCsv()">${ic('download',14)} Unduh CSV</button><button class="kv2-btn ghost" onclick="kgwRapReload()">${ic('refresh',14)} Muat Ulang</button>`)}<div class="kgw-tabs" role="tablist">${['PTS','SEMESTER'].map(m=>`<button type="button" role="tab" class="kgw-tab ${R.mode===m?'active':''}" aria-selected="${R.mode===m}" onclick="kgwRapMode('${m}')">${m==='PTS'?'Nilai PTS':'Nilai ASAS'}</button>`).join('')}</div><div id="kgw-rap-body"><div class="kgw-card"><span class="spinner"></span> Memuat nilai...</div></div></div>`;
    periodBar(c.querySelector('[data-kgw-period]'));
    await loadRapor(false);
  }
  async function loadRapor(force){
    const seq=++R.seq,body=document.getElementById('kgw-rap-body');if(body&&(!R.data||force))body.innerHTML='<div class="kgw-card"><span class="spinner"></span> Memuat nilai...</div>';
    try{const d=await gradesFor(R.mode,force);if(seq!==R.seq)return;R.data=d;paintRapor()}catch(e){if(seq===R.seq&&body)body.innerHTML=`<div class="kgw-card kv2-empty">${esc(e.message)}</div>`}
  }
  function rapBase(){return(R.data?.rows||[]).filter(r=>R.source==='all'||r.source===R.source)}
  function rapRows(){const q=low(R.q);return rapBase().filter(r=>(!R.coach||r.coach_name===R.coach)&&(!R.cls||r.class_name===R.cls)&&(!R.act||r.activity_name===R.act)&&(!R.status||r.input_state===R.status||(R.status==='grades_pending'&&r.input_state==='partial'))&&(!q||low([r.student_name,r.nis,r.class_name,r.activity_name,r.coach_name].join(' ')).includes(q)))}
  function coachStats(){const m=new Map();for(const r of rapBase()){const k=r.source==='external'?'Ekskul eksternal (orang tua / lembaga)':r.coach_name;if(!m.has(k))m.set(k,{name:k,key:r.source==='external'?'Pelatih eksternal':r.coach_name,total:0,done:0,att:0,grade:0,none:0,acts:new Set()});const s=m.get(k);s.total++;s.acts.add(r.activity_name);if(r.input_state==='complete')s.done++;else if(r.input_state==='attendance_pending')s.att++;else if(r.input_state==='not_started')s.none++;else s.grade++}return[...m.values()].sort((a,b)=>(a.done/a.total)-(b.done/b.total)||b.total-a.total)}
  const uniq=(k)=>[...new Set(rapBase().map(r=>r[k]).filter(Boolean))].sort((a,b)=>String(a).localeCompare(String(b),'id',{numeric:true}));
  const gHtml=v=>`<span class="kgw-g ${!v||v==='-'?'empty':''}">${esc(v||'-')}</span>`;
  function paintRapor(){
    const body=document.getElementById('kgw-rap-body'),d=R.data;if(!body||!d)return;
    const base=rapBase(),s={total:base.length,done:base.filter(r=>r.input_state==='complete').length,att:base.filter(r=>r.input_state==='attendance_pending').length,grade:base.filter(r=>['grades_pending','partial'].includes(r.input_state)).length,none:base.filter(r=>r.input_state==='not_started').length};
    const label=R.mode==='PTS'?'PTS':'ASAS',coaches=coachStats(),pr=d.pramuka;
    body.innerHTML=`<div class="kgw-kpis">${[['','Total nilai',s.total,''],['complete','Lengkap',s.done,'good'],['attendance_pending','Absensi kurang',s.att,'warn'],['grades_pending','Nilai belum lengkap',s.grade,'warn'],['not_started','Belum mulai',s.none,'bad']].map(([k,l,v,cls])=>`<button type="button" class="kgw-kpi ${cls} ${R.status===k?'active':''}" data-click onclick="kgwRapSet('status','${k}')"><strong>${v}</strong><span>${l}</span></button>`).join('')}</div>
      <div class="kgw-card"><h3>Status per Pelatih — ${label}</h3><div class="kgw-sub">Urut dari yang paling perlu ditindaklanjuti. Klik kartu untuk menyaring tabel.</div><div class="kgw-coaches">${coaches.length?coaches.map(c=>{const pct=c.total?Math.round(c.done*100/c.total):0;return`<button type="button" class="kgw-coach ${R.coach===c.key?'active':''}" onclick="kgwRapSet('coach',${esc(JSON.stringify(R.coach===c.key?'':c.key))})"><b>${esc(c.name)}</b><div class="kgw-mini">${esc([...c.acts].slice(0,3).join(', '))}${c.acts.size>3?' …':''}</div><div class="kgw-bar"><i style="width:${pct}%"></i></div><div class="kgw-mini">${c.done}/${c.total} lengkap${c.att?` · absensi kurang ${c.att}`:''}${c.grade?` · nilai kurang ${c.grade}`:''}${c.none?` · belum ${c.none}`:''}</div></button>`}).join(''):'<div class="kv2-empty">Belum ada peserta ekskul pada periode ini.</div>'}</div></div>
      <div class="kgw-card"><div class="kgw-filters"><select class="kv2-select" onchange="kgwRapSet('source',this.value)">${[['all','Internal & eksternal'],['internal','Internal'],['external','Eksternal']].map(([v,l])=>`<option value="${v}" ${R.source===v?'selected':''}>${l}</option>`).join('')}</select><select class="kv2-select" onchange="kgwRapSet('cls',this.value)"><option value="">Semua kelas</option>${uniq('class_name').map(v=>`<option ${R.cls===v?'selected':''}>${esc(v)}</option>`).join('')}</select><select class="kv2-select" onchange="kgwRapSet('act',this.value)"><option value="">Semua ekskul</option>${uniq('activity_name').map(v=>`<option ${R.act===v?'selected':''}>${esc(v)}</option>`).join('')}</select><select class="kv2-select" onchange="kgwRapSet('coach',this.value)"><option value="">Semua pelatih</option>${uniq('coach_name').map(v=>`<option ${R.coach===v?'selected':''}>${esc(v)}</option>`).join('')}</select><input class="kv2-input" placeholder="Cari siswa / NIS..." value="${esc(R.q)}" oninput="kgwRapSet('q',this.value,true)"><button class="kv2-btn ghost" onclick="kgwRapReset()">Reset</button><span class="kv2-badge" id="kgw-rap-count"></span></div>
      <div class="kgw-wrap"><table class="kgw-table kgw-rap"><thead><tr><th>Sumber</th><th>Siswa</th><th>Kelas</th><th>Ekskul / Pelatih</th><th>Kehadiran</th><th>Kemampuan</th><th>Prestasi</th><th>Status ${label}</th><th></th></tr></thead><tbody id="kgw-rap-rows"></tbody></table></div><div class="kgw-mini" style="margin-top:8px">Kehadiran internal dihitung otomatis dari absensi pelatih (${label}: ${R.mode==='PTS'?'pertemuan 1 sampai target PTS':'pertemuan setelah target PTS sampai target semester'}). Nilai eksternal dapat diisi lewat web ekskul eksternal atau tombol Isi Nilai.</div></div>
      ${pr?`<div class="kgw-card"><h3>Nilai Pramuka</h3><div class="kgw-sub">Diisi Pembina Pramuka untuk rapor semester. ${pr.filled}/${pr.total} siswa sudah bernilai.</div><div class="kgw-coaches">${(pr.classes||[]).map(x=>{const pct=x.total?Math.round(x.filled*100/x.total):0;return`<div class="kgw-coach" style="cursor:default"><b>${esc(x.class_name)}</b><div class="kgw-bar"><i style="width:${pct}%"></i></div><div class="kgw-mini">${x.filled}/${x.total} siswa</div></div>`}).join('')}</div></div>`:''}`;
    paintRapRows();
  }
  function paintRapRows(){
    const tb=document.getElementById('kgw-rap-rows');if(!tb)return;const rows=rapRows(),edit=!Period.readonly();
    const cnt=document.getElementById('kgw-rap-count');if(cnt)cnt.textContent=rows.length+' baris';
    tb.innerHTML=rows.length?rows.slice(0,800).map(r=>{const st=RST[r.input_state]||[r.status_detail||r.input_state,'part'];const att=r.source==='internal'?`<div class="kgw-mini">${r.attendance_complete?'Absensi '+r.attendance_records_recorded+'/'+r.attendance_target+' lengkap':'Absensi '+(r.attendance_records_recorded||0)+'/'+(r.attendance_target||0)+' · sesi '+(r.attendance_sessions_recorded||0)}</div>`:'';return`<tr><td><span class="kgw-st ${r.source==='external'?'off':'done'}">${r.source==='external'?'Eksternal':'Internal'}</span></td><td class="kgw-name"><b>${esc(r.student_name)}</b><div class="kgw-mini">${esc(r.nis||'')}</div></td><td style="white-space:nowrap">${esc(r.class_name)}</td><td>${esc(r.activity_name)}<div class="kgw-mini">${esc(r.source==='external'?(r.institution_name||'Lembaga luar'):r.coach_name+(r.group_label?' · '+r.group_label:''))}</div></td><td>${gHtml(r.activity_grade)}${att}</td><td>${gHtml(r.skill_grade)}</td><td>${gHtml(r.competition_grade)}${r.competition_note?`<div class="kgw-mini">${esc(r.competition_note)}</div>`:''}</td><td><span class="kgw-st ${st[1]}">${esc(st[0])}</span>${r.input_state!=='complete'&&r.status_detail?`<div class="kgw-mini">${esc(r.status_detail)}</div>`:''}</td><td>${r.source==='external'&&edit&&r.external_student_id?`<button class="kv2-btn secondary" onclick="kgwExtEdit('${esc(r.external_student_id)}')">Isi Nilai</button>`:''}</td></tr>`}).join('')+(rows.length>800?`<tr><td colspan="9" class="kgw-mini">Menampilkan 800 baris pertama. Gunakan filter atau Unduh CSV.</td></tr>`:''):'<tr><td colspan="9"><div class="kv2-empty">Tidak ada data sesuai filter.</div></td></tr>';
  }
  window.kgwRapMode=m=>{R.mode=m==='SEMESTER'?'SEMESTER':'PTS';R.data=null;rerender()};
  window.kgwRapReload=()=>loadRapor(true);
  window.kgwRapSet=(k,v,soft)=>{R[k]=v;if(soft)return paintRapRows();paintRapor()};
  window.kgwRapReset=()=>{Object.assign(R,{source:'all',coach:'',cls:'',act:'',status:'',q:''});paintRapor()};
  window.kgwRapCsv=()=>{const rows=rapRows();if(!rows.length){toast('Tidak ada data untuk diunduh.',true);return}const label=R.mode==='PTS'?'PTS':'ASAS';csv(`nilai-ekskul-${label}-${Period.label().replace(/[^0-9A-Za-z]+/g,'-')}.csv`,[['Sumber','Nama','NIS','Kelas','Ekskul','Pelatih/Lembaga','Kehadiran','Kemampuan','Prestasi','Status','Keterangan'],...rows.map(r=>[r.source==='external'?'Eksternal':'Internal',r.student_name,r.nis,r.class_name,r.activity_name,r.source==='external'?r.institution_name:r.coach_name,r.activity_grade,r.skill_grade,r.competition_grade,(RST[r.input_state]||[r.input_state])[0],r.status_detail||r.competition_note||''])])};
  window.kgwExtEdit=id=>{
    const r=(R.data?.rows||[]).find(x=>x.external_student_id===id);if(!r)return;const label=R.mode==='PTS'?'PTS':'ASAS';
    const sel=(n,v)=>`<select id="kgw-x-${n}" class="kv2-select">${['','A','B','C','D'].map(g=>`<option value="${g}" ${String(v||'').replace('-','')===g?'selected':''}>${g||'Pilih'}</option>`).join('')}</select>`;
    const m=modal(`Nilai ${label} Ekskul Eksternal`,`<div class="kgw-mini" style="margin-bottom:10px"><b>${esc(r.student_name)}</b> · ${esc(r.class_name)} · ${esc(r.activity_name)} · ${esc(Period.label())}</div><div class="kgw-grid2"><div class="kgw-field"><label>Kehadiran</label>${sel('a',r.activity_grade)}</div><div class="kgw-field"><label>Kemampuan</label>${sel('s',r.skill_grade)}</div><div class="kgw-field"><label>Prestasi</label>${sel('c',r.competition_grade)}</div><div class="kgw-field"><label>Keterangan lomba (opsional)</label><input id="kgw-x-n" class="kv2-input" maxlength="500" value="${esc(r.competition_note||'')}"></div></div><div class="kv2-actions" style="justify-content:flex-end"><button class="kv2-btn" id="kgw-x-save">Simpan Nilai ${label}</button></div>`);
    m.el.querySelector('#kgw-x-save').onclick=async ev=>{const b=ev.currentTarget;b.disabled=true;try{await call('activity-external-assessment-admin','save',{...Period.params(),assessment_period:R.mode,external_student_id:id,activity_grade:m.el.querySelector('#kgw-x-a').value,skill_grade:m.el.querySelector('#kgw-x-s').value,competition_grade:m.el.querySelector('#kgw-x-c').value,competition_note:m.el.querySelector('#kgw-x-n').value});toast(`Nilai ${label} tersimpan.`);m.close();await loadRapor(true)}catch(e){toast(e.message,true);b.disabled=false}};
  };

  /* ======================= PENGATURAN ======================= */
  const G={tab:'target',targets:null,canEdit:false,pics:null,seq:0};
  const CAT={MD:'Market Day',NATIVE:'Native Teacher',JUMSIH:'Jumsih',EKSKUL:'Ekskul',JUMAT_BERBAGI:"Jum'at Berbagi",PEKAN_BAHASA:'Pekan Bahasa',TASMI:"Tasmi' Syahriyyah",BUNDAKU_GURUKU:'Bundaku Guruku',LAINNYA:'Kegiatan Lainnya'};
  async function renderPengaturan(c){
    css();
    c.innerHTML=`<div class="kgw" id="kgw-set">${head('Pengaturan Kegiatan','Atur sendiri target pertemuan ekskul per semester dan guru PIC tiap jenis kegiatan. Perubahan berlaku langsung.')}<div class="kgw-tabs" role="tablist">${[['target','Target Pertemuan'],['pic','PIC Kegiatan']].map(([k,l])=>`<button type="button" role="tab" class="kgw-tab ${G.tab===k?'active':''}" aria-selected="${G.tab===k}" onclick="kgwSetTab('${k}')">${l}</button>`).join('')}</div><div id="kgw-set-body"><div class="kgw-card"><span class="spinner"></span> Memuat...</div></div></div>`;
    const bar=c.querySelector('[data-kgw-period]');if(G.tab==='target')periodBar(bar);else bar.remove();
    const seq=++G.seq,body=c.querySelector('#kgw-set-body');
    try{
      if(G.tab==='target'){const d=await call('activity-extracurricular-settings','list',Period.params());if(seq!==G.seq)return;G.targets=d.rows||[];G.canEdit=!!d.can_edit;paintTargets(body)}
      else{const d=await call('activity-report','pic_list');if(seq!==G.seq)return;G.pics=d;paintPics(body)}
    }catch(e){if(seq===G.seq)body.innerHTML=`<div class="kgw-card kv2-empty">${esc(e.message)}</div>`}
  }
  function paintTargets(body){
    const rows=G.targets||[],edit=G.canEdit;
    body.innerHTML=`<div class="kgw-card"><h3>Target Pertemuan — ${esc(Period.label())}</h3><div class="kgw-sub">Target PTS = jumlah pertemuan awal untuk nilai PTS. Target ASAS = jumlah pertemuan berikutnya untuk nilai akhir semester. Nilai Kehadiran dihitung ulang otomatis.${edit?'':' <b>Periode ini hanya dapat dilihat.</b>'}</div>
      <div class="kgw-wrap"><table class="kgw-table" style="min-width:820px"><thead><tr><th>Ekskul</th><th>Target PTS</th><th>Target ASAS</th><th>Total</th><th>Pertemuan tercatat per kelompok</th><th></th></tr></thead><tbody>${rows.length?rows.map(r=>`<tr><td><b>${esc(r.name)}</b><div class="kgw-mini">${esc([r.day_text,r.time_text].filter(Boolean).join(' · '))}${r.is_default?' · target bawaan':''}</div></td><td><input id="kgw-t-p-${esc(r.extracurricular_id)}" class="kv2-input kgw-num" type="number" min="1" max="60" value="${r.pts_target_sessions}" ${edit?'':'disabled'} oninput="kgwTgtSum('${esc(r.extracurricular_id)}')"></td><td><input id="kgw-t-s-${esc(r.extracurricular_id)}" class="kv2-input kgw-num" type="number" min="1" max="60" value="${r.semester_target_sessions}" ${edit?'':'disabled'} oninput="kgwTgtSum('${esc(r.extracurricular_id)}')"></td><td id="kgw-t-t-${esc(r.extracurricular_id)}"><b>${r.total_target_sessions}</b></td><td>${(r.groups||[]).length?(r.groups||[]).map(g=>`<div class="kgw-mini"><b>${esc(g.label||g.coach_name||'Kelompok')}</b> — PTS ${g.pts_recorded}/${r.pts_target_sessions} · ASAS ${g.semester_recorded}/${r.semester_target_sessions}${g.latest_session?' · terakhir '+esc(fmtDate(g.latest_session)):''}</div>`).join(''):'<span class="kgw-mini">Belum ada kelompok/pelatih</span>'}</td><td>${edit?`<button class="kv2-btn" onclick="kgwTgtSave('${esc(r.extracurricular_id)}',this)">Simpan</button>`:''}</td></tr>`).join(''):'<tr><td colspan="6"><div class="kv2-empty">Belum ada ekskul aktif.</div></td></tr>'}</tbody></table></div></div>`;
  }
  window.kgwTgtSum=id=>{const a=Number(document.getElementById('kgw-t-p-'+id)?.value||0),b=Number(document.getElementById('kgw-t-s-'+id)?.value||0),t=document.getElementById('kgw-t-t-'+id);if(t)t.innerHTML='<b>'+(a+b)+'</b>'};
  window.kgwTgtSave=async(id,btn)=>{const pts=Number(document.getElementById('kgw-t-p-'+id)?.value),sem=Number(document.getElementById('kgw-t-s-'+id)?.value);if(!Number.isInteger(pts)||!Number.isInteger(sem)||pts<1||sem<1||pts>60||sem>60){toast('Target pertemuan harus angka 1–60.',true);return}btn.disabled=true;try{const d=await call('activity-extracurricular-settings','save',{...Period.params(),extracurricular_id:id,pts_target_sessions:pts,semester_target_sessions:sem});G.targets=d.rows||G.targets;R.cache.clear();toast(d.message||'Target tersimpan.');paintTargets(document.getElementById('kgw-set-body'))}catch(e){toast(e.message,true);btn.disabled=false}};
  function paintPics(body){
    const d=G.pics||{},people=new Map((d.people||[]).map(p=>[p.user_account_id,p])),edit=!!d.can_edit;
    body.innerHTML=`<div class="kgw-card"><h3>PIC per Jenis Kegiatan</h3><div class="kgw-sub">Guru PIC dapat membuka menu laporan untuk jenis kegiatannya dan mengisi realisasi, foto, serta peserta. Ganti PIC kapan saja tanpa perlu mengubah kode.</div>${(d.categories||[]).map(c=>{const ids=(d.assignments||{})[c]||[];return`<div class="kgw-row"><div><b style="font-size:11px">${esc(CAT[c]||c)}</b><div class="kgw-chips" style="margin-top:5px">${ids.length?ids.map(id=>`<span class="kgw-pchip">${esc(people.get(id)?.name||'Akun tidak aktif')}</span>`).join(''):'<span class="kgw-mini">Belum ada PIC — hanya Kabid Kegiatan yang mengisi</span>'}</div></div>${edit?`<button class="kv2-btn secondary" onclick="kgwPicEdit('${c}')">Atur PIC</button>`:''}</div>`}).join('')}<div class="kgw-mini" style="margin-top:8px">Catatan: Kabid Tahfizh tetap dapat mengisi Tasmi' Syahriyyah.</div></div>`;
  }
  window.kgwPicEdit=c=>{
    const d=G.pics||{},sel=new Set((d.assignments||{})[c]||[]);
    const m=modal('PIC '+(CAT[c]||c),`<input class="kv2-input" id="kgw-pic-q" placeholder="Cari nama guru..." style="width:100%;margin-bottom:8px"><div class="kgw-picklist" id="kgw-pic-list">${(d.people||[]).map(p=>`<label class="kgw-pick" data-search="${esc(low(p.name+' '+p.username))}"><input type="checkbox" value="${esc(p.user_account_id)}" ${sel.has(p.user_account_id)?'checked':''}> <span><b>${esc(p.name)}</b> <span class="kgw-mini">@${esc(p.username)}</span></span></label>`).join('')}</div><div class="kv2-actions" style="justify-content:flex-end;margin-top:10px"><button class="kv2-btn" id="kgw-pic-save">Simpan PIC</button></div>`);
    m.el.querySelector('#kgw-pic-q').oninput=ev=>{const q=low(ev.target.value);m.el.querySelectorAll('.kgw-pick').forEach(x=>x.style.display=!q||x.dataset.search.includes(q)?'':'none')};
    m.el.querySelector('#kgw-pic-save').onclick=async ev=>{const ids=[...m.el.querySelectorAll('#kgw-pic-list input:checked')].map(x=>x.value);if(ids.length>20){toast('Maksimal 20 PIC per jenis kegiatan.',true);return}ev.currentTarget.disabled=true;try{const r=await call('activity-report','pic_save',{category:c,user_account_ids:ids});G.pics={...G.pics,...r};toast('PIC '+(CAT[c]||c)+' tersimpan.');m.close();paintPics(document.getElementById('kgw-set-body'))}catch(e){toast(e.message,true);ev.currentTarget.disabled=false}};
  };
  window.kgwSetTab=t=>{G.tab=t==='pic'?'pic':'target';rerender()};

  /* ======================= TAMBAHAN DASHBOARD ======================= */
  // Dipanggil kegiatan-report.js setelah dashboard Kabid digambar.
  window.cqKegiatanDashboardExtras=async function(root){
    if(!allowed()||!root)return;css();
    const box=document.createElement('div');box.className='kgw-grid2';box.style.marginBottom='12px';
    box.innerHTML=`<div class="kgw-card" style="margin:0"><h3>Ekskul Hari Ini</h3><div class="kgw-sub">${esc(fmtDate(today()))}</div><div id="kgw-dash-abs"><span class="spinner"></span></div></div><div class="kgw-card" style="margin:0"><h3>Kelengkapan Nilai Rapor Ekskul</h3><div class="kgw-sub">${esc(Period.label())}</div><div id="kgw-dash-rap"><span class="spinner"></span></div></div>`;
    const kpis=root.querySelector('.kv2-kpis');if(kpis)kpis.insertAdjacentElement('afterend',box);else root.appendChild(box);
    const p=Period.params(),cur=Period.current(),inPeriod=!cur||((!cur.start_date||today()>=cur.start_date)&&(!cur.end_date||today()<=cur.end_date));
    const absEl=box.querySelector('#kgw-dash-abs');
    if(!inPeriod)absEl.innerHTML='<div class="kgw-mini">Hari ini di luar periode yang dipilih.</div>';
    else call('activity-extracurricular','attendance_live',{...p,date:today()}).then(d=>{const sch=(d.rows||[]).filter(r=>r.scheduled||['sudah','sebagian'].includes(r.status)),n=k=>sch.filter(r=>r.status===k).length;absEl.innerHTML=sch.length?`<div class="kgw-kpis" style="grid-template-columns:repeat(3,1fr);margin:0 0 8px"><div class="kgw-kpi good"><strong>${n('sudah')}</strong><span>Sudah</span></div><div class="kgw-kpi warn"><strong>${n('sebagian')}</strong><span>Sebagian</span></div><div class="kgw-kpi bad"><strong>${n('belum')}</strong><span>Belum</span></div></div><button class="kv2-btn secondary" onclick="setActiveModule('kegiatan-absensi')">Buka Absensi Ekskul</button>`:'<div class="kgw-mini">Tidak ada jadwal ekskul hari ini.</div>'}).catch(e=>{absEl.innerHTML=`<div class="kgw-mini">${esc(e.message)}</div>`});
    const rapEl=box.querySelector('#kgw-dash-rap');
    try{const out=[];for(const m of['PTS','SEMESTER']){const d=await gradesFor(m,false),rows=d.rows||[],done=rows.filter(r=>r.input_state==='complete').length;out.push([m==='PTS'?'PTS':'ASAS',done,rows.length])}
      rapEl.innerHTML=out.map(([l,done,total])=>{const pct=total?Math.round(done*100/total):0;return`<div style="margin-bottom:8px"><div style="display:flex;justify-content:space-between;font-size:10.5px"><b>${l}</b><span>${done}/${total} lengkap · ${pct}%</span></div><div class="kgw-bar"><i style="width:${pct}%"></i></div></div>`}).join('')+`<button class="kv2-btn secondary" onclick="setActiveModule('kegiatan-rapor')">Buka Rapor Ekskul</button>`;
    }catch(e){rapEl.innerHTML=`<div class="kgw-mini">${esc(e.message)}</div>`}
  };

  /* ======================= NAVIGASI KABID KEGIATAN ======================= */
  const NAV=[
    {id:'dashboard',label:'Dashboard',icon:'home'},
    {id:'kegiatan-rinci',label:'Laporan Kegiatan',icon:'calendar'},
    {id:'kegiatan-ekskul',label:'Data Ekskul',icon:'users'},
    {id:'kegiatan-absensi',label:'Absensi Ekskul',icon:'check'},
    {id:'kegiatan-rapor',label:'Rapor Ekskul',icon:'award'},
    {id:'kegiatan-pengaturan',label:'Pengaturan',icon:'settings'}
  ];
  const ROUTES={
    'dashboard':c=>window.renderKegiatanDashboard?.(c),
    'kegiatan-rinci':c=>window.renderKegiatanRinci?.(c),
    'kegiatan-ekskul':c=>window.renderKegiatanEkskul?.(c),
    'kegiatan-absensi':renderAbsensi,
    'kegiatan-rapor':renderRapor,
    'kegiatan-pengaturan':renderPengaturan
  };
  // Nama rute lama tetap diterima agar tautan/kebiasaan lama tidak putus.
  const ALIAS={'kegiatan-rapor-group':'kegiatan-rapor','ekskul':'kegiatan-ekskul'};
  const cur=()=>{try{return typeof activeModule!=='undefined'?activeModule:''}catch(_){return''}};
  function renderKegiatanSidebar(){
    const sb=document.getElementById('sidebar');if(!sb)return true;css();
    document.body.classList.add('cq-role-kegiatan');
    const a=cur();
    sb.innerHTML=NAV.map(n=>`<div class="nav-item${a===n.id?' active':''}" data-kgw-route="${n.id}" role="button" tabindex="0"><span class="kgw-nav">${ic(n.icon,17)}<span>${esc(n.label)}</span></span></div>`).join('');
    sb.querySelectorAll('[data-kgw-route]').forEach(el=>{const go=()=>setActiveModule(el.dataset.kgwRoute);el.onclick=go;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});
    return true;
  }
  function install(){
    if(typeof renderSidebar==='function'&&!window.__cqNonKegiatanRenderSidebar)window.__cqNonKegiatanRenderSidebar=renderSidebar;
    if(typeof setActiveModule==='function'&&!window.__cqNonKegiatanSetActiveModule)window.__cqNonKegiatanSetActiveModule=setActiveModule;
    if(renderSidebar.__cqKegiatanOwner)return;
    const baseRender=window.__cqNonKegiatanRenderSidebar,baseSet=window.__cqNonKegiatanSetActiveModule;
    renderSidebar=function(){if(allowed())return renderKegiatanSidebar();return typeof baseRender==='function'?baseRender.apply(this,arguments):undefined};
    renderSidebar.__cqKegiatanOwner=true;
    setActiveModule=function(id){
      let key=String(id||'');key=ALIAS[key]||key;
      if(allowed()&&ROUTES[key]){
        try{activeModule=key}catch(_){}
        renderKegiatanSidebar();
        const content=document.getElementById('content');if(!content)return;
        content.innerHTML='';
        try{ROUTES[key](content)}catch(e){console.error('Kegiatan route',key,e);content.innerHTML='<div class="kgw-card kv2-empty">Halaman belum dapat dibuka. Muat ulang aplikasi.</div>'}
        if(!content.innerHTML.trim())content.innerHTML='<div class="kgw-card">Modul sedang dimuat. Silakan buka kembali menu ini.</div>';
        try{window.scrollTo({top:0})}catch(_){}
        return;
      }
      const out=typeof baseSet==='function'?baseSet.apply(this,arguments):undefined;
      if(allowed())renderKegiatanSidebar();
      return out;
    };
    setActiveModule.__cqKegiatanOwner=true;
  }
  function apply(){
    if(!allowed())return;css();install();renderKegiatanSidebar();
    const a=cur();setActiveModule(ROUTES[ALIAS[a]||a]?a:'dashboard');
  }
  window.cqKegiatanApply=apply;
  if(typeof enterApp==='function'&&!enterApp.__cqKegiatanEntry){
    const prev=enterApp;const wrapped=function(){const out=prev.apply(this,arguments);if(allowed())apply();return out};wrapped.__cqKegiatanEntry=true;enterApp=wrapped;
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',apply,{once:true});else apply();
})();
