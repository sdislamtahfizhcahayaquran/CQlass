/* CQlass — Kabid Kegiatan: invoice pembayaran pelatih ekskul otomatis (+ proposal ke Yayasan).
   Data: edge function activity-extracurricular-report-grades (invoice_setup, save_payment_profiles,
   invoice_preview, invoice_issue, invoice_get, invoice_void). */
(function(){
  'use strict';
  if(window.__cqKegiatanEkskulInvoiceV1)return;
  window.__cqKegiatanEkskulInvoiceV1=true;

  const BASE=(typeof SUPABASE_URL!=='undefined'&&SUPABASE_URL)||'https://lmglkxzemtvxcgktiord.supabase.co';
  const KEY=(typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'&&SUPABASE_PUBLISHABLE_KEY)||'sb_publishable_3HyNVUYXakILMKo2SK-DJw_ka7-Yx93';
  const API=BASE+'/functions/v1/activity-extracurricular-report-grades';
  const S={tab:'buat',setup:null,preview:null,selected:new Set(),from:'',to:'',busy:false,msg:'',msgType:'',dirty:false,sameCoach:true};
  const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  const low=v=>String(v==null?'':v).trim().toLowerCase();
  const role=()=>typeof currentUser!=='undefined'?low(currentUser?.role):'';
  const allowed=()=>['kegiatan','kabid_kegiatan','admin'].includes(role());
  const token=()=>typeof getAuthToken==='function'?getAuthToken():'';
  const userName=()=>{try{return String(currentUser?.name||currentUser?.full_name||currentUser?.teacher_name||'').trim()}catch(_){return ''}};
  const rp=n=>'Rp'+Math.round(Number(n)||0).toLocaleString('id-ID');
  const tgl=v=>v?new Intl.DateTimeFormat('id-ID',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).format(new Date(v+'T00:00:00Z')):'';
  const tglPendek=v=>v?new Intl.DateTimeFormat('id-ID',{timeZone:'UTC',day:'numeric',month:'short'}).format(new Date(v+'T00:00:00Z')):'';
  const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta'}).format(new Date());
  const addDay=(d,n)=>{const t=new Date(d+'T00:00:00Z');t.setUTCDate(t.getUTCDate()+n);return t.toISOString().slice(0,10)};
  const IC={
    doc:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/><path d="M8 13h8M8 17h5"/></svg>',
    print:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/></svg>',
    close:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    warn:'<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>'
  };

  async function call(payload){
    const t=token();if(!t)throw new Error('Sesi login tidak ditemukan.');
    const r=await fetch(API,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json','apikey':KEY,'Authorization':'Bearer '+KEY,'x-session-token':t},body:JSON.stringify(payload)});
    let d={};try{d=await r.json()}catch(_){throw new Error('Respons server tidak valid.')}
    if(!r.ok||d.success===false){const e=new Error(d.message||d.error||('HTTP '+r.status));e.code=d.error;throw e}return d;
  }

  function css(){
    if(document.getElementById('kginv-style'))return;
    const s=document.createElement('style');s.id='kginv-style';s.textContent=`
      #kegiatan-ekskul-invoice{background:#fff;border:1px solid var(--border,#dce7e7);border-radius:16px;padding:13px 15px;margin:0 0 13px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;box-shadow:0 5px 18px rgba(8,82,79,.045)}
      .kgi-title{font-size:14px;font-weight:900;color:var(--text,#173f3e);display:flex;gap:7px;align-items:center}.kgi-sub{font-size:9px;color:var(--muted,#718181);margin-top:3px}
      .kgi-btn{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--border,#dce7e7);background:#fff;border-radius:9px;padding:7px 11px;font-size:10px;font-weight:850;cursor:pointer;color:var(--text,#173f3e)}.kgi-btn:hover{background:#f5faf9}.kgi-btn.primary{background:var(--primary,#0a6e6e);color:#fff;border-color:var(--primary,#0a6e6e)}.kgi-btn.danger{color:#a34c3d}.kgi-btn:disabled{opacity:.55;cursor:default}
      #kgi-modal{position:fixed;inset:0;background:rgba(12,35,39,.42);display:none;align-items:center;justify-content:center;padding:18px;z-index:100001}#kgi-modal.show{display:flex}
      .kgi-box{width:min(1100px,97vw);height:min(90vh,900px);background:#fff;border-radius:18px;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 28px 80px rgba(0,0,0,.2)}
      .kgi-head{padding:14px 17px;border-bottom:1px solid #e8eeee;display:flex;justify-content:space-between;align-items:center;gap:10px}.kgi-head h3{margin:0;font-size:16px;color:#173f3e}
      .kgi-tabs{display:flex;gap:4px;padding:10px 17px 0;border-bottom:1px solid #e8eeee}.kgi-tabs button{border:0;background:none;padding:8px 12px;font-size:11px;font-weight:850;color:#5f7171;cursor:pointer;border-bottom:2px solid transparent}.kgi-tabs button.on{color:var(--primary,#0a6e6e);border-bottom-color:var(--primary,#0a6e6e)}
      .kgi-body{flex:1;overflow:auto;padding:14px 17px}
      .kgi-row{display:flex;gap:10px;align-items:flex-end;flex-wrap:wrap;margin-bottom:10px}.kgi-row label{display:block;font-size:9px;font-weight:850;color:#5f7171;margin-bottom:3px}.kgi-row input,.kgi-row select{border:1px solid var(--border,#dce7e7);border-radius:8px;padding:6px 8px;font-size:11px}
      .kgi-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 12px}.kgi-chip{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--border,#dce7e7);border-radius:20px;padding:5px 10px;font-size:10.5px;cursor:pointer;background:#fff}.kgi-chip.on{background:#e8f5f3;border-color:#9fd1c9;color:#0a5a55;font-weight:800}.kgi-chip input{margin:0}
      .kgi-table{width:100%;border-collapse:collapse}.kgi-table th,.kgi-table td{padding:7px 8px;border-bottom:1px solid #edf1f2;text-align:left;font-size:10.5px;vertical-align:middle}.kgi-table th{background:#f6f9f9;font-size:8.5px;color:#718181;text-transform:uppercase;letter-spacing:.03em;position:sticky;top:0}
      .kgi-table input,.kgi-table select{width:100%;box-sizing:border-box;border:1px solid var(--border,#dce7e7);border-radius:7px;padding:5px 6px;font-size:10.5px}.kgi-num{text-align:right}
      .kgi-ex{font-weight:900;color:#173f3e;background:#fbfdfd}.kgi-mini{font-size:9px;color:#718181}
      .kgi-warn{display:inline-flex;gap:4px;align-items:center;color:#8a5a00;background:#fff7e6;border-radius:6px;padding:2px 6px;font-size:9px;margin:2px 3px 0 0}
      .kgi-msg{margin:8px 0;padding:8px 10px;border-radius:9px;font-size:10.5px}.kgi-msg.ok{background:#ecfdf3;color:#067647}.kgi-msg.err{background:#fef3f2;color:#b42318}.kgi-msg.info{background:#f0f7ff;color:#175cd3}
      .kgi-foot{padding:11px 17px;border-top:1px solid #e8eeee;display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap}
      .kgi-void td{color:#9aa6a6;text-decoration:line-through}
    `;document.head.appendChild(s);
  }

  function ensureCard(){
    if(!allowed())return null;
    try{if(typeof activeModule!=='undefined'&&activeModule!=='kegiatan-rapor')return null}catch(_){return null}
    const root=document.getElementById('kv2-root');if(!root)return null;
    let box=document.getElementById('kegiatan-ekskul-invoice');
    if(!box){box=document.createElement('section');box.id='kegiatan-ekskul-invoice';box.innerHTML=`<div><div class="kgi-title">${IC.doc} Invoice Pembayaran Pelatih Ekskul</div><div class="kgi-sub">Dibuat otomatis dari pertemuan, absensi, dan materi yang diisi pelatih. Termasuk proposal pengajuan ke Yayasan.</div></div><button class="kgi-btn primary" onclick="kgiOpen()">${IC.doc} Buat / Lihat Invoice</button>`;const after=document.getElementById('kegiatan-ekskul-deadline')||document.getElementById('kegiatan-live-report');if(after)after.insertAdjacentElement('afterend',box);else root.prepend(box)}
    return box;
  }
  function ensureModal(){
    let m=document.getElementById('kgi-modal');if(m)return m;
    m=document.createElement('div');m.id='kgi-modal';m.innerHTML='<div class="kgi-box" role="dialog" aria-modal="true"><div class="kgi-head"><h3>Invoice Pembayaran Pelatih Ekskul</h3><button class="kgi-btn" onclick="kgiClose()" aria-label="Tutup">'+IC.close+'</button></div><div class="kgi-tabs" id="kgi-tabs"></div><div class="kgi-body" id="kgi-body"></div><div class="kgi-foot" id="kgi-foot"></div></div>';
    m.addEventListener('click',e=>{if(e.target===m)window.kgiClose()});document.body.appendChild(m);return m;
  }

  const msgHtml=()=>S.msg?`<div class="kgi-msg ${S.msgType||'info'}">${esc(S.msg)}</div>`:'';
  function setMsg(m,t){S.msg=m||'';S.msgType=t||'info'}

  function render(){
    const tabs=[['buat','Buat Invoice'],['tarif','Tarif & Rekening'],['riwayat','Riwayat']];
    document.getElementById('kgi-tabs').innerHTML=tabs.map(([k,l])=>`<button class="${S.tab===k?'on':''}" onclick="kgiTab('${k}')">${l}</button>`).join('');
    const body=document.getElementById('kgi-body'),foot=document.getElementById('kgi-foot');
    if(!S.setup){body.innerHTML=msgHtml()||'<div class="kgi-mini">Memuat data...</div>';foot.innerHTML='';return}
    if(S.tab==='tarif')return renderTarif(body,foot);
    if(S.tab==='riwayat')return renderRiwayat(body,foot);
    return renderBuat(body,foot);
  }

  function renderBuat(body,foot){
    const ex=S.setup.extracurriculars;
    const chips=ex.map(e=>`<label class="kgi-chip ${S.selected.has(e.id)?'on':''}"><input type="checkbox" ${S.selected.has(e.id)?'checked':''} onchange="kgiPick('${e.id}',this.checked)">${esc(e.name)}${e.last_invoiced_to?` <span class="kgi-mini">· terakhir s.d. ${esc(tglPendek(e.last_invoiced_to))}</span>`:''}</label>`).join('');
    let prev='';
    if(S.preview){
      const list=S.preview.filter(x=>x.groups.length),empty=S.preview.filter(x=>!x.groups.length),total=list.reduce((n,x)=>n+x.total,0);
      prev=`<table class="kgi-table" style="margin-top:6px"><thead><tr><th>Ekskul</th><th>Pelatih</th><th class="kgi-num">Peserta</th><th class="kgi-num">Pertemuan</th><th class="kgi-num">Jumlah</th><th>Catatan</th></tr></thead><tbody>${list.map(x=>`<tr><td class="kgi-ex">${esc(x.extracurricular_name)}</td><td>${x.lines.map(l=>`${esc(l.payee_name)} <span class="kgi-mini">(${l.sessions}x${l.rate_type==='flat'?', borongan':''})</span>`).join('<br>')}</td><td class="kgi-num">${x.participants}</td><td class="kgi-num">${x.sessions}</td><td class="kgi-num"><b>${rp(x.total)}</b></td><td>${x.warnings.map(w=>`<span class="kgi-warn">${IC.warn}${esc(w)}</span>`).join('')||'<span class="kgi-mini">Lengkap</span>'}</td></tr>`).join('')}<tr><td colspan="4" class="kgi-ex">TOTAL PENGAJUAN</td><td class="kgi-num"><b>${rp(total)}</b></td><td></td></tr></tbody></table>${empty.length?`<div class="kgi-mini" style="margin-top:6px">Tidak ada pertemuan pada rentang ini: ${esc(empty.map(x=>x.extracurricular_name).join(', '))}.</div>`:''}`;
    }
    body.innerHTML=`<div class="kgi-row"><div><label>Dari tanggal</label><input type="date" id="kgi-from" value="${esc(S.from)}" onchange="kgiDates()"></div><div><label>Sampai tanggal</label><input type="date" id="kgi-to" value="${esc(S.to)}" onchange="kgiDates()"></div><div><label>Kepala Sekolah</label><input id="kgi-principal" value="${esc(S.principal??S.setup.principal_name)}" style="width:190px"></div><div><label>Kabid Kegiatan</label><input id="kgi-issuer" value="${esc(S.issuer??userName())}" style="width:190px"></div><div><label>No. invoice berikutnya</label><input id="kgi-seq" type="number" min="1" value="${esc(S.seq??S.setup.next_seq)}" style="width:80px"></div></div>
      <div class="kgi-mini">Pilih ekskul yang ditagihkan (pertemuan dihitung dari absensi pelatih pada rentang tanggal di atas):</div><div class="kgi-chips">${chips}</div>${msgHtml()}${prev}`;
    const can=S.selected.size&&S.from&&S.to&&!S.busy,hasPrev=S.preview&&S.preview.some(x=>x.groups.length);
    foot.innerHTML=`<div class="kgi-mini">${S.selected.size} ekskul dipilih · ${esc(tgl(S.from))} – ${esc(tgl(S.to))}</div><div style="display:flex;gap:6px"><button class="kgi-btn" ${can?'':'disabled'} onclick="kgiPreview()">Pratinjau</button><button class="kgi-btn primary" ${can&&hasPrev?'':'disabled'} onclick="kgiIssue(false)">${IC.print} Terbitkan & Cetak</button></div>`;
  }

  function renderTarif(body,foot){
    const rows=S.setup.extracurriculars.map(e=>`<tr><td colspan="7" class="kgi-ex">${esc(e.name)}</td></tr>`+e.assignments.map(a=>`<tr data-aid="${esc(a.id)}" data-coach="${esc(low(a.coach_name))}" data-ex="${esc(e.id)}"><td>${esc(a.label)}${a.label!==a.coach_name?`<div class="kgi-mini">${esc(a.coach_name)}</div>`:''}</td><td><input data-f="payee_name" value="${esc(a.payee_name)}" placeholder="${esc(a.coach_name)}"></td><td><select data-f="rate_type"><option value="per_session" ${a.rate_type!=='flat'?'selected':''}>Per pertemuan</option><option value="flat" ${a.rate_type==='flat'?'selected':''}>Borongan / periode</option></select></td><td><input data-f="rate_amount" type="number" min="0" step="1000" value="${a.rate_amount||''}" placeholder="0" class="kgi-num"></td><td><input data-f="bank_name" value="${esc(a.bank_name)}" placeholder="BSI / BCA ..."></td><td><input data-f="account_number" value="${esc(a.account_number)}" inputmode="numeric" placeholder="Nomor rekening"></td><td><input data-f="account_holder" value="${esc(a.account_holder)}" placeholder="Atas nama"></td></tr>`).join('')).join('');
    body.innerHTML=`${msgHtml()}<div class="kgi-row"><label style="display:flex;gap:6px;align-items:center;font-size:10.5px;color:#173f3e;margin:0"><input type="checkbox" ${S.sameCoach?'checked':''} onchange="kgiSame(this.checked)"> Samakan isian untuk semua kelompok dengan pelatih yang sama</label></div><div style="overflow:auto"><table class="kgi-table" style="min-width:980px"><thead><tr><th>Kelompok</th><th>Nama di invoice</th><th>Jenis honor</th><th class="kgi-num">Nominal (Rp)</th><th>Bank</th><th>No. rekening</th><th>Atas nama</th></tr></thead><tbody>${rows}</tbody></table></div>`;
    body.querySelectorAll('tr[data-aid] [data-f]').forEach(el=>el.addEventListener('change',()=>{S.dirty=true;if(!S.sameCoach)return;const tr=el.closest('tr');body.querySelectorAll(`tr[data-ex="${tr.dataset.ex}"][data-coach="${CSS.escape(tr.dataset.coach)}"] [data-f="${el.dataset.f}"]`).forEach(o=>{if(o!==el)o.value=el.value})}));
    foot.innerHTML=`<div class="kgi-mini">Data rekening hanya terlihat oleh Kabid Kegiatan dan Admin. Nominal per pertemuan dikali jumlah pertemuan; borongan dibayar sekali per invoice.</div><button class="kgi-btn primary" ${S.busy?'disabled':''} onclick="kgiSaveTarif()">Simpan Tarif & Rekening</button>`;
  }

  function renderRiwayat(body,foot){
    const inv=S.setup.invoices||[];
    body.innerHTML=msgHtml()+(inv.length?`<table class="kgi-table"><thead><tr><th>No. Invoice</th><th>Ekskul</th><th>Periode</th><th class="kgi-num">Jumlah</th><th>Dibuat</th><th></th></tr></thead><tbody>${inv.map(x=>`<tr class="${x.status==='void'?'kgi-void':''}"><td><b>${esc(x.invoice_no)}</b>${x.status==='void'?' <span class="kgi-mini">(dibatalkan)</span>':''}</td><td>${esc(x.extracurricular_name)}</td><td>${esc(tglPendek(x.date_from))} – ${esc(tgl(x.date_to))}</td><td class="kgi-num">${rp(x.total)}</td><td class="kgi-mini">${esc(new Date(x.created_at).toLocaleDateString('id-ID'))}</td><td style="white-space:nowrap">${x.status==='issued'?`<button class="kgi-btn" onclick="kgiReprint('${x.id}')">${IC.print} Cetak</button> <button class="kgi-btn danger" onclick="kgiVoid('${x.id}','${esc(x.invoice_no)}')">Batalkan</button>`:''}</td></tr>`).join('')}</tbody></table>`:'<div class="kgi-mini">Belum ada invoice yang diterbitkan.</div>');
    foot.innerHTML='<div class="kgi-mini">Invoice yang dibatalkan tidak dihitung lagi, nomornya tidak dipakai ulang.</div>';
  }

  // ---------- Cetak (jendela terpisah, A4) ----------
  // Foto dokumentasi yang diunggah pelatih saat mengisi absensi (link sementara dari server).
  function photosHtml(g){
    const ph=(g.sessions||[]).filter(s=>s.photo_url);
    if(!ph.length)return (g.sessions||[]).some(s=>s.photo_path)?'<p class="lg">Foto dokumentasi tidak dapat dimuat. Cetak ulang dari Riwayat.</p>':'';
    // Per baris 2 foto agar tidak terpotong antarhalaman; judul ikut baris pertama supaya tidak tertinggal sendirian.
    const fig=s=>`<figure><img src="${esc(s.photo_url)}" alt="Dokumentasi pertemuan ${s.no}"><figcaption>Pertemuan ${s.no} · ${esc(tgl(s.date))}</figcaption></figure>`;
    let out='';for(let i=0;i<ph.length;i+=2)out+=`<div class="prow">${i?'':'<h5>Dokumentasi kegiatan</h5>'}<div class="photos">${ph.slice(i,i+2).map(fig).join('')}</div></div>`;
    return out;
  }
  function invoiceHtml(x){
    const m=x.meta||{},maxS=Math.max(...x.lines.map(l=>l.sessions));
    const lines=x.lines.map((l,i)=>`<tr><td class="c">${i+1}</td><td>${esc(l.payee_name)}</td><td class="c">${l.sessions} Pertemuan</td><td class="r">${rp(l.amount)}</td><td>${esc([l.bank_name,l.account_number].filter(Boolean).join(' '))}${l.account_holder&&low(l.account_holder)!==low(l.payee_name)?`<br><small>a.n. ${esc(l.account_holder)}</small>`:''}</td></tr>`).join('');
    const groups=x.groups.map(g=>`<div class="grp"><h4>Pelatih: ${esc(g.payee_name)}${g.label&&low(g.label)!==low(g.coach_name)?` — ${esc(g.label)}`:''}</h4><table><thead><tr><th class="c" style="width:26px">No</th><th>Nama Peserta</th><th style="width:70px">Kelas</th>${g.sessions.map(s=>`<th class="c" style="width:52px">${esc(tglPendek(s.date))}</th>`).join('')}</tr></thead><tbody>${g.students.map((s,i)=>`<tr><td class="c">${i+1}</td><td>${esc(s.name)}</td><td>${esc(s.class_name)}</td>${s.att.map(a=>`<td class="c">${esc(a)}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${3+g.sessions.length}" class="c">Tidak ada peserta</td></tr>`}</tbody></table><p class="lg">H = Hadir, I = Izin, S = Sakit, A = Alfa, - = belum diabsen</p><h5>Materi ajar yang telah disampaikan</h5><table><thead><tr><th style="width:90px">Pertemuan</th><th style="width:120px">Tanggal</th><th>Materi/Topik Pembelajaran</th></tr></thead><tbody>${g.sessions.map(s=>`<tr><td>Pertemuan ${s.no}</td><td>${esc(tgl(s.date))}</td><td>${esc(s.material||'-')}</td></tr>`).join('')}</tbody></table>${photosHtml(g)}</div>`).join('');
    return `<section class="page"><h2 style="margin-bottom:10px">INVOICE PEMBAYARAN PELATIH EKSKUL</h2><table class="meta"><tr><td>No. Invoice</td><td>${esc(x.invoice_no||'(belum diterbitkan)')}</td></tr><tr><td>Nama Ekskul</td><td>${esc(x.extracurricular_name)}</td></tr><tr><td>Jumlah Pelatih</td><td>${x.lines.length} Orang</td></tr><tr><td>Periode Pembayaran</td><td>${maxS} Kali Pertemuan (${esc(tgl(x.date_from))} – ${esc(tgl(x.date_to))})</td></tr></table>
      <h4>A. Rincian Pembayaran</h4><table><thead><tr><th class="c" style="width:26px">No</th><th>Nama Pelatih</th><th class="c">Jumlah Pertemuan</th><th class="r">Nominal</th><th>No Rekening</th></tr></thead><tbody>${lines}<tr><td colspan="3"><b>TOTAL PEMBAYARAN</b></td><td class="r"><b>${rp(x.total)}</b></td><td></td></tr></tbody></table>
      <h4>B. Daftar Peserta Ekskul & C. Materi Ajar</h4>${groups}
      <div class="sign"><div><br>Kabid Kegiatan<div class="sp"></div><b>${esc(m.issuer_name||'')}</b></div><div>${esc(m.place||'Depok')}, ${esc(tgl((m.issued_at||'').slice(0,10)||today()))}<br>Mengetahui, Kepala Sekolah<div class="sp"></div><b>${esc(m.principal_name||'')}</b></div></div></section>`;
  }
  function proposalHtml(list){
    const m=list[0].meta||{},total=list.reduce((n,x)=>n+x.total,0),names=list.map(x=>x.extracurricular_name),nm=names.length>1?names.slice(0,-1).join(', ')+' dan '+names[names.length-1]:names[0];
    const sesi=Math.max(...list.map(x=>Math.max(...x.lines.map(l=>l.sessions))));
    return `<section class="page prop"><h2>Proposal Pembayaran Ekskul</h2><h3>Periode ${esc(tgl(list[0].date_from))} – ${esc(tgl(list[0].date_to))}</h3>
      <h4>A. Pendahuluan</h4><p>Dalam rangka mendukung pengembangan potensi, bakat, minat, karakter, serta keterampilan peserta didik, SD Islam Tahfizh Cahaya Qur'an menyelenggarakan berbagai kegiatan ekstrakurikuler sebagai bagian dari program pengembangan peserta didik di luar kegiatan pembelajaran intrakurikuler.</p><p>Sehubungan dengan telah dilaksanakannya kegiatan ekstrakurikuler (hingga ${sesi} pertemuan pada periode ini), sekolah mengajukan pembayaran honor pelaksanaan kegiatan ekstrakurikuler kepada Yayasan. Kegiatan yang diajukan terdiri atas ekstrakurikuler ${esc(nm)}.</p>
      <h4>B. Dasar Pengajuan</h4><ol><li>Program kerja SD Islam Tahfizh Cahaya Qur'an Tahun Pelajaran ${esc(m.academic_year||'')}.</li><li>Program pengembangan minat, bakat, karakter, dan keterampilan peserta didik.</li><li>Jadwal pelaksanaan kegiatan ekstrakurikuler yang telah ditetapkan sekolah.</li><li>Pelaksanaan kegiatan ekstrakurikuler yang telah berjalan sesuai program sekolah.</li><li>Kebutuhan pemenuhan pembayaran kepada guru/pengelola/pelatih kegiatan ekstrakurikuler.</li></ol>
      <h4>C. Maksud dan Tujuan</h4><ol><li>Mengajukan persetujuan pembayaran biaya pelaksanaan kegiatan ekstrakurikuler kepada Yayasan.</li><li>Memenuhi kewajiban pembayaran kepada guru/pengelola/pelatih ekstrakurikuler.</li><li>Menjamin keberlangsungan program ekstrakurikuler.</li><li>Mendukung pengelolaan kegiatan ekstrakurikuler secara tertib dan profesional.</li></ol>
      <h4>D. Rincian Kegiatan yang Diajukan</h4><table><thead><tr><th class="c" style="width:26px">No</th><th>Kegiatan</th><th>No. Invoice</th><th class="c">Jumlah Pelatih</th><th class="c">Jumlah Peserta</th><th class="r">Jumlah Pengajuan</th></tr></thead><tbody>${list.map((x,i)=>`<tr><td class="c">${i+1}</td><td>${esc(x.extracurricular_name)}</td><td>${esc(x.invoice_no||'-')}</td><td class="c">${x.lines.length}</td><td class="c">${x.participants}</td><td class="r">${rp(x.total)}</td></tr>`).join('')}<tr><td colspan="5"><b>TOTAL</b></td><td class="r"><b>${rp(total)}</b></td></tr></tbody></table>
      <h4>E. Dokumen Pendukung</h4><ol><li>Rekap peserta ekstrakurikuler.</li><li>Jadwal pelaksanaan ekstrakurikuler.</li><li>Rekap kehadiran peserta.</li><li>Invoice pelatih ekskul (terlampir).</li></ol>
      <div class="keep"><h4>F. Penutup</h4><p>Demikian proposal pengajuan pembayaran kegiatan ekstrakurikuler ini kami sampaikan sebagai bahan pertimbangan dan permohonan persetujuan kepada Yayasan. Atas perhatian, dukungan, dan persetujuan Yayasan, kami sampaikan terima kasih.</p>
      <div class="sign"><div><br>Kabid Kegiatan<div class="sp"></div><b>${esc(m.issuer_name||'')}</b></div><div>${esc(m.place||'Depok')}, ${esc(tgl((m.issued_at||'').slice(0,10)||today()))}<br>Kepala Sekolah<div class="sp"></div><b>${esc(m.principal_name||'')}</b></div></div></div></section>`;
  }
  const lay=h=>`<table class="lay"><thead><tr><td><div class="hs"></div></td></tr></thead><tfoot><tr><td><div class="fs"></div></td></tr></tfoot><tbody><tr><td>${h}</td></tr></tbody></table>`;
  function printDocs(list,withProposal){
    const w=window.open('','_blank');if(!w){setMsg('Jendela cetak diblokir browser. Izinkan pop-up untuk CQlass lalu coba lagi.','err');render();return}
    // Kop & footer sekolah sama dengan surat Kesiswaan (kesiswaan-kop-*.png, posisi dari KOP_SURAT.docx).
    // Cetak: @page margin 0, kop/footer fixed di koordinat A4 (mm) sehingga muncul di setiap halaman;
    // ruang 52 mm atas / 29 mm bawah / 20 mm kiri-kanan dijaga thead/tfoot tabel .lay yang berulang tiap halaman.
    const kop=new URL('kesiswaan-kop-header.png',location.href).href,foot=new URL('kesiswaan-kop-footer.png',location.href).href;
    const st=`@page{size:A4;margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font-family:Tahoma,Arial,sans-serif;font-size:10pt;color:#17202a}.kop,.footer{display:block;height:auto;max-width:none;margin:0}
      table.lay{width:210mm;border-collapse:collapse;margin:0 auto;break-after:page}table.lay:last-of-type{break-after:auto}table.lay>thead>tr>td,table.lay>tfoot>tr>td,table.lay>tbody>tr>td{border:0;padding:0 20mm;background:none}.hs{height:52mm}.fs{height:29mm}
      @media screen{body{background:#e9edf0;padding-bottom:10mm}.wrap{width:210mm;margin:0 auto;background:#fff;box-shadow:0 0 0 1px #d0d5dd}.kop{width:205.3mm;margin-left:6.7mm}.footer{width:178.8mm;margin:4mm 0 0 18mm}.hs{height:6mm}.fs{height:6mm}}
      @media print{.bar{display:none}.kop,.footer{position:fixed}.kop{left:6.7mm;top:-1.46mm;width:205.3mm}.footer{left:18mm;bottom:.3mm;width:178.8mm}}
      .prow{break-inside:avoid;page-break-inside:avoid}.photos{display:grid;grid-template-columns:1fr 1fr;gap:4mm;margin:2mm 0 3mm}.photos figure{margin:0;break-inside:avoid}.photos img{width:100%;height:58mm;object-fit:cover;border:1px solid #c9d6de;border-radius:2mm;display:block}.photos figcaption{font-size:8.5pt;text-align:center;margin-top:1mm;color:#444}
      h2{text-align:center;font-size:14pt;margin:0}h3{text-align:center;font-size:12pt;margin:2px 0 12px;font-weight:bold}h4{font-size:11pt;margin:3.5mm 0 1.5mm;break-after:avoid}h5{font-size:10.5pt;margin:3mm 0 1mm;break-after:avoid}.grp{break-inside:auto;margin-bottom:10px}.grp h4{margin-top:12px}table{width:100%;border-collapse:collapse;margin:4px 0}th,td{border:1px solid #9fb3bf;padding:3px 5px;font-size:9.5pt;vertical-align:top}th{background:#e8f2f7}thead{display:table-header-group}tr{break-inside:avoid}.c{text-align:center}.r{text-align:right;white-space:nowrap}table.meta td{border:0;padding:1px 4px}table.meta td:first-child{width:150px}.lg{font-size:8.5pt;margin:2px 0}.prop p{text-align:justify;line-height:1.32;margin:0 0 1.5mm}.prop ol{margin:0;padding-left:20px;line-height:1.32}.prop h3{margin:.5mm 0 3mm}.prop h4{margin:2.6mm 0 1mm}.prop .sign{margin-top:5mm}.prop .sp{height:17mm}.keep{break-inside:avoid;page-break-inside:avoid}.sign{display:flex;justify-content:space-between;margin-top:7mm;break-inside:avoid;page-break-inside:avoid}.sign>div{width:45%;text-align:center}.sp{height:20mm}small{font-size:8.5pt}.bar{position:sticky;top:0;z-index:2;background:#f4f7f7;padding:8px;text-align:center;font-family:sans-serif}`;
    w.document.open();w.document.write(`<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Invoice Pelatih Ekskul</title><style>${st}</style></head><body><div class="bar"><button onclick="print()">Cetak / Simpan PDF</button> <span id="st">Memuat foto...</span></div><div class="wrap"><img class="kop" alt="Kop sekolah" src="${esc(kop)}">${[withProposal?proposalHtml(list):'',...list.map(invoiceHtml)].filter(Boolean).map(lay).join('')}<img class="footer" alt="Footer sekolah" src="${esc(foot)}"></div></body></html>`);w.document.close();
    // Tunggu kop + foto selesai dimuat (maks. 15 detik) sebelum membuka dialog cetak.
    const imgs=[...w.document.images],done=()=>imgs.every(i=>i.complete);let n=0;
    const t=setInterval(()=>{n++;if(done()||n>75){clearInterval(t);const s=w.document.getElementById('st');if(s)s.textContent=done()?'':'Sebagian foto belum termuat.';try{w.focus();w.print()}catch(_){}}},200);
  }

  // ---------- Aksi ----------
  async function loadSetup(){
    try{S.setup=await call({action:'invoice_setup'});
      if(!S.to)S.to=today();
      if(!S.from){const last=S.setup.extracurriculars.map(e=>e.last_invoiced_to).filter(Boolean).sort().pop();S.from=last?addDay(last,1):addDay(S.to,-30)}
    }catch(e){setMsg(e.message,'err')}
    render();
  }
  function readForm(){const v=id=>document.getElementById(id)?.value;if(document.getElementById('kgi-principal')){S.principal=v('kgi-principal');S.issuer=v('kgi-issuer');S.seq=v('kgi-seq')}}
  window.kgiOpen=()=>{css();ensureModal().classList.add('show');setMsg('');if(!S.setup)loadSetup();else render()};
  window.kgiClose=()=>{if(S.dirty&&!confirm('Perubahan tarif/rekening belum disimpan. Tutup?'))return;S.dirty=false;document.getElementById('kgi-modal')?.classList.remove('show')};
  window.kgiTab=t=>{readForm();if(S.tab==='tarif'&&S.dirty&&!confirm('Perubahan tarif/rekening belum disimpan. Pindah tab?'))return;if(S.tab==='tarif')S.dirty=false;S.tab=t;setMsg('');render()};
  window.kgiPick=(id,on)=>{readForm();if(on)S.selected.add(id);else S.selected.delete(id);S.preview=null;render()};
  window.kgiDates=()=>{readForm();S.from=document.getElementById('kgi-from').value;S.to=document.getElementById('kgi-to').value;S.preview=null;render()};
  window.kgiSame=on=>{S.sameCoach=on};
  window.kgiPreview=async()=>{readForm();S.busy=true;setMsg('Menyusun pratinjau...','info');render();try{const d=await call({action:'invoice_preview',extracurricular_ids:[...S.selected],date_from:S.from,date_to:S.to});S.preview=d.invoices;setMsg(S.preview.some(x=>x.warnings.length)?'Periksa catatan: ada honor/rekening yang belum diisi (tab Tarif & Rekening).':'Pratinjau siap. Periksa lalu klik Terbitkan & Cetak.',S.preview.some(x=>x.warnings.length)?'err':'ok')}catch(e){setMsg(e.message,'err')}finally{S.busy=false;render()}};
  window.kgiIssue=async force=>{readForm();if(!force&&!confirm('Terbitkan invoice? Nomor invoice akan dipakai dan tersimpan di riwayat.'))return;S.busy=true;render();
    try{const d=await call({action:'invoice_issue',extracurricular_ids:[...S.selected],date_from:S.from,date_to:S.to,principal_name:S.principal,issuer_name:S.issuer,start_seq:Number(S.seq)||0,place:'Depok',force:!!force});printDocs(d.invoices,true);setMsg(`${d.invoices.length} invoice diterbitkan: ${d.invoices.map(x=>x.invoice_no).join(', ')}.`,'ok');S.preview=null;S.selected.clear();S.seq=null;const keep=S.msg;await loadSetup();setMsg(keep,'ok')}
    catch(e){if(e.code==='overlap'&&confirm(e.message+'\n\nTetap terbitkan invoice baru?')){S.busy=false;return window.kgiIssue(true)}setMsg(e.message,'err')}
    finally{S.busy=false;render()}};
  window.kgiSaveTarif=async()=>{const items=[...document.querySelectorAll('#kgi-body tr[data-aid]')].map(tr=>{const o={assignment_id:tr.dataset.aid};tr.querySelectorAll('[data-f]').forEach(el=>o[el.dataset.f]=el.value);return o});S.busy=true;render();try{const d=await call({action:'save_payment_profiles',items});S.setup=d;S.dirty=false;S.preview=null;setMsg(`Tarif & rekening tersimpan (${d.saved} kelompok).`,'ok')}catch(e){setMsg(e.message,'err')}finally{S.busy=false;render()}};
  window.kgiReprint=async id=>{try{const d=await call({action:'invoice_get',id});printDocs([d.invoice],false)}catch(e){setMsg(e.message,'err');render()}};
  window.kgiVoid=async(id,no)=>{if(!confirm('Batalkan invoice '+no+'? Invoice ini tidak akan dihitung lagi.'))return;try{S.setup=await call({action:'invoice_void',id});setMsg('Invoice '+no+' dibatalkan.','ok')}catch(e){setMsg(e.message,'err')}render()};

  function tick(){if(!allowed())return;css();ensureCard()}
  function boot(){css();new MutationObserver(tick).observe(document.body,{childList:true,subtree:true});tick();document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('kgi-modal')?.classList.contains('show'))window.kgiClose()})}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
