/* CQlass — Kabid Kegiatan: batas waktu pengisian nilai ekskul PTS/SAS + progres per pelatih (live).
   Data & aksi: edge function activity-extracurricular-report-grades
   (list + assessment_period, save_deadline, grant_exception, revoke_exception). */
(function(){
  'use strict';
  if(window.__cqKegiatanEkskulDeadlineV1)return;
  window.__cqKegiatanEkskulDeadlineV1=true;

  const BASE=(typeof SUPABASE_URL!=='undefined'&&SUPABASE_URL)||'https://lmglkxzemtvxcgktiord.supabase.co';
  const KEY=(typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'&&SUPABASE_PUBLISHABLE_KEY)||'sb_publishable_3HyNVUYXakILMKo2SK-DJw_ka7-Yx93';
  const URL_GRADES=BASE+'/functions/v1/activity-extracurricular-report-grades';
  const S={period:'SAS',data:{},loading:false,editing:false,reopen:'',filter:'open',timer:null,clock:null,error:''};
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const low=v=>String(v==null?'':v).trim().toLowerCase();
  const role=()=>typeof currentUser!=='undefined'?low(currentUser?.role):'';
  const allowed=()=>['kegiatan','kabid_kegiatan','admin'].includes(role());
  const token=()=>typeof getAuthToken==='function'?getAuthToken():'';
  const IC={
    clock:'<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    edit:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    unlock:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>',
    lock:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    refresh:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg>'
  };

  async function call(payload){
    const t=token();if(!t)throw new Error('Sesi login tidak ditemukan.');
    const r=await fetch(URL_GRADES,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','apikey':KEY,'Authorization':'Bearer '+KEY,'x-session-token':t},body:JSON.stringify({...payload,_ts:Date.now()})});
    let d={};try{d=await r.json()}catch(_){throw new Error('Respons server tidak valid.')}
    if(!r.ok||d.success===false)throw new Error(d.error||('HTTP '+r.status));return d;
  }

  // Waktu ditampilkan & diinput dalam WIB.
  const fmt=v=>v?new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(v))+' WIB':'—';
  const fmtShort=v=>v?new Intl.DateTimeFormat('id-ID',{timeZone:'Asia/Jakarta',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}).format(new Date(v)):'—';
  function toInput(v){if(!v)return '';const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(v)).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`}
  const fromInput=v=>v?v+':00+07:00':'';
  function left(v){const ms=Date.parse(v)-Date.now();if(!(ms>0))return '';const m=Math.floor(ms/60000),d=Math.floor(m/1440),h=Math.floor(m%1440/60),mm=m%60;return d?`${d} hari ${h} jam`:h?`${h} jam ${mm} menit`:`${mm} menit`}

  function css(){
    if(document.getElementById('kged-style'))return;
    const s=document.createElement('style');s.id='kged-style';s.textContent=`
      #kegiatan-ekskul-deadline{background:#fff;border:1px solid var(--border,#dce7e7);border-radius:16px;padding:15px;margin:0 0 13px;box-shadow:0 5px 18px rgba(8,82,79,.045)}
      .kged-head{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;flex-wrap:wrap}.kged-title{font-size:15px;font-weight:900;color:var(--text,#173f3e)}.kged-sub{font-size:9px;color:var(--muted,#718181);margin-top:4px}
      .kged-tabs{display:inline-flex;border:1px solid var(--border,#dce7e7);border-radius:10px;overflow:hidden}.kged-tabs button{border:0;background:#fff;padding:7px 16px;font-size:10px;font-weight:850;cursor:pointer;color:var(--muted,#5f7171)}.kged-tabs button.on{background:var(--primary,#0a6e6e);color:#fff}
      .kged-btn{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--border,#dce7e7);background:#fff;border-radius:9px;padding:6px 10px;font-size:9px;font-weight:850;cursor:pointer;color:var(--text,#173f3e)}.kged-btn:hover{background:#f5faf9}.kged-btn.primary{background:var(--primary,#0a6e6e);color:#fff;border-color:var(--primary,#0a6e6e)}.kged-btn.warn{background:#fff7ea;border-color:#efd3a0;color:#8a5a00}.kged-btn:disabled{opacity:.55;cursor:default}
      .kged-grid{display:grid;grid-template-columns:minmax(260px,1.1fr) 2fr;gap:10px;margin-top:12px}
      .kged-card{border:1px solid var(--border,#dce7e7);border-radius:12px;padding:12px;background:#fbfdfd}.kged-card.open{background:#f1faf6;border-color:#bfdfd0}.kged-card.closed{background:#fff4f1;border-color:#efc6bc}.kged-card.wait{background:#f4f8fb;border-color:#d8e5ec}
      .kged-state{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:900;color:#17635e}.kged-card.closed .kged-state{color:#a34c3d}.kged-card.wait .kged-state{color:#3d6680}
      .kged-count{font-size:20px;font-weight:900;color:#173f3e;margin:6px 0 2px}.kged-line{font-size:9px;color:var(--muted,#5f7171);margin-top:3px}
      .kged-form{display:grid;gap:7px;margin-top:9px}.kged-form label{font-size:8.5px;font-weight:850;color:var(--muted,#5f7171)}.kged-form input{width:100%;box-sizing:border-box;border:1px solid var(--border,#dce7e7);border-radius:8px;padding:6px 8px;font-size:10px}
      .kged-bars{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:7px}.kged-kpi{border:1px solid var(--border,#dce7e7);border-radius:11px;padding:9px 10px;background:#fbfdfd}.kged-kpi strong{display:block;font-size:18px;color:#075b59}.kged-kpi span{font-size:7.8px;font-weight:850;color:var(--muted,#718181)}.kged-kpi.late{background:#fff4f1;border-color:#efc6bc}.kged-kpi.late strong{color:#a34c3d}.kged-kpi.good{background:#f1faf6;border-color:#bfdfd0}
      .kged-meter{height:8px;border-radius:9px;background:#e8efef;overflow:hidden;margin:10px 0 4px}.kged-meter i{display:block;height:100%;background:#28a477;border-radius:9px}
      .kged-wrap{margin-top:10px;border:1px solid var(--border,#dce7e7);border-radius:12px;overflow:auto;max-height:46vh}.kged-table{width:100%;border-collapse:collapse;min-width:760px}.kged-table th,.kged-table td{padding:9px 10px;border-bottom:1px solid #edf1f2;text-align:left;vertical-align:middle;font-size:9.5px}.kged-table th{position:sticky;top:0;background:#f6f9f9;z-index:1;font-size:8px;color:var(--muted,#718181);text-transform:uppercase;letter-spacing:.03em}
      .kged-name{font-weight:850;color:#173f3e}.kged-mini{font-size:8.5px;color:var(--muted,#718181);margin-top:2px}
      .kged-badge{display:inline-block;padding:3px 8px;border-radius:20px;font-size:8.5px;font-weight:900;white-space:nowrap}.kged-badge.done{background:#e3f5ec;color:#17704b}.kged-badge.partial{background:#fff3dc;color:#8a5a00}.kged-badge.none{background:#eef2f4;color:#55666f}.kged-badge.late{background:#fde5df;color:#a34c3d}.kged-badge.exc{background:#e6f0fb;color:#2c5d8f}
      .kged-reopen{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.kged-reopen input{border:1px solid var(--border,#dce7e7);border-radius:7px;padding:4px 6px;font-size:9.5px}
      .kged-tools{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-top:12px;flex-wrap:wrap}.kged-tools select{border:1px solid var(--border,#dce7e7);border-radius:8px;padding:5px 8px;font-size:9.5px}
      .kged-err{color:#a34c3d;font-size:9.5px;margin-top:8px}
      @media(max-width:900px){.kged-grid{grid-template-columns:1fr}.kged-bars{grid-template-columns:repeat(2,1fr)}}
    `;document.head.appendChild(s);
  }

  function ensureBox(){
    if(!allowed())return null;
    try{if(typeof activeModule!=='undefined'&&activeModule!=='kegiatan-rapor')return null}catch(_){return null}
    const root=document.getElementById('kv2-root');if(!root)return null;
    let box=document.getElementById('kegiatan-ekskul-deadline');
    if(!box){box=document.createElement('section');box.id='kegiatan-ekskul-deadline';box.innerHTML='<div class="kged-title">Batas Waktu Nilai Ekskul</div><div class="kged-sub">Memuat...</div>';const live=document.getElementById('kegiatan-live-report'),anchor=root.querySelector('.kv2-kpis');if(live)live.insertAdjacentElement('beforebegin',box);else if(anchor)anchor.insertAdjacentElement('afterend',box);else root.prepend(box)}
    return box;
  }

  function deadlineCard(d,canEdit){
    const dl=d.deadline,now=Date.now();let cls='',state='',big='',line='';
    if(!dl||(!dl.opens_at&&!dl.closes_at)){cls='';state=IC.clock+' Belum ada batas waktu';big='Bebas';line='Pelatih bisa mengisi kapan saja. Atur batas agar pengisian tertib.'}
    else if(dl.opens_at&&now<Date.parse(dl.opens_at)){cls='wait';state=IC.lock+' Belum dibuka';big=left(dl.opens_at);line='Dibuka '+fmt(dl.opens_at)}
    else if(!dl.closes_at||now<Date.parse(dl.closes_at)){cls='open';state=IC.unlock+' Sedang dibuka';big=dl.closes_at?left(dl.closes_at):'Tanpa batas akhir';line=dl.closes_at?'Ditutup '+fmt(dl.closes_at):''}
    else{cls='closed';state=IC.lock+' Sudah ditutup';big='Lewat batas';line='Ditutup '+fmt(dl.closes_at)}
    const sub=dl&&dl.closes_at&&cls==='open'?'<div class="kged-line">sisa waktu</div>':'';
    const opens=dl&&dl.opens_at?'<div class="kged-line">Mulai: '+esc(fmt(dl.opens_at))+'</div>':'';
    const form=S.editing&&canEdit?`<div class="kged-form"><div><label>Dibuka (WIB, boleh kosong)</label><input type="datetime-local" id="kged-open" value="${esc(toInput(dl&&dl.opens_at))}"></div><div><label>Ditutup (WIB)</label><input type="datetime-local" id="kged-close" value="${esc(toInput(dl&&dl.closes_at))}"></div><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="kged-btn primary" onclick="kgedSaveDeadline()">Simpan</button><button class="kged-btn" onclick="kgedEdit(false)">Batal</button>${dl&&(dl.opens_at||dl.closes_at)?'<button class="kged-btn" onclick="kgedClearDeadline()">Hapus batas</button>':''}</div></div>`:(canEdit?`<div style="margin-top:9px"><button class="kged-btn" onclick="kgedEdit(true)">${IC.edit} Atur batas waktu ${esc(S.period)}</button></div>`:'');
    return `<div class="kged-card ${cls}"><div class="kged-state">${state}</div><div class="kged-count" data-kged-count>${esc(big)}</div>${sub}<div class="kged-line">${esc(line)}</div>${cls==='open'?opens:''}${form}</div>`;
  }

  function statusBadge(r){
    if(r.status==='done')return '<span class="kged-badge done">Selesai</span>';
    if(r.access&&r.access.reason==='exception')return `<span class="kged-badge exc">Dibuka lagi s.d. ${esc(fmtShort(r.access.exception_until))}</span>`;
    if(r.status==='late')return `<span class="kged-badge late">Terlambat · kurang ${r.missing} siswa</span>`;
    if(r.status==='none')return `<span class="kged-badge none">Belum mulai · ${r.total} siswa</span>`;
    return `<span class="kged-badge partial">Kurang ${r.missing} siswa</span>`;
  }
  function defaultUntil(){const t=new Date(Date.now()+2*864e5);return toInput(t.toISOString()).slice(0,10)+'T23:59'}
  function actionCell(r,canEdit){
    if(!canEdit)return '';
    const isClosed=r.access&&r.access.reason==='deadline_passed',isExc=r.access&&r.access.reason==='exception',id=r.source==='external'?'external':r.assignment_id;
    if(!id)return '<span class="kged-mini">Pelatih belum ditentukan</span>';
    if(isExc)return `<button class="kged-btn" onclick="kgedRevoke('${esc(r.access.exception_id)}')">${IC.lock} Tutup lagi</button>`;
    if(!isClosed||r.status==='done')return '';
    if(S.reopen===id)return `<div class="kged-reopen"><input type="datetime-local" id="kged-until" value="${esc(defaultUntil())}"><button class="kged-btn primary" onclick="kgedGrant('${esc(id)}')">Buka</button><button class="kged-btn" onclick="kgedReopen('')">Batal</button></div>`;
    return `<button class="kged-btn warn" onclick="kgedReopen('${esc(id)}')">${IC.unlock} Buka lagi</button>`;
  }

  function render(){
    const box=ensureBox();if(!box)return;const d=S.data[S.period];
    const tabs=`<div class="kged-tabs" role="tablist">${['PTS','SAS'].map(p=>`<button class="${S.period===p?'on':''}" onclick="kgedTab('${p}')">${p}</button>`).join('')}</div>`;
    const head=`<div class="kged-head"><div><div class="kged-title">Batas Waktu &amp; Progres Nilai Ekskul</div><div class="kged-sub">Pelatih internal dan portal eksternal hanya bisa menyimpan nilai selama periode dibuka. Data diperbarui otomatis.</div></div><div style="display:flex;gap:6px;align-items:center">${tabs}<button class="kged-btn" onclick="kgedRefresh()" title="Muat ulang">${IC.refresh}</button></div></div>`;
    if(!d){box.innerHTML=head+`<div class="kged-sub" style="margin-top:10px">${S.error?'<span class="kged-err">'+esc(S.error)+'</span>':'Memuat data '+esc(S.period)+'...'}</div>`;return}
    const prog=d.progress||[],sum=d.summary||{},pct=sum.records?Math.round((sum.complete||0)*100/sum.records):0;
    const late=prog.filter(r=>r.status==='late').length,doneCoach=prog.filter(r=>r.status==='done').length;
    const rows=prog.filter(r=>S.filter==='all'||(S.filter==='open'?r.status!=='done':r.status===S.filter));
    const table=rows.length?rows.map(r=>`<tr><td><div class="kged-name">${esc(r.coach_name)}</div><div class="kged-mini">${esc(r.activity_name)}${r.group_label?' · '+esc(r.group_label):''}</div></td><td><b>${r.complete}</b>/${r.total}<div class="kged-mini">${r.not_started?r.not_started+' belum diisi':''}${r.attendance_pending?(r.not_started?' · ':'')+r.attendance_pending+' tunggu absensi':''}</div></td><td>${statusBadge(r)}</td><td class="kged-mini">${r.last_input_at?esc(fmtShort(r.last_input_at)):'—'}</td><td>${actionCell(r,d.can_edit)}</td></tr>`).join(''):'<tr><td colspan="5" style="padding:20px;text-align:center;color:#718181">Tidak ada pelatih pada filter ini.</td></tr>';
    box.innerHTML=head+`<div class="kged-grid">${deadlineCard(d,d.can_edit)}<div><div class="kged-bars"><div class="kged-kpi good"><strong>${pct}%</strong><span>Nilai ${esc(S.period)} lengkap</span></div><div class="kged-kpi"><strong>${sum.complete||0}/${sum.records||0}</strong><span>Siswa lengkap</span></div><div class="kged-kpi good"><strong>${doneCoach}/${prog.length}</strong><span>Pelatih selesai</span></div><div class="kged-kpi ${late?'late':''}"><strong>${late}</strong><span>Pelatih terlambat</span></div></div><div class="kged-meter"><i style="width:${pct}%"></i></div><div class="kged-mini">Diperbarui ${esc(fmtShort(d.generated_at))} · Tahun Ajaran ${esc(d.academic_year||'')} Semester ${esc(d.semester_no||'')}</div></div></div>`+
      `<div class="kged-tools"><div class="kged-name">Progres per pelatih — ${esc(S.period)}</div><select onchange="kgedFilter(this.value)">${[['open','Belum selesai'],['late','Terlambat'],['none','Belum mulai'],['partial','Sebagian'],['done','Selesai'],['all','Semua']].map(([v,l])=>`<option value="${v}" ${S.filter===v?'selected':''}>${l}</option>`).join('')}</select></div>`+
      `<div class="kged-wrap"><table class="kged-table"><thead><tr><th>Pelatih / Kelompok</th><th>Siswa lengkap</th><th>Status</th><th>Input terakhir</th><th></th></tr></thead><tbody>${table}</tbody></table></div>`+(S.error?`<div class="kged-err">${esc(S.error)}</div>`:'');
  }

  async function load(period){
    const p=period||S.period;if(S.loading)return;S.loading=true;
    try{const d=await call({action:'list',assessment_period:p});S.data[p]=d;S.error=''}
    catch(e){S.error=e.message||'Gagal memuat data.'}
    finally{S.loading=false;if(!S.editing&&!S.reopen)render()}
  }
  async function mutate(payload){
    try{await call({...payload,assessment_period:S.period});S.editing=false;S.reopen='';S.error='';await load(S.period)}
    catch(e){S.error=e.message||'Gagal menyimpan.';render()}
  }

  window.kgedTab=p=>{S.period=p;S.editing=false;S.reopen='';render();load(p)};
  window.kgedRefresh=()=>load(S.period);
  window.kgedFilter=v=>{S.filter=v;render()};
  window.kgedEdit=on=>{S.editing=!!on;render()};
  window.kgedReopen=id=>{S.reopen=id||'';render()};
  window.kgedSaveDeadline=()=>{const o=document.getElementById('kged-open')?.value||'',c=document.getElementById('kged-close')?.value||'';if(!c&&!o){S.error='Isi minimal tanggal tutup.';render();return}if(o&&c&&o>=c){S.error='Tanggal tutup harus setelah tanggal buka.';render();return}mutate({action:'save_deadline',opens_at:fromInput(o),closes_at:fromInput(c)})};
  window.kgedClearDeadline=()=>{if(confirm('Hapus batas waktu '+S.period+'? Pelatih bisa mengisi kapan saja.'))mutate({action:'save_deadline',opens_at:'',closes_at:''})};
  window.kgedGrant=id=>{const u=document.getElementById('kged-until')?.value||'';if(!u){S.error='Isi tanggal batas perpanjangan.';render();return}mutate({action:'grant_exception',assignment_id:id==='external'?'':id,until_at:fromInput(u)})};
  window.kgedRevoke=id=>{if(confirm('Tutup lagi akses pelatih ini sekarang?'))mutate({action:'revoke_exception',id})};

  function tick(){if(!allowed())return;css();const box=ensureBox();if(!box)return;if(!box.querySelector('.kged-head'))render();if(!S.data[S.period]&&!S.loading&&!S.error)load(S.period)}
  function countdown(){const el=document.querySelector('#kegiatan-ekskul-deadline [data-kged-count]'),d=S.data[S.period]?.deadline;if(!el||!d||S.editing)return;const now=Date.now();if(d.opens_at&&now<Date.parse(d.opens_at))el.textContent=left(d.opens_at)||'Segera';else if(d.closes_at&&now<Date.parse(d.closes_at))el.textContent=left(d.closes_at);else if(d.closes_at&&el.textContent!=='Lewat batas')load(S.period)}
  function boot(){css();new MutationObserver(tick).observe(document.body,{childList:true,subtree:true});tick();S.timer=setInterval(()=>{if(allowed()&&document.getElementById('kegiatan-ekskul-deadline')&&!document.hidden&&!S.editing&&!S.reopen)load(S.period)},30000);S.clock=setInterval(countdown,20000)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
