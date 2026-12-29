/* CQlass — Buat Surat Kesiswaan
   Semua jenis surat di sheet Kode Surat, termasuk pindah (berpasangan dengan pengajuan mutasi keluar Dapodik ke OPS).
   Data siswa dari biodata (sama dengan Cover Rapor). Nomor otomatis per kode, kembali ke 001 tiap tahun ajaran (1 Juli).
   Cetak A4 dengan kop resmi (Tahoma). Khusus role Kesiswaan. */
(function(){
'use strict';
if(window.__cqKesLetters)return;window.__cqKesLetters=true;

const BASE=()=>typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co';
const KEY=()=>typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:'';
const token=()=>{try{return typeof getAuthToken==='function'?getAuthToken():(localStorage.getItem('cqlass_session_token')||'')}catch(_){return''}};
const E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ic=(n,s=16)=>typeof window.cqKesIcon==='function'?window.cqKesIcon(n,s):'';
const SCHOOL='SD Islam Tahfizh Cahaya Qur’an';
const SCHOOL_ADDR='Jl. H. Dimun Raya, Gg. Merah Delima No. 11, Kp. Sidamukti RT 01/RW 01, Kec. Sukmajaya, Kota Depok, Jawa Barat 16415';
const NPSN='70004670';
const MONTHS=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const DAYS=['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const WORDS=['nol','satu','dua','tiga','empat','lima','enam'];

const JUZ_PH='mis. 2 juz (juz 29 dan 30)';
const F=(k,label,o={})=>({k,label,...o});
const area=(k,label,o={})=>F(k,label,{type:'area',...o});
const date=(k,label,o={})=>F(k,label,{type:'date',half:true,...o});
/* who: many = satu surat per siswa · one = satu siswa · opt = siswa boleh kosong (satu surat) · none = tanpa siswa */
const KINDS={
  aktif:{code:'002',group:'ket',label:'Keterangan Siswa Aktif',who:'many',fields:[F('keperluan','Keperluan (boleh kosong)',{ph:'mis. pengurusan tunjangan anak'})]},
  skkb:{code:'011',group:'ket',label:'Keterangan Siswa (umum)',who:'many',fields:[area('keterangan','Keterangan tambahan (boleh kosong)',{ph:'mis. Surat ini dibuat untuk mengikuti LLP MHQ Tingkat Kota Depok.'})]},
  kelakuan_baik:{code:'006',group:'ket',label:'Kelakuan Baik',who:'many',fields:[F('keperluan','Keperluan',{req:true,def:'pendaftaran sekolah'})]},
  prestasi:{code:'005',group:'ket',label:'Prestasi/Rapor',who:'many',fields:[F('prestasi','Prestasi',{req:true,ph:'mis. peringkat 3 besar di kelasnya'}),F('prestasi_kelas','Kelas saat itu',{half:true,req:true,ph:'mis. 4B Banat'}),F('prestasi_periode','Semester & tahun pelajaran saat itu',{half:true,req:true,ph:'mis. Semester 2 Tahun Pelajaran 2025/2026'})]},
  nilai:{code:'017',group:'ket',label:'Nilai Rapor',who:'one',fields:[area('nilai','Tabel nilai: satu baris per baris, kolom dipisah tanda |',{req:true,rows:6,def:'Semester | Rata-rata Nilai\nKelas 3 Semester 1 | \nKelas 3 Semester 2 | '}),F('keperluan','Keperluan',{ph:'mis. persyaratan SPMB SMP/MTs Negeri'}),F('beasiswa','Tulis "tidak sedang menerima beasiswa dari pihak lain"',{type:'check'})]},
  tahfizh:{code:'018',group:'ket',label:'Tahfizh/Hafalan',who:'one',fields:[F('hafalan','Capaian hafalan',{req:true,ph:JUZ_PH}),F('keperluan','Keperluan',{ph:'mis. persyaratan SPMB SMP/MTs Negeri'})]},
  pip:{code:'016',group:'ket',label:'Penerima PIP',who:'many',fields:[F('pip_versi','Versi surat',{type:'select',options:['Tanpa nomor rekening','Dengan nomor rekening'],def:'Tanpa nomor rekening'}),F('pip_bank','Bank tempat pencairan',{req:true,ph:'mis. nama bank dan cabang',show:()=>pipBank()}),F('pip_tahun','Tahun PIP',{half:true,req:true,def:()=>S.date.slice(0,4)}),F('pip_sk','Nomor SK Nominasi (boleh kosong)',{half:true})]},
  lulus:{code:'019',group:'ket',label:'Keterangan Lulus',who:'many',fields:[date('lulus_tgl','Tanggal kelulusan',{req:true}),F('keperluan','Keperluan (boleh kosong)',{half:true})]},
  rekomendasi:{code:'020',group:'ket',label:'Rekomendasi',who:'many',fields:[F('untuk','Direkomendasikan untuk',{req:true,ph:'mis. melanjutkan pendidikan ke Pesantren Al-Ma’tuq'}),area('pertimbangan','Pertimbangan',{req:true,ph:'mis. Ananda santun, disiplin, dan memiliki hafalan 3 juz.'})]},
  english:{code:'022',group:'ket',label:'Bahasa Inggris (visa)',who:'one',fields:[F('en_to','Ditujukan kepada',{req:true,ph:'mis. Visa Section, Embassy of Australia, Jakarta'}),F('en_purpose','Keperluan dalam bahasa Inggris',{req:true,ph:'mis. to support a visitor visa application'})]},

  pindah:{code:'003',group:'mutasi',label:'Mutasi Keluar + OPS',who:'many',manual:true,paste:true,fields:[
    F('sekolah_tujuan','Sekolah tujuan',{ph:'mis. SDIT An Nahl'}),F('npsn_tujuan','NPSN sekolah tujuan',{half:true,ph:'memudahkan OPS'}),date('tgl_keluar','Tanggal keluar',{req:true,def:()=>S.date}),
    F('alamat_tujuan','Alamat sekolah tujuan'),F('alasan','Alasan pindah',{req:true,ph:'mis. mengikuti kepindahan domisili orang tua'}),
    F('pemohon','Nama orang tua/wali pemohon',{half:true,ph:'kosong = nama ayah/ibu di biodata'}),F('ops','Nama operator sekolah (OPS)',{half:true,ph:'boleh kosong'})]},
  masuk:{code:'004',group:'mutasi',label:'Mutasi Masuk (diterima)',who:'one',manual:true,paste:true,fields:[
    F('jalur','Jalur masuk',{type:'select',options:['Siswa pindahan','Siswa baru'],def:'Siswa pindahan',half:true}),F('kelas_diterima','Diterima di kelas',{half:true,ph:'kosong = kelas siswa di atas'}),
    F('sekolah_asal','Sekolah asal'),F('alamat_asal','Alamat sekolah asal'),
    F('semester_masuk','Semester',{type:'select',options:['Ganjil','Genap'],half:true,def:()=>[7,8,9,10,11].includes(+S.date.slice(5,7))?'Ganjil':'Genap'}),F('tahun_masuk','Tahun pelajaran',{half:true,req:true,def:()=>S.boot?.academic_year||''})]},

  pemanggilan:{code:'007',group:'ortu',label:'Pemanggilan Orang Tua',who:'many',fields:[date('tgl','Tanggal pertemuan',{req:true}),F('jam','Jam',{type:'time',half:true,req:true}),F('tempat','Tempat',{req:true,def:'Ruang Kesiswaan SD Islam Tahfizh Cahaya Qur’an'}),area('perihal','Hal yang dibahas',{req:true,ph:'mis. perkembangan kedisiplinan Ananda di sekolah'})]},
  teguran_ekskul:{code:'014',group:'ortu',label:'Teguran Ekskul',who:'many',fields:[]},
  peringatan:{code:'012',group:'ortu',label:'Surat Peringatan',who:'many',note:'SP karena keterlambatan dibuat di tab Keterlambatan & SP; nomornya satu urutan dengan surat ini.',fields:[F('tingkat','Tingkat',{type:'select',options:['I','II','III'],def:'I'}),area('pelanggaran','Pelanggaran',{req:true,ph:'Satu pelanggaran per baris, sertakan tanggalnya'}),area('pembinaan','Pembinaan yang sudah dilakukan',{ph:'Satu per baris'}),area('tindak','Tindak lanjut/konsekuensi',{req:true,ph:'mis. Jika terulang, sekolah menerbitkan Surat Peringatan II.'})]},
  dispensasi:{code:'013',group:'ortu',label:'Dispensasi',who:'many',fields:[date('date_from','Tanggal dispensasi',{req:true}),date('date_to','Sampai tanggal (bila lebih dari sehari)'),area('purpose','Keperluan',{req:true,ph:'mis. Perlombaan Panahan EOSTA yang diselenggarakan oleh SMP An Nahl Islamic School'})]},
  pernyataan:{code:'023',group:'ortu',label:'Pernyataan Orang Tua',who:'many',fields:[F('pemohon','Nama orang tua/wali',{ph:'kosong = nama ayah/ibu di biodata'}),area('isi','Isi pernyataan (satu per baris)',{req:true,ph:'Mendampingi Ananda datang tepat waktu setiap hari.'})]},
  berita_acara:{code:'008',group:'ortu',label:'Berita Acara',who:'opt',fields:[F('judul_ba','Tentang',{req:true,ph:'mis. Pertemuan dengan orang tua siswa'}),date('tgl','Tanggal kejadian',{req:true,def:()=>S.date}),F('jam','Jam',{type:'time',half:true}),F('tempat','Tempat',{req:true}),area('hadir','Yang hadir (satu per baris)'),area('uraian','Uraian',{req:true}),area('hasil','Hasil/kesepakatan (satu per baris)'),F('pihak','Nama pihak kedua yang tanda tangan',{half:true,ph:'mis. nama orang tua'}),F('pihak_sebagai','Sebagai',{half:true,def:'Orang Tua/Wali'})]},

  edaran:{code:'001',group:'umum',label:'Surat Edaran',who:'none',fields:[F('perihal','Perihal',{req:true}),F('lampiran','Lampiran',{half:true,ph:'mis. 1 (satu) lembar'}),F('kepada','Kepada',{half:true,def:'Bapak/Ibu Orang Tua/Wali Siswa'}),area('isi','Isi edaran',{req:true,rows:10,ph:'Tulis isinya saja. Salam pembuka dan penutup sudah otomatis. Awali baris dengan 1. atau - untuk daftar.'})]},
  undangan:{code:'009',group:'umum',label:'Undangan',who:'none',fields:[F('kepada','Kepada',{req:true,ph:'mis. Bapak/Ibu Orang Tua/Wali Siswa Kelas 6'}),F('acara','Acara',{req:true}),date('tgl','Tanggal',{req:true}),F('jam','Jam',{type:'time',half:true,req:true}),F('tempat','Tempat',{req:true}),area('isi','Catatan tambahan (boleh kosong)')]},
  permohonan:{code:'015',group:'umum',label:'Permohonan',who:'opt',fields:[F('kepada','Kepada',{req:true,ph:'mis. Klinik Lembaga Psikologi Terapan Depok'}),F('perihal','Perihal',{req:true}),F('lampiran','Lampiran'),area('isi','Isi permohonan',{req:true,rows:7})]},
  tugas:{code:'021',group:'umum',label:'Surat Tugas',who:'none',fields:[area('petugas','Yang ditugaskan: satu orang per baris, Nama | Jabatan',{req:true}),F('tugas','Tugas',{req:true,ph:'mis. mendampingi siswa pada lomba MHQ Tingkat Kota Depok'}),date('tgl','Tanggal',{req:true}),date('tgl_akhir','Sampai tanggal (boleh kosong)'),F('tempat','Tempat',{req:true})]},
  sk_tim:{code:'010',group:'umum',label:'SK Tim',who:'none',fields:[F('tentang','Tentang',{req:true,ph:'mis. Pembentukan Tim Pencegahan Perundungan'}),area('menimbang','Menimbang (satu per baris)',{req:true}),area('mengingat','Mengingat (satu per baris)',{req:true,def:'Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;\nProgram Kerja SD Islam Tahfizh Cahaya Qur’an.'}),area('anggota','Susunan tim: satu orang per baris, Nama | Kedudukan dalam tim',{req:true}),area('tugas','Tugas tim (satu per baris)',{req:true}),F('berlaku','Masa berlaku',{req:true,def:()=>'Tahun Pelajaran '+(S.boot?.academic_year||'')})]},
  umum:{code:null,group:'umum',label:'Surat Lainnya',who:'opt',fields:[F('kode','Kode surat',{type:'code',req:true}),F('judul','Judul surat',{ph:'kosong = nama di kode surat'}),F('kepada','Kepada (kosong = bentuk surat keterangan)'),F('perihal','Perihal',{half:true}),F('lampiran','Lampiran',{half:true}),area('isi','Isi surat',{req:true,rows:8})]},
};
const GROUPS=[['ket','Keterangan siswa'],['mutasi','Mutasi'],['ortu','Orang tua & pembinaan'],['umum','Edaran, dinas & lainnya']];
const EXTRA_LABEL={mutasi_ops:'Pengajuan Mutasi ke OPS',late_sp:'SP Keterlambatan',late_spo:'Pemanggilan (keterlambatan)'};
const kindLabel=k=>KINDS[k]?.label||EXTRA_LABEL[k]||'Surat';
const ROMAN=['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
const S={kind:'aktif',date:'',students:[],roster:null,boot:null,bio:{},codes:[],codeYear:'',next:null,start:'',signerId:'',role:'KS',wkName:'Khoerunnisa, S.Kom.',opsName:'',useSig:true,
  nrks:'',vals:{},rek:{},q:'',manualOpen:false,hq:'',hkind:'',showCodes:false,history:null,busy:false,msg:''};
const fieldVal=f=>{const v=(S.vals[S.kind]||{})[f.k];if(v!==undefined)return v;if(f.k==='ops')return S.opsName;return typeof f.def==='function'?f.def():(f.def??'')};
const pipBank=()=>S.kind==='pip'&&fieldVal(KINDS.pip.fields[0])==='Dengan nomor rekening';
const setVal=(k,v)=>{(S.vals[S.kind]=S.vals[S.kind]||{})[k]=v};
const curCode=()=>S.kind==='umum'?fieldVal(KINDS.umum.fields[0])||freeCodes()[0]?.code||'':KINDS[S.kind].code;
const codeInfo=c=>S.codes.find(x=>x.code===c)||null;
const freeCodes=()=>{const used=new Set(Object.values(KINDS).map(k=>k.code));used.add('024');return S.codes.filter(c=>!used.has(c.code))};
const signersOf=()=>(codeInfo(curCode())?.signers||'KS').split('/');

const iso=d=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta'}).format(d||new Date());
function longDate(v){const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]} ${MONTHS[+m[2]-1]} ${m[1]}`:''}
function dayDate(v){const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(!m)return'';const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return `${DAYS[d.getUTCDay()]}, ${longDate(v)}`}
function gradeOf(cls){const g=parseInt(String(cls||'').match(/\d+/)?.[0]||'',10);return g?`${g} (${WORDS[g]||g})`:String(cls||'-')}
function gradeCap(cls){const g=parseInt(String(cls||'').match(/\d+/)?.[0]||'',10);return g?`${g} (${(WORDS[g]||'').replace(/^./,c=>c.toUpperCase())})`:String(cls||'-')}

async function rpc(name,body){
  const r=await fetch(BASE()+'/rest/v1/rpc/'+name,{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY(),Authorization:'Bearer '+KEY()},body:JSON.stringify({p_token:token(),...body})});
  let d={};try{d=await r.json()}catch(_){}
  if(!r.ok||d?.success===false)throw Error(d?.message||d?.error||'Gagal memproses surat.');
  return d;
}
async function cover(action,body={}){
  const r=await fetch(BASE()+'/functions/v1/admin-academic-period/student-profiles',{method:'POST',headers:{'Content-Type':'application/json',apikey:KEY(),Authorization:'Bearer '+KEY(),'x-session-token':token()},body:JSON.stringify({action,...body})});
  let d={};try{d=await r.json()}catch(_){}
  if(!r.ok||d?.success===false)throw Error(d?.error||'Biodata siswa belum dapat dimuat.');
  return d;
}
const toast=(m,err)=>{if(typeof showToast==='function')showToast(m,err);else if(err)alert(m)};
const signer=()=>(S.boot?.signers?.list||[]).find(x=>x.id===S.signerId)||null;

async function ensureBio(students){
  const need=[...new Set(students.filter(s=>!S.bio[s.id]).map(s=>s.class_id).filter(Boolean))];
  for(const cid of need){const d=await cover('cover_class',{class_id:cid});for(const b of d.students||[])S.bio[b.student_id]=b}
}
async function loadCodes(){const d=await rpc('kesiswaan_letter_codes',{p_date:S.date});S.codes=d.codes||[];S.codeYear=d.academic_year||''}
async function refreshNext(){
  if(!signersOf().includes(S.role))S.role=signersOf()[0];
  try{const d=await rpc('kesiswaan_letter_next',{p_kind:S.kind,p_date:S.date,p_code:curCode()||null,p_signer:S.role});S.next=d.next;S.start=String(d.next)}catch(e){S.next=null;S.start=''}
}
function draftLabel(){
  const c=codeInfo(curCode()),m=String(S.date).match(/^(\d{4})-(\d{2})/);if(!c||!m)return'nomor dibuat saat terbit';
  return `${c.code}.${String(Number(S.start||S.next)||1).padStart(3,'0')}/${c.abbr}/${S.role}/SDIT-CQ/${ROMAN[+m[2]-1]}/${m[1]}`;
}

/* ---------- isi surat (template sekolah, salah ketik di contoh sudah dirapikan) ---------- */
const linesOf=v=>String(v||'').split(/\n/).map(x=>x.trim()).filter(Boolean);
const rich=v=>linesOf(v).map(l=>{const m=l.match(/^(\d{1,2}[.)]|[a-z][.)]|[-•])\s+(.+)$/);return m?`<div class="ls-item"><span>${E(m[1]==='•'?'-':m[1])}</span><span>${E(m[2])}</span></div>`:`<p>${E(l)}</p>`}).join('');
const numbered=v=>linesOf(v).map((l,i)=>`<div class="ls-item"><span>${i+1}.</span><span>${E(l.replace(/^(\d{1,2}[.)]|[-•])\s+/,''))}</span></div>`).join('');
const dot=v=>{const s=String(v||'').trim();return s&&!/[.!?]$/.test(s)?s+'.':s};
const jam=v=>v?String(v).slice(0,5).replace(':','.')+' WIB':'';
const range=(a,b)=>b&&b!==a?`${dayDate(a)} s.d. ${dayDate(b)}`:dayDate(a);
const EN_M=['January','February','March','April','May','June','July','August','September','October','November','December'];
const enDate=v=>{const m=String(v||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?`${EN_M[+m[2]-1]} ${+m[3]}, ${m[1]}`:''};
const enTtl=v=>MONTHS.reduce((s,m,i)=>s.replace(m,EN_M[i]),String(v||'-'));
const has=v=>!!String(v??'').trim()&&String(v).trim()!=='-';
function body(kind,p){
  const sig=p.signer||{},wk=p.signer_role==='WK',jab=wk?'Kepala Bidang Kesiswaan':'Kepala Sekolah',no=E(p.number_label);
  const row=(k,v)=>`<tr><td>${E(k)}</td><td>:</td><td>${v}</td></tr>`;
  const opt=(k,v)=>has(v)?row(k,E(v)):'';
  const kv=(...r)=>`<table class="ls-kv">${r.join('')}</table>`;
  const name=k=>row(k||'Nama',`<strong>${E(p.nama)}</strong>`);
  const wet=`<div class="ls-wet">${p.signature_url?`<img src="${E(p.signature_url)}" alt="">`:''}</div>`;
  const sign=(pre='')=>`<div class="ls-sign"><p>Depok, ${E(longDate(p.issued_on))}<br>${pre?E(pre)+'<br>':''}${jab}</p>${wet}<strong>${E(sig.name||'')}</strong>${p.nrks&&!wk?`<br>NRKS. ${E(p.nrks)}`:''}</div>`;
  const title=t=>`<h1>${E(t)}</h1><div class="ls-no">Nomor: ${no}</div>`;
  const who=kv(row('Nama',E(sig.name)),row('Jabatan',wk?jab+' '+SCHOOL:'Kepala '+SCHOOL),row('NPSN',NPSN));
  const begin=t=>title(t)+'<p>Yang bertanda tangan di bawah ini:</p>'+who;
  const salam='<p>Assalamu’alaikum warahmatullahi wabarakatuh,</p>',tutup='<p>Wassalamu’alaikum warahmatullahi wabarakatuh.</p>';
  const end='<p>Demikian surat keterangan ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>';
  const use=p.keperluan?`<p>Surat keterangan ini dibuat untuk keperluan ${E(dot(p.keperluan))}</p>`:'';
  const ident=kv(name(),row('NIS / NISN',E(`${p.nis||'-'} / ${p.nisn||'-'}`)),row('Tempat, Tanggal Lahir',E(p.ttl||'-')),row('Kelas',E(p.kelas)));
  const formal=(perihal,kepada)=>`${kv(row('Nomor',no),row('Lampiran',E(p.lampiran||'-')),row('Perihal',`<strong>${E(perihal)}</strong>`)).replace('ls-kv','ls-kv ls-head')}<p class="ls-left">Kepada Yth.<br><strong>${E(kepada)}</strong><br>di tempat</p>`;
  const table=(txt,head)=>{const r=linesOf(txt).map(l=>l.split('|').map(x=>x.trim()));const n=Math.max(1,...r.map(x=>x.length));const tr=(c,t)=>`<tr>${Array.from({length:n},(_,i)=>`<${t}>${E(c[i]||'')}</${t}>`).join('')}</tr>`;const h=head||r.shift()||[];return `<table class="ls-data"><thead>${tr(h,'th')}</thead><tbody>${r.map(c=>tr(c,'td')).join('')}</tbody></table>`};
  switch(kind){
  case'aktif':return begin('Surat Keterangan Siswa Aktif')+`<p>Dengan ini menerangkan bahwa:</p>`+kv(name(),row('NIS / NISN',E(`${p.nis||'-'} / ${p.nisn||'-'}`)),row('Tempat, Tanggal Lahir',E(p.ttl)),row('Kelas',E(p.kelas)),opt('Alamat',p.alamat))+
    `<p>Adalah benar peserta didik ${SCHOOL} Tahun Pelajaran ${E(p.tahun_pelajaran)} yang saat ini masih terdaftar aktif dan mengikuti kegiatan belajar dengan baik.</p>${use}${end}${sign()}`;
  case'skkb':return begin('Surat Keterangan Siswa')+`<p>Menerangkan dengan sebenarnya bahwa peserta didik berikut ini:</p>`+ident+
    `<p>Adalah benar tercatat sebagai siswa aktif pada jenjang kelas ${E(gradeCap(p.kelas))} Tahun Pelajaran ${E(p.tahun_pelajaran)} di ${SCHOOL}, NPSN: ${NPSN}, Kota Depok, Provinsi Jawa Barat.</p>${rich(p.keterangan)}${end}${sign()}`;
  case'kelakuan_baik':return begin('Surat Keterangan Berkelakuan Baik')+`<p>Menerangkan dengan sebenarnya bahwa:</p>`+ident+
    `<p>Selama menjadi siswa di sekolah kami, yang bersangkutan berkelakuan baik, menaati tata tertib sekolah, dan tidak pernah terlibat dalam pelanggaran berat maupun tindakan yang bertentangan dengan hukum dan norma yang berlaku.</p>${use}${end}${sign()}`;
  case'prestasi':return begin('Surat Keterangan Prestasi')+`<p>Menerangkan bahwa:</p>`+ident+
    `<p>Ananda meraih prestasi ${E(p.prestasi)} berdasarkan hasil evaluasi (rapor) ${E(p.prestasi_periode)} di kelas ${E(p.prestasi_kelas)} ${SCHOOL}.</p>${end}${sign()}`;
  case'nilai':return begin('Surat Keterangan Nilai Rapor')+`<p>Menerangkan bahwa siswa berikut:</p>`+ident+
    `<p>Adalah benar siswa ${SCHOOL} Tahun Pelajaran ${E(p.tahun_pelajaran)} dengan nilai rapor sebagai berikut:</p>${table(p.nilai)}${p.beasiswa?'<p>Yang bersangkutan tidak sedang menerima beasiswa dari pihak lain.</p>':''}${use}${end}${sign()}`;
  case'tahfizh':return begin('Surat Keterangan Tahfizh')+`<p>Menerangkan bahwa siswa berikut:</p>`+ident+
    `<p>Adalah benar siswa ${SCHOOL} dengan capaian hafalan Al-Qur’an sebanyak <strong>${E(p.hafalan)}</strong>.</p>${use}${end}${sign()}`;
  case'pip':if(p.pip_versi==='Dengan nomor rekening'){const th=E(p.pip_tahun);return title('Surat Keterangan Penerima PIP')+`<p>Yang bertanda tangan di bawah ini:</p>`+kv(row('Nama',E(sig.name)),row('NIP','-'),row('Jabatan',wk?jab:'Kepala Sekolah'),row('Nama Sekolah',SCHOOL),row('NPSN',NPSN),row('Alamat',E(SCHOOL_ADDR)))+`<p>Menerangkan dengan sebenarnya bahwa:</p>`+kv(name(),row('NIS / NISN',E(`${p.nis||'-'} / ${p.nisn||'-'}`)),row('Tempat, Tanggal Lahir',E(p.ttl||'-')),row('Kelas',E(p.kelas)),opt('Account',p.akun),row('Nomor Rekening',E(p.rekening||'-')))+`<p>Adalah benar siswa aktif ${SCHOOL} dan berhak menerima dana Program Indonesia Pintar (PIP) Tahun ${th}${has(p.pip_sk)?` sesuai SK Nominasi Nomor ${E(p.pip_sk)}`:''}.</p><p>Surat keterangan ini dibuat sebagai syarat pencairan dana PIP Tahun ${th} di ${E(dot(p.pip_bank))}</p>${end}${sign()}`}
    return begin('Surat Keterangan Penerima PIP')+`<p>Menerangkan dengan sebenarnya bahwa:</p>`+ident+
    `<p>Adalah benar siswa aktif ${SCHOOL} yang terdaftar sebagai penerima dana Program Indonesia Pintar (PIP) Tahun ${E(p.pip_tahun)}${has(p.pip_sk)?` sesuai SK Nominasi Nomor ${E(p.pip_sk)}`:''}.</p><p>Surat keterangan ini dibuat sebagai syarat pencairan dana PIP Tahun ${E(p.pip_tahun)}.</p>${end}${sign()}`;
  case'lulus':return begin('Surat Keterangan Lulus')+`<p>Menerangkan bahwa:</p>`+ident+
    `<p>Dinyatakan <strong>LULUS</strong> dari ${SCHOOL} Tahun Pelajaran ${E(p.tahun_pelajaran)} pada tanggal ${E(longDate(p.lulus_tgl))}.</p><p>Surat keterangan ini berlaku sementara sampai ijazah diterbitkan.</p>${use}${end}${sign()}`;
  case'rekomendasi':return begin('Surat Rekomendasi')+`<p>Dengan ini memberikan rekomendasi kepada:</p>`+ident+
    `<p>Untuk ${E(dot(p.untuk))}</p><p>Rekomendasi ini diberikan dengan pertimbangan sebagai berikut:</p>${rich(p.pertimbangan)}<p>Demikian surat rekomendasi ini dibuat untuk dipergunakan sebagaimana mestinya.</p>${sign()}`;
  case'english':{const g=parseInt(String(p.kelas||'').match(/\d+/)?.[0]||'',10);return `<h1>Student Certificate</h1><div class="ls-no">Number: ${no}</div><p class="ls-left">To: ${E(p.en_to)}</p><p>Dear Sir/Madam,</p><p>This is to certify that:</p>`+
    kv(name('Name'),row('Place, Date of Birth',E(enTtl(p.ttl))),row('NISN (Student ID)',E(p.nisn||'-')),has(p.jenis_kelamin)?row('Gender',/^p/i.test(p.jenis_kelamin)?'Female':'Male'):'',row('Grade',E(g||p.kelas)),opt('Father’s Name',p.ayah),opt('Mother’s Name',p.ibu),opt('Address',p.alamat))+
    `<p>is an active student of SD Islam Tahfizh Cahaya Qur’an (Primary School), Depok, West Java, Indonesia, for the academic year ${E(p.tahun_pelajaran)}.</p><p>This letter is issued ${E(dot(p.en_purpose))}</p><p>Thank you for your kind attention and cooperation.</p>
    <div class="ls-sign"><p>Depok, ${E(enDate(p.issued_on))}<br>Principal</p>${wet}<strong>${E(sig.name||'')}</strong>${p.nrks?`<br>NRKS. ${E(p.nrks)}`:''}</div>`}
  case'pindah':return begin('Surat Keterangan Pindah')+`<p>Menerangkan bahwa:</p>`+kv(name(),row('NIS / NISN',E(`${p.nis||'-'} / ${p.nisn||'-'}`)),row('Tempat, Tanggal Lahir',E(p.ttl||'-')),opt('Jenis Kelamin',p.jenis_kelamin),row('Kelas',E(gradeOf(p.kelas))))+
    `<p>Sesuai surat permohonan pindah yang diajukan oleh orang tua/wali:</p>`+kv(row('Nama Orang Tua/Wali',E(p.pemohon||'-')),opt('Pindah ke Sekolah',p.sekolah_tujuan),opt('Alamat Sekolah',p.alamat_tujuan),row('Tanggal Keluar',E(longDate(p.tgl_keluar))),row('Alasan Pindah',E(p.alasan)))+
    `<p>Terhitung sejak tanggal tersebut, yang bersangkutan tidak lagi tercatat sebagai siswa ${SCHOOL}.</p>${end}${sign()}`;
  case'mutasi_ops':return formal('Pengajuan Mutasi Keluar di Dapodik',`Operator Sekolah (OPS)${p.ops?' – '+p.ops:''}`).replace('<br>di tempat',`<br>${SCHOOL}`)+salam+
    `<p>Sehubungan dengan kepindahan siswa berikut, mohon dapat diproses mutasi keluarnya di Dapodik:</p>`+kv(name(),row('NIS / NISN',E(`${p.nis||'-'} / ${p.nisn||'-'}`)),row('Tempat, Tanggal Lahir',E(p.ttl||'-')),row('Kelas',E(p.kelas)),row('Keluar karena','Mutasi'),row('Tanggal Keluar',E(longDate(p.tgl_keluar))),row('Alasan',E(p.alasan)),row('Sekolah Tujuan',E(p.sekolah_tujuan||'-')),row('NPSN Tujuan',E(p.npsn_tujuan||'-')),opt('Alamat Tujuan',p.alamat_tujuan),row('Surat Pindah',E(p.pindah_label||'-')))+
    `<p>Dokumen pendukung:</p>${numbered('Surat permohonan pindah dari orang tua/wali;\nSurat keterangan diterima dari sekolah tujuan (bila sudah ada);\nSurat keterangan pindah dari sekolah.')}
    <p>Setelah selesai, mohon surat mutasi Dapodik dicetak dan diserahkan kepada Bidang Kesiswaan untuk diteruskan kepada orang tua/wali. Atas bantuannya, kami ucapkan terima kasih.</p>${tutup}${sign()}`;
  case'masuk':{const baru=p.jalur==='Siswa baru',k=p.kelas_diterima||p.kelas;return begin('Surat Keterangan Diterima')+`<p>Menerangkan bahwa:</p>`+kv(name(),row('NISN',E(p.nisn||'-')),opt('Tempat, Tanggal Lahir',p.ttl),opt('Jenis Kelamin',p.jenis_kelamin),opt('Sekolah Asal',p.sekolah_asal),opt('Alamat Sekolah Asal',p.alamat_asal),opt('Nama Ayah',p.ayah),opt('Nama Ibu',p.ibu),opt('Alamat Rumah',p.alamat))+
    `<p>Siswa tersebut telah diterima sebagai ${baru?'siswa baru':'siswa pindahan'} di kelas ${E(gradeOf(k))} ${SCHOOL}, ${SCHOOL_ADDR}, pada Semester ${E(p.semester_masuk)} Tahun Pelajaran ${E(p.tahun_masuk)}.</p>`+
    (baru?'':`<p>Sebagai kelengkapan administrasi, mohon dilampirkan:</p>${numbered('Surat mutasi keluar Dapodik dari sekolah asal;\nSurat keterangan pindah dari sekolah asal.')}`)+end+sign()}
  case'pemanggilan':return formal('Pemanggilan Orang Tua/Wali','Bapak/Ibu Orang Tua/Wali dari Ananda '+p.nama)+salam+
    `<p>Dengan hormat, kami mengundang Bapak/Ibu orang tua/wali dari Ananda <strong>${E(p.nama)}</strong>, kelas ${E(p.kelas)}, untuk hadir ke sekolah pada:</p>`+kv(row('Hari/Tanggal',E(dayDate(p.tgl))),row('Waktu',E(jam(p.jam))),row('Tempat',E(p.tempat)),row('Keperluan',E(p.perihal)))+
    `<p>Kehadiran Bapak/Ibu sangat kami harapkan agar sekolah dan keluarga dapat mendampingi Ananda bersama-sama. Bila berhalangan, mohon mengabari wali kelas untuk menentukan waktu pengganti.</p><p>Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>${tutup}${sign()}`;
  case'peringatan':return title('Surat Peringatan '+(p.tingkat||'I'))+`<p class="ls-left">Kepada Yth.<br>Bapak/Ibu Orang Tua/Wali dari Ananda <strong>${E(p.nama)}</strong><br>Kelas ${E(p.kelas)}</p>`+salam+
    `<p>Berdasarkan catatan Bidang Kesiswaan ${SCHOOL}, Ananda melakukan pelanggaran tata tertib sekolah sebagai berikut:</p>${numbered(p.pelanggaran)}${has(p.pembinaan)?`<p>Pembinaan yang telah dilakukan sekolah:</p>${numbered(p.pembinaan)}`:''}<p>Sehubungan dengan hal tersebut, sekolah memberikan <strong>Surat Peringatan ${E(p.tingkat||'I')}</strong> dengan tindak lanjut:</p>${rich(p.tindak)}
    <p>Kami memohon kerja sama Bapak/Ibu untuk mendampingi dan membimbing Ananda di rumah. Atas perhatiannya, kami ucapkan terima kasih.</p>${tutup}${sign()}`;
  case'dispensasi':return title('Surat Dispensasi')+`<p>Yang bertanda tangan di bawah ini:</p>${kv(row('Nama',E(sig.name)),row('Jabatan','Kepala '+SCHOOL))}<p>Dengan ini memberikan dispensasi kepada:</p>${kv(name('Nama siswa'),row('NISN',E(p.nisn||'-')),row('Kelas',E(p.kelas)))}
    <p>Untuk tidak mengikuti kegiatan belajar mengajar di sekolah pada:</p>${kv(row('Hari/Tanggal',E(range(p.date_from,p.date_to))),row('Keperluan',E(p.purpose)))}
    <p>Selama masa dispensasi, Ananda tetap berkewajiban menyelesaikan materi dan tugas yang tertinggal dengan berkoordinasi bersama wali kelas. Kehadiran Ananda pada hari tersebut dicatat sebagai dispensasi, bukan alpa.</p>
    <p>Demikian surat dispensasi ini dibuat agar dapat dipergunakan sebagaimana mestinya. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih. Semoga Allah Subhanahu wa Ta’ala senantiasa memudahkan urusan kita semua.</p>${sign('Hormat kami,')}`;
  case'teguran_ekskul':return title('Surat Teguran')+`<p>Sehubungan dengan pelaksanaan program kegiatan ekstrakurikuler di ${SCHOOL}, dengan ini kami sampaikan bahwa setiap siswa/i diwajibkan mengikuti minimal 1 (satu) kegiatan ekstrakurikuler yang diselenggarakan oleh sekolah sebagai bagian dari pengembangan bakat, minat, dan karakter siswa.</p>
    <p>Berdasarkan pemantauan kami, siswa/i berikut belum tercatat mengikuti kegiatan ekstrakurikuler apa pun di sekolah:</p>${kv(name('Nama Siswa'),row('Kelas',E(p.kelas)))}
    <p>Melalui surat ini, kami mengimbau sekaligus menegur Bapak/Ibu selaku orang tua/wali. Sebagai konsekuensi, siswa/i wajib memenuhi ketentuan berikut:</p>
    ${numbered('Siswa/i wajib mengikuti kegiatan ekstrakurikuler di luar sekolah (lembaga/sanggar/klub resmi) yang sesuai dengan minat dan bakatnya, sebagai pengganti ekstrakurikuler sekolah.\nSiswa/i wajib menyertakan Surat Keterangan Keikutsertaan/Aktif dari lembaga penyelenggara, yang diserahkan kepada Bidang Kegiatan sebagai bukti pemenuhan kewajiban.\nSurat keterangan tersebut wajib diserahkan paling lambat 2 (dua) minggu setelah surat teguran ini diterima.')}
    <p>Apabila hingga batas waktu tersebut siswa/i belum mengikuti ekstrakurikuler (baik di sekolah maupun di luar sekolah) dan/atau belum menyerahkan surat keterangan, maka akan ditindaklanjuti sesuai dengan ketentuan tata tertib sekolah yang berlaku.</p>
    <p>Demikian surat teguran ini kami sampaikan untuk menjadi perhatian. Atas kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>${sign()}`;
  case'pernyataan':return title('Surat Pernyataan Orang Tua/Wali')+`<p>Yang bertanda tangan di bawah ini:</p>${kv(row('Nama Orang Tua/Wali',E(p.pemohon||'-')),name('Orang Tua/Wali dari'),row('Kelas',E(p.kelas)))}<p>Dengan ini menyatakan bahwa kami bersedia:</p>${numbered(p.isi)}<p>Demikian surat pernyataan ini kami buat dengan sadar dan tanpa paksaan untuk dilaksanakan sebagaimana mestinya.</p>
    <div class="ls-two"><div class="ls-sign"><p>Mengetahui,<br>${jab}</p>${wet}<strong>${E(sig.name||'')}</strong></div><div class="ls-sign"><p>Depok, ${E(longDate(p.issued_on))}<br>Orang Tua/Wali</p><div class="ls-wet"></div><strong>${E(p.pemohon||'(............................)')}</strong></div></div>`;
  case'berita_acara':return title('Berita Acara')+`<p class="ls-center">${E(p.judul_ba)}</p><p>Pada hari ${E(dayDate(p.tgl))}${p.jam?`, pukul ${E(jam(p.jam))}`:''}, bertempat di ${E(p.tempat)}, telah dilaksanakan ${E(String(p.judul_ba||'').replace(/^./,c=>c.toLowerCase()))}.</p>${has(p.nama)?kv(name('Nama Siswa'),row('Kelas',E(p.kelas))):''}${has(p.hadir)?`<p>Yang hadir:</p>${numbered(p.hadir)}`:''}<p><strong>Uraian</strong></p>${rich(p.uraian)}${has(p.hasil)?`<p><strong>Hasil/Kesepakatan</strong></p>${numbered(p.hasil)}`:''}<p>Demikian berita acara ini dibuat dengan sebenarnya untuk dipergunakan sebagaimana mestinya.</p>
    ${has(p.pihak)?`<div class="ls-two"><div class="ls-sign"><p><br>${E(p.pihak_sebagai||'')}</p><div class="ls-wet"></div><strong>${E(p.pihak)}</strong></div>${sign()}</div>`:sign()}`;
  case'edaran':return title('Surat Edaran')+kv(row('Perihal',`<strong>${E(p.perihal)}</strong>`),row('Lampiran',E(p.lampiran||'-'))).replace('ls-kv','ls-kv ls-head')+`<p class="ls-left">Kepada Yth.<br><strong>${E(p.kepada||'Bapak/Ibu Orang Tua/Wali Siswa')}</strong><br>di tempat</p>`+salam+rich(p.isi)+`<p>Demikian surat edaran ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.</p>${tutup}${sign()}`;
  case'undangan':return formal('Undangan '+p.acara,p.kepada)+salam+`<p>Dengan hormat, kami mengundang Bapak/Ibu untuk menghadiri ${E(p.acara)} yang insyaallah akan dilaksanakan pada:</p>${kv(row('Hari/Tanggal',E(dayDate(p.tgl))),row('Waktu',E(jam(p.jam))),row('Tempat',E(p.tempat)))}${rich(p.isi)}<p>Mengingat pentingnya acara ini, kami mengharapkan kehadiran Bapak/Ibu tepat waktu. Atas perhatiannya, kami ucapkan terima kasih.</p>${tutup}${sign()}`;
  case'permohonan':return formal(p.perihal,p.kepada)+salam+(has(p.nama)?`<p>Sehubungan dengan siswa kami berikut ini:</p>${kv(name(),row('Kelas',E(p.kelas)))}`:'')+rich(p.isi)+`<p>Demikian surat permohonan ini kami sampaikan. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.</p>${tutup}${sign('Hormat kami,')}`;
  case'tugas':return begin('Surat Tugas')+`<p>Menugaskan kepada:</p>${table(p.petugas,['Nama','Jabatan'])}<p>Untuk ${E(String(p.tugas||'').replace(/^untuk\s+/i,''))} pada:</p>${kv(row('Hari/Tanggal',E(range(p.tgl,p.tgl_akhir))),row('Tempat',E(p.tempat)))}<p>Demikian surat tugas ini dibuat untuk dilaksanakan dengan penuh tanggung jawab.</p>${sign()}`;
  case'sk_tim':return `<h1>Surat Keputusan</h1><p class="ls-center">Kepala ${SCHOOL}<br>Nomor: ${no}<br><br>tentang<br>${E(p.tentang)}</p><p><strong>Menimbang:</strong></p>${numbered(p.menimbang)}<p><strong>Mengingat:</strong></p>${numbered(p.mengingat)}<p class="ls-center">MEMUTUSKAN</p><p><strong>Menetapkan:</strong></p>
    <div class="ls-item"><span>1.</span><span>Susunan tim sebagaimana tercantum dalam tabel berikut.</span></div>${table(p.anggota,['Nama','Kedudukan dalam Tim'])}<div class="ls-item"><span>2.</span><span>Tugas tim adalah sebagai berikut:</span></div>${linesOf(p.tugas).map((l,i)=>`<div class="ls-item" style="margin-left:12mm"><span>${String.fromCharCode(97+i)}.</span><span>${E(l.replace(/^(\d{1,2}[.)]|[-•])\s+/,''))}</span></div>`).join('')}
    <div class="ls-item"><span>3.</span><span>Keputusan ini berlaku selama ${E(p.berlaku)} dan akan diperbaiki apabila terdapat kekeliruan di kemudian hari.</span></div>${sign('Ditetapkan oleh')}`;
  default:{const t=p.judul||p.kode_nama||'Surat',st=has(p.nama)?ident:'';return has(p.kepada)?formal(p.perihal||t,p.kepada)+salam+st+rich(p.isi)+`<p>Atas perhatian dan kerja samanya, kami ucapkan terima kasih.</p>${tutup}${sign()}`:title(t)+(st?`<p>Yang bertanda tangan di bawah ini:</p>${who}<p>Menerangkan bahwa:</p>${st}`:'')+rich(p.isi)+`<p>Demikian surat ini dibuat untuk dipergunakan sebagaimana mestinya.</p>${sign()}`}
  }
}
const LETTER_CSS=`.ls-sheet{font:11pt/1.45 Tahoma,Arial,sans-serif;color:#17202a}
.ls-sheet h1{text-align:center;font-size:14pt;margin:0;text-transform:uppercase;text-decoration:underline;text-underline-offset:2px}
.ls-sheet .ls-no{text-align:center;margin:1mm 0 6mm}
.ls-sheet p{margin:0 0 3mm;text-align:justify}
.ls-sheet .ls-kv{border-collapse:collapse;margin:0 0 3.5mm 8mm}
.ls-sheet .ls-kv td{padding:.6mm 1.5mm;vertical-align:top;border:0}
.ls-sheet .ls-kv td:first-child{width:46mm;padding-left:0}.ls-sheet .ls-kv td:nth-child(2){width:3mm}
.ls-sheet ol{margin:0 0 3mm 4mm;padding-left:5mm}.ls-sheet li{margin-bottom:1.5mm;text-align:justify}
.ls-sheet .ls-data{border-collapse:collapse;width:100%;margin:0 0 4mm}.ls-sheet .ls-data td,.ls-sheet .ls-data th{border:1px solid #8aa0a0;padding:1mm 2mm;vertical-align:top;text-align:left}.ls-sheet .ls-data th{background:#EAF3F2}
.ls-sheet .ls-item{display:flex;gap:2mm;margin:0 0 1.5mm 4mm;text-align:justify}.ls-sheet .ls-item>span:first-child{min-width:6mm;flex:none}
.ls-sheet .ls-item+p{margin-top:3mm}.ls-sheet.compact{line-height:1.3}.ls-sheet.compact p,.ls-sheet.compact .ls-kv{margin-bottom:2mm}.ls-sheet.compact .ls-no{margin-bottom:4mm}.ls-sheet.compact .ls-kv td{padding-top:.2mm;padding-bottom:.2mm}.ls-sheet.compact .ls-sign{margin-top:3mm}.ls-sheet.compact .ls-wet{height:19mm}
.ls-sheet .ls-left{text-align:left}.ls-sheet .ls-center{text-align:center;font-weight:bold}
.ls-sheet .ls-two{display:grid;grid-template-columns:1fr 1fr;gap:10mm;margin-top:6mm;break-inside:avoid}.ls-sheet .ls-two .ls-sign{margin:0}
.ls-sheet .ls-sign{margin-left:58%;margin-top:6mm;break-inside:avoid}
.ls-sheet .ls-sign p{text-align:left;margin:0}
.ls-sheet .ls-wet{height:22mm;display:flex;align-items:center}.ls-sheet .ls-wet img{max-height:24mm;max-width:52mm;margin:-2mm 0}`;

function payloadFor(st){
  const b=st?S.bio[st.id]||{}:{},sig=S.role==='WK'?{name:S.wkName.trim(),position:'Kepala Bidang Kesiswaan'}:signer();
  const clean=v=>v&&v!=='-'?v:'';
  const p={signer:{name:sig?.name||'',position:sig?.position||''},signer_role:S.role,signature_url:S.role==='KS'&&S.useSig?(sig?.signature_url||''):'',nrks:S.role==='KS'?S.nrks.trim():'',issued_on:S.date,tahun_pelajaran:S.boot?.academic_year||''};
  if(st)Object.assign(p,{nama:b.nama||st.name,nis:b.nis||st.nis||'',nisn:clean(b.nisn),ttl:b.ttl||'-',jenis_kelamin:clean(b.jenis_kelamin),kelas:st.class_name,alamat:[clean(b.alamat),clean(b.kota)].filter(Boolean).join(', ')||'-',ayah:clean(b.ayah?.nama),ibu:clean(b.ibu?.nama),has_profile:!!b.has_profile});
  for(const f of KINDS[S.kind].fields){const v=fieldVal(f);p[f.k]=typeof v==='string'?v.trim():v}
  if(S.kind==='pip'&&pipBank()&&st){const r=S.rek[st.id]||{};p.rekening=String(r.no||'').trim();p.akun=String(r.akun||'').trim()}
  if('pemohon' in p&&!p.pemohon)p.pemohon=p.ayah||p.ibu||'';
  if(S.kind==='umum'){p.kode=curCode();p.kode_nama=codeInfo(p.kode)?.name||''}
  return p;
}

/* Tempel balasan WA orang tua ("Nama siswa : ...") menjadi isian. */
function parseBiodata(text){
  const out={};let last='';
  const rules=[[/^(nama )?(sekolah tujuan|pindah ke)( sekolah)?$/,'sekolah_tujuan'],[/^(nama )?(sekolah asal|asal sekolah)$/,'sekolah_asal'],[/^npsn/,'npsn_tujuan'],[/^alamat sekolah/,'alamat_sekolah'],[/^alasan/,'alasan'],
    [/^(nama )?ayah/,'ayah'],[/^(nama )?ibu/,'ibu'],[/^(nama )?(orang ?tua|wali)/,'pemohon'],[/^nama( siswa| lengkap| ananda| anak| murid| santri)*$/,'nama'],[/^nisn/,'nisn'],[/^nis$/,'nis'],
    [/^(ttl|tempat)/,'ttl'],[/^(tanggal|tgl) lahir/,'tgl_lahir'],[/^(jenis kelamin|jk|l\/p)/,'jk'],[/^kelas|^di ?terima di kelas/,'kelas'],[/^alamat/,'alamat']];
  for(const raw of String(text||'').split(/\n/)){
    const line=raw.replace(/[*_]/g,'').trim();if(!line){last='';continue}
    const m=line.match(/^(?:\d{1,2}[.)]\s*|[-•]\s*)?([A-Za-z][A-Za-z ,/.()'-]{0,40}?)\s*:\s*(.*)$/);
    const key=m&&rules.find(r=>r[0].test(m[1].toLowerCase().replace(/[.()]/g,'').replace(/\s+/g,' ').trim()))?.[1];
    if(key){if(m[2].trim())out[key]=m[2].trim();last=key}
    else if(!m&&/^alamat|^sekolah/.test(last)&&/^(rt|rw|kel|kec|kota|kab|desa|jl|blok|no|prov|\d)/i.test(line))out[last]=[out[last],line].filter(Boolean).join(', ');
  }
  if(out.tgl_lahir)out.ttl=out.ttl&&!/\d{4}/.test(out.ttl)?`${out.ttl}, ${out.tgl_lahir}`:out.ttl||out.tgl_lahir;
  if(out.nisn)out.nisn=out.nisn.replace(/\D/g,'');
  if(out.jk)out.jk=/^p|wanita/i.test(out.jk)?'Perempuan':/^l|^pria/i.test(out.jk)?'Laki-laki':'';
  return out;
}
const WA_FORMAT={
  masuk:'Assalamu’alaikum warahmatullahi wabarakatuh.\nUntuk pembuatan Surat Keterangan Diterima, mohon mengisi data berikut:\n\nNama lengkap siswa : \nNISN : \nTempat, tanggal lahir : \nJenis kelamin : \nKelas : \nSekolah asal : \nAlamat sekolah asal : \nNama ayah : \nNama ibu : \nAlamat rumah : \n\nJazakumullahu khairan.',
  pindah:'Assalamu’alaikum warahmatullahi wabarakatuh.\nUntuk pembuatan Surat Keterangan Pindah, mohon mengisi data berikut dan mengirim surat permohonan pindah yang sudah ditandatangani:\n\nNama lengkap siswa : \nNISN : \nKelas : \nNama orang tua/wali : \nSekolah tujuan : \nNPSN sekolah tujuan : \nAlamat sekolah tujuan : \nAlasan pindah : \n\nJazakumullahu khairan.'
};
function opsMessage(l){
  const p=l.payload||{};
  return ['Assalamu’alaikum, mohon bantuannya memproses mutasi keluar di Dapodik:','',`Nama: ${p.nama||'-'}`,`NISN: ${p.nisn||'-'}`,`Kelas: ${p.kelas||'-'}`,`Tanggal keluar: ${longDate(p.tgl_keluar)||'-'}`,`Alasan: ${p.alasan||'-'}`,`Sekolah tujuan: ${p.sekolah_tujuan||'-'}${p.npsn_tujuan?` (NPSN ${p.npsn_tujuan})`:''}`,`Nomor surat pindah: ${l.number_label}`,'','Bila sudah selesai, mohon surat mutasi Dapodiknya dikirim ke Kesiswaan. Terima kasih.'].join('\n');
}
function printLetters(page,letters){
  const header=new URL('kesiswaan-kop-header.png',location.href).href,footer=new URL('kesiswaan-kop-footer.png',location.href).href;
  const title=letters.length===1?letters[0].number_label:`${kindLabel(letters[0].kind)} (${letters.length} surat)`;
  page.document.open();
  page.document.write(`<!doctype html><html lang="id"><meta charset="utf-8"><title>${E(title)}</title><style>
    @page{size:A4;margin:0}
    html,body{margin:0;padding:0}
    ${LETTER_CSS}
    .letter{box-sizing:border-box;position:relative;overflow:hidden;width:210mm;height:297mm;margin:0 auto;padding:52mm 20mm 29mm;background:#fff}
    .kop,.footer{position:absolute;display:block;height:auto;max-width:none;margin:0}
    .kop{width:205.3mm;left:6.7mm;top:-1.46mm}.footer{width:178.8mm;left:18mm;bottom:.3mm}
    .bar{font:14px system-ui;margin:0 auto 5mm;width:210mm;display:flex;gap:8px;align-items:center}.bar button{font:600 14px system-ui;padding:8px 14px;border-radius:8px;border:1px solid #0A6E6E;background:#0A6E6E;color:#fff;cursor:pointer}
    @media screen{body{padding:8mm 0;background:#eef2f3}.letter{margin-bottom:6mm;box-shadow:0 0 0 1px #d0d5dd}}
    @media print{.bar{display:none}.letter{break-after:page;page-break-after:always}.letter:last-child{break-after:auto;page-break-after:auto}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
  </style><div class="bar"><button onclick="print()">Cetak / Simpan PDF</button><span>${letters.length} surat · ukuran A4</span></div>
  ${letters.map(l=>`<div class="letter"><img class="kop" alt="" src="${E(header)}"><main class="ls-sheet">${body(l.kind,{...l.payload,number_label:l.number_label,issued_on:l.issued_on})}</main><img class="footer" alt="" src="${E(footer)}"></div>`).join('')}
  </html>`);
  page.document.close();
  paginate(page);
}

/* Surat yang lebih panjang dari satu halaman disambung ke lembar berikutnya (kop & kaki surat ikut). */
function paginate(page){
  const doc=page.document,limit=main=>main.parentElement.getBoundingClientRect().top+(297-29)*96/25.4;
  for(const first of [...doc.querySelectorAll('.letter')]){
    let sheet=first;
    // Lewat sedikit saja: rapatkan jarak dulu (ukuran huruf tetap), baru disambung ke lembar baru bila tetap tidak muat.
    const m0=first.querySelector('main'),bottom=()=>m0.lastElementChild?.getBoundingClientRect().bottom||0;
    if(bottom()>limit(m0)+1){m0.classList.add('compact');if(bottom()>limit(m0)+1)m0.classList.remove('compact')}
    for(let guard=0;guard<12;guard++){
      const main=sheet.querySelector('main'),kids=[...main.children],end=limit(main);
      let i=kids.findIndex(k=>k.getBoundingClientRect().bottom>end+1);
      if(i<0)break;
      const over=kids[i],next=sheet.cloneNode(true),nm=next.querySelector('main');nm.replaceChildren();
      const rows=over.matches('table')?[...over.querySelectorAll('tbody>tr')]:[],cut=rows.findIndex(r=>r.getBoundingClientRect().bottom>end+1);
      let start=i;
      if(cut>0){const rest=over.cloneNode(true);rest.querySelector('tbody').replaceChildren(...rows.slice(cut));nm.append(rest);start=i+1}
      else{
        if(over.matches('.ls-sign,.ls-two')&&i>1)start=i-1; // tanda tangan tidak sendirian di halaman baru
        else if(i>1&&/:$/.test(kids[i-1].textContent.trim())&&kids[i-1].matches('p'))start=i-1;
        if(start===0)break;
      }
      nm.append(...kids.slice(start));sheet.after(next);sheet=next;
    }
  }
}

/* ---------- tampilan ---------- */
function css(){
  if(document.getElementById('kl-css'))return;
  const s=document.createElement('style');s.id='kl-css';
  s.textContent=`.kl{max-width:1180px;margin:0 auto;color:#12302F}
.kl h1.kl-title{margin:0 0 4px;font-size:26px}.kl .kl-sub{margin:0 0 16px;color:#4A6766;font-size:14px}
.kl-grid>*{min-width:0}.kl-group{margin-bottom:10px}.kl-group>b{display:block;font-size:13px;color:#4A6766;margin:0 0 6px}
.kl-kinds{display:grid;grid-template-columns:repeat(auto-fill,minmax(205px,1fr));gap:8px}
.kl-kind{all:unset;cursor:pointer;box-sizing:border-box;background:#fff;border:1px solid #D9E5E4;border-radius:11px;padding:9px 11px;display:flex;align-items:center;gap:9px;font-size:14px;font-weight:500;transition:box-shadow .2s,border-color .2s}
.kl-kind i{font-style:normal;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums;background:#E4F4F1;color:#0A6E6E;border-radius:7px;padding:4px 7px}
.kl-kind:hover,.kl-kind:focus-visible{border-color:#0E8F84;box-shadow:0 8px 18px -12px rgba(10,110,110,.55)}
.kl-kind.active{border-color:#0A6E6E;background:#F0FAF8;box-shadow:0 0 0 3px rgba(45,212,191,.22)}.kl-kind.active i{background:#0A6E6E;color:#fff}
.kl-card+.kl-card{margin-top:14px}.kl-head{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px}.kl-head h2{margin:0}
.kl-box{background:#F4FAF9;border:1px solid #D9E5E4;border-radius:12px;padding:12px;margin-top:10px}
.kl-check{display:flex;gap:8px;align-items:center;margin-bottom:12px;font-size:13.5px}.kl-no{font-size:15px;font-weight:600;color:#0A6E6E;overflow-wrap:anywhere}
.kl-scroll{overflow-x:auto}.kl-scroll table{width:100%;border-collapse:collapse;font-size:13.5px}.kl-scroll th,.kl-scroll td{text-align:left;padding:8px;border-bottom:1px solid #E3ECEB;vertical-align:middle}.kl-scroll th{color:#4A6766;font-weight:600;white-space:nowrap}
.kl-btn.small{padding:6px 10px;font-size:13px}.kl .kl-scroll select{min-height:34px;width:auto;padding:4px 8px}
.ls-sheet .ls-head{margin-left:0!important}.ls-sheet .ls-head td:first-child{width:24mm!important}
.kl-grid{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);gap:14px;align-items:start}
@media(max-width:1000px){.kl-grid{grid-template-columns:1fr}}
.kl-card{background:#fff;border:1px solid #D9E5E4;border-radius:14px;padding:16px}
.kl-card h2{margin:0 0 10px;font-size:17px}
.kl-field{display:block;margin-bottom:12px}.kl-field>span{display:block;font-size:13px;font-weight:500;color:#4A6766;margin-bottom:5px}
.kl-row{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.kl-search{position:relative}.kl-results{position:absolute;z-index:30;left:0;right:0;top:100%;margin-top:4px;background:#fff;border:1px solid #CFE2DF;border-radius:12px;box-shadow:0 14px 30px -12px rgba(10,60,60,.35);max-height:300px;overflow:auto}
.kl-results button{all:unset;display:flex;justify-content:space-between;gap:8px;width:100%;box-sizing:border-box;padding:9px 12px;cursor:pointer;font-size:14px}
.kl-results button:hover,.kl-results button:focus{background:#EEF8F6}.kl-results small{color:#6B8584}
.kl-chips{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px}.kl-chip{display:inline-flex;align-items:center;gap:6px;background:#E8F5F2;color:#0B5E5A;border-radius:999px;padding:5px 6px 5px 11px;font-size:13px}
.kl-chip.warn{background:#FFF5DF;color:#94610F}.kl-chip button{all:unset;cursor:pointer;width:20px;height:20px;border-radius:50%;display:grid;place-items:center;background:rgba(0,0,0,.06)}
.kl-chip button:hover{background:rgba(200,67,47,.15);color:#B03A2E}
.kl-note{font-size:12.5px;color:#6B8584;margin:4px 0 0}
.kl-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
.kl-btn{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:7px;border-radius:10px;padding:10px 16px;font-weight:500;font-size:14px;border:1px solid #CFE2DF;background:#fff;color:#0A6E6E}
.kl-btn.primary{background:linear-gradient(135deg,#0A6E6E,#0E8F84 60%,#14A89A);color:#fff;border-color:transparent;box-shadow:0 6px 16px -6px rgba(10,110,110,.55)}
.kl-btn[disabled]{opacity:.5;cursor:not-allowed}
.kl-preview{background:#EEF2F3;border-radius:12px;padding:12px;overflow:auto;max-height:640px}
.kl-paper{background:#fff;width:174mm;margin:0 auto;padding:10mm 12mm;box-shadow:0 0 0 1px #d0d5dd}
.kl input:not([type=checkbox]),.kl select,.kl textarea{width:100%;box-sizing:border-box;min-height:40px;border:1px solid #CFE2DF;border-radius:10px;padding:8px 11px;font:inherit;font-size:14px;background:#fff;color:#12302F}
.kl textarea{min-height:70px;resize:vertical}.kl input:focus,.kl select:focus,.kl textarea:focus{outline:none;border-color:#0A6E6E;box-shadow:0 0 0 3px rgba(45,212,191,.25)}
.kl-hist table{width:100%}.kl-err{color:#9B2C22;background:#FDF3F2;border:1px solid #F3CFCB;border-radius:10px;padding:10px;margin-bottom:10px;font-size:13px}
${LETTER_CSS}`;
  document.head.appendChild(s);
}

const MF=[['nama','Nama lengkap'],['nisn','NISN'],['nis','NIS'],['kelas','Kelas'],['ttl','Tempat, tanggal lahir'],['jk','Jenis kelamin'],['ayah','Nama ayah'],['ibu','Nama ibu'],['alamat','Alamat rumah']];
function studentsHtml(){
  return S.students.map(st=>{const b=S.bio[st.id];const miss=b&&!b.has_profile;return `<span class="kl-chip ${miss?'warn':''}" title="${miss?'Biodata belum diunggah Admin':''}">${E(st.name)} · ${E(st.class_name||'-')}<button type="button" aria-label="Hapus ${E(st.name)}" data-kl-rm="${E(st.id)}">×</button></span>`}).join('')||`<p class="kl-note">${KINDS[S.kind].who==='opt'?'Siswa boleh dikosongkan.':'Belum ada siswa. Ketik nama, NIS, atau kelas.'}</p>`;
}
function manualHtml(){
  const k=KINDS[S.kind];if(!k.manual)return'';
  const open=S.manualOpen||S.kind==='masuk';
  return `${S.kind==='masuk'?'':`<button type="button" class="kl-btn small" id="kl-manual" style="margin-top:8px" aria-expanded="${open}">${open?'Tutup isian manual':'Siswa tidak ada di daftar? Isi manual'}</button>`}
  ${k.paste?`<div class="kl-box"><div class="kl-head"><b style="font-size:14px">Tempel balasan WA orang tua</b><button type="button" class="kl-btn small" id="kl-copyfmt">Salin format isian</button></div><textarea id="kl-paste" aria-label="Balasan WA orang tua" placeholder="Kirim format isian ke orang tua, lalu tempel balasannya di sini."></textarea><div class="kl-actions" style="margin-top:8px"><button type="button" class="kl-btn small" id="kl-parse">Isi otomatis</button></div></div>`:''}
  ${open?`<div class="kl-box"><b style="display:block;font-size:14px;margin-bottom:8px">Isian siswa</b><div class="kl-row">${MF.map(([id,l])=>`<label class="kl-field"><span>${l}</span>${id==='jk'?`<select id="kl-m-jk">${['','Laki-laki','Perempuan'].map(o=>`<option ${o===(S.m?.jk||'')?'selected':''} value="${o}">${o||'Pilih'}</option>`).join('')}</select>`:`<input id="kl-m-${id}" value="${E(S.m?.[id]||'')}">`}</label>`).join('')}</div><button type="button" class="kl-btn small" id="kl-madd">Pakai data siswa ini</button></div>`:''}`;
}
function resultsHtml(){
  const q=S.q.trim().toLowerCase();if(!q||!S.roster)return'';
  const chosen=new Set(S.students.map(s=>s.id));
  const rows=S.roster.filter(s=>!chosen.has(s.id)&&(String(s.name).toLowerCase().includes(q)||String(s.nis||'').startsWith(q)||String(s.class_name).toLowerCase()===q)).slice(0,30);
  const cls=S.roster.filter(s=>String(s.class_name).toLowerCase()===q&&!chosen.has(s.id));
  return `<div class="kl-results" role="listbox">${cls.length>1?`<button type="button" data-kl-class="${E(cls[0].class_name)}"><b>Tambah semua siswa ${E(cls[0].class_name)}</b><small>${cls.length} siswa</small></button>`:''}${rows.map(s=>`<button type="button" role="option" data-kl-add="${E(s.id)}"><span>${E(s.name)}</span><small>${E(s.class_name)} · NIS ${E(s.nis||'-')}</small></button>`).join('')||'<button type="button" disabled><small>Tidak ditemukan</small></button>'}</div>`;
}
function previewHtml(){
  const k=KINDS[S.kind],st=S.students[0];
  if(!st&&['many','one'].includes(k.who))return '<p class="kl-note">Pratinjau muncul setelah siswa dipilih.</p>';
  const p={...payloadFor(st),number_label:draftLabel()};
  return `<div class="kl-paper ls-sheet">${body(S.kind,p)}</div>${S.kind==='pindah'?`<div class="kl-paper ls-sheet" style="margin-top:12px">${body('mutasi_ops',{...p,pindah_label:p.number_label,number_label:'dibuat otomatis (kode 024)'})}</div>`:''}`;
}
function fieldHtml(f){
  const v=fieldVal(f),id='kl-f-'+f.k,ph=f.ph?` placeholder="${E(f.ph)}"`:'';
  if(f.type==='check')return `<label class="kl-check"><input type="checkbox" id="${id}" data-kl-f="${f.k}" ${v?'checked':''}><span>${E(f.label)}</span></label>`;
  const input=f.type==='area'?`<textarea id="${id}" data-kl-f="${f.k}" rows="${f.rows||3}" maxlength="6000"${ph}>${E(v)}</textarea>`
    :f.type==='select'?`<select id="${id}" data-kl-f="${f.k}">${f.options.map(o=>`<option ${o===v?'selected':''}>${E(o)}</option>`).join('')}</select>`
    :f.type==='code'?`<select id="${id}" data-kl-f="${f.k}">${freeCodes().map(c=>`<option value="${c.code}" ${c.code===curCode()?'selected':''}>${c.code} · ${E(c.name)} (${E(c.abbr)})</option>`).join('')}</select>`
    :`<input id="${id}" data-kl-f="${f.k}" type="${f.type||'text'}" maxlength="400" value="${E(v)}"${ph}>`;
  return `<label class="kl-field"${f.half?'':' style="grid-column:1/-1"'}><span>${E(f.label)}</span>${input}</label>`;
}
function rekHtml(){
  if(!pipBank())return'';
  if(!S.students.length)return'<p class="kl-note" style="margin-bottom:12px">Pilih siswa untuk mengisi nomor rekeningnya.</p>';
  return S.students.map(st=>`<div class="kl-box" style="margin:0 0 10px"><b style="display:block;font-size:14px;margin-bottom:8px">${E(st.name)}</b><div class="kl-row">${[['no','Nomor rekening'],['akun','Account (boleh kosong)']].map(([k,l])=>`<label class="kl-field" style="margin:0"><span>${l}</span><input id="kl-r-${k}-${E(st.id)}" data-kl-rek="${k}" data-sid="${E(st.id)}" maxlength="40" autocomplete="off" value="${E(S.rek[st.id]?.[k]||'')}"></label>`).join('')}</div></div>`).join('');
}
const day=v=>v?longDate(iso(new Date(v))):'';
function opsHtml(){
  const rows=(S.history||[]).filter(l=>l.kind==='pindah'&&l.ops_status).sort((a,b)=>(a.ops_status==='selesai')-(b.ops_status==='selesai')).slice(0,40);if(!rows.length)return'';
  const wait=rows.filter(l=>l.ops_status!=='selesai').length;
  return `<div class="kl-card"><div class="kl-head"><h2>Mutasi keluar di Dapodik</h2><span class="kl-note" style="margin:0">${wait?`${wait} belum selesai`:'Semua sudah selesai'}</span></div><div class="kl-scroll"><table><thead><tr><th>Siswa</th><th>Surat pindah</th><th>Status di OPS</th><th></th></tr></thead><tbody>${rows.map(l=>`<tr><td>${E(l.payload?.nama||'-')}<br><small>${E(l.payload?.kelas||'')} · ke ${E(l.payload?.sekolah_tujuan||'-')}</small></td><td>${E(l.number_label)}</td><td><select data-kl-ops="${E(l.id)}" aria-label="Status OPS ${E(l.payload?.nama||'')}">${[['belum','Belum diajukan'],['diajukan','Sudah diajukan'],['selesai','Selesai di Dapodik']].map(([v,t])=>`<option value="${v}" ${v===l.ops_status?'selected':''}>${t}</option>`).join('')}</select><br><small>${l.ops_status==='selesai'?'Selesai '+day(l.ops_done_at):l.ops_status==='diajukan'?'Diajukan '+day(l.ops_sent_at):''}</small></td><td><button type="button" class="kl-btn small" data-kl-opswa="${E(l.id)}">Kirim WA ke OPS</button></td></tr>`).join('')}</tbody></table></div></div>`;
}
function historyRows(){
  const h=S.history;if(!h)return '<p class="kl-note"><span class="spinner"></span> Memuat riwayat…</p>';
  const q=S.hq.trim().toLowerCase(),rows=h.filter(l=>(!S.hkind||l.kind===S.hkind)&&(!q||[l.number_label,l.payload?.nama,l.payload?.kelas,l.payload?.perihal].join(' ').toLowerCase().includes(q)));
  if(!rows.length)return `<p class="kl-note">${h.length?'Tidak ada surat yang cocok.':'Belum ada surat yang diterbitkan dari CQlass.'}</p>`;
  return `<table><thead><tr><th>Nomor</th><th>Jenis</th><th>Siswa / perihal</th><th>Tanggal</th><th></th></tr></thead><tbody>${rows.slice(0,80).map(l=>`<tr><td>${E(l.number_label)}</td><td>${E(l.kind==='umum'?l.payload?.kode_nama||'Surat':kindLabel(l.kind))}</td><td>${E(l.payload?.nama||l.payload?.perihal||l.payload?.acara||l.payload?.tentang||l.payload?.judul_ba||l.payload?.tugas||l.payload?.judul||'-')} <small style="color:#6B8584">${E(l.payload?.kelas||'')}</small></td><td>${E(longDate(l.issued_on))}</td><td><button type="button" class="kl-btn small" data-kl-reprint="${E(l.id)}">${ic('printer',15)} Cetak ulang</button> <button type="button" class="kl-btn small" style="color:#B03A2E" data-kl-del="${E(l.id)}">Hapus</button></td></tr>`).join('')}</tbody></table>`;
}
function codesHtml(){
  return `<div class="kl-card"><div class="kl-head"><h2>Kode surat ${E(S.codeYear)}</h2><button type="button" class="kl-btn small" id="kl-codes" aria-expanded="${S.showCodes}">${S.showCodes?'Tutup':'Lihat & tambah kode'}</button></div>
  ${S.showCodes?`<div class="kl-scroll"><table><thead><tr><th>Kode</th><th>Jenis surat</th><th>Singkatan</th><th>Tanda tangan</th><th>Nomor berikutnya</th></tr></thead><tbody>${S.codes.map(c=>`<tr><td>${E(c.code)}</td><td>${E(c.name)}<br><small style="color:#6B8584">${E(c.note)}</small></td><td>${E(c.abbr)}</td><td>${E(c.signers)}</td><td>${E(c.code)}.${String(c.next).padStart(3,'0')}</td></tr>`).join('')}</tbody></table></div>
  <div class="kl-box"><b style="display:block;font-size:14px;margin-bottom:8px">Tambah kode baru</b><div class="kl-row"><label class="kl-field"><span>Nama surat</span><input id="kl-c-name" maxlength="80"></label><label class="kl-field"><span>Singkatan</span><input id="kl-c-abbr" maxlength="12" placeholder="mis. SKM"></label><label class="kl-field"><span>Penanda tangan</span><select id="kl-c-sign"><option>KS/WK</option><option>KS</option><option>WK</option></select></label><label class="kl-field"><span>Dipakai untuk</span><input id="kl-c-note" maxlength="160"></label></div><button type="button" class="kl-btn small" id="kl-c-add">Tambah kode</button></div>`:''}
  <p class="kl-note">Setiap kode punya urutan sendiri dan kembali ke 001 setiap tahun ajaran baru (1 Juli). KS = Kepala Sekolah, WK = Kepala Bidang Kesiswaan.</p></div>`;
}
function view(){
  const k=KINDS[S.kind],signers=S.boot?.signers?.list||[],roles=signersOf();
  const missing=S.students.filter(s=>S.bio[s.id]&&!S.bio[s.id].has_profile).length;
  const need=['many','one'].includes(k.who),count=need?S.students.length:1;
  return `<div class="kl"><h1 class="kl-title">Buat Surat</h1><p class="kl-sub">Pilih jenis surat, isi datanya, periksa pratinjau, lalu terbitkan. Nomor surat dibuat otomatis.</p>
  <div role="radiogroup" aria-label="Jenis surat">${GROUPS.map(([g,l])=>`<div class="kl-group"><b>${E(l)}</b><div class="kl-kinds">${Object.entries(KINDS).filter(([,x])=>x.group===g).map(([id,x])=>`<button type="button" role="radio" aria-checked="${id===S.kind}" class="kl-kind ${id===S.kind?'active':''}" data-kl-kind="${id}"><i>${x.code||'···'}</i>${E(x.label)}</button>`).join('')}</div></div>`).join('')}</div>
  ${S.msg?`<div class="kl-err" role="alert">${E(S.msg)}</div>`:''}
  <div class="kl-grid"><div>
   ${k.who==='none'?'':`<div class="kl-card"><h2>Siswa</h2>
    <div class="kl-search"><label class="kl-field" style="margin:0"><span>Cari nama, NIS, atau ketik nama kelas (mis. 5B Banat)</span><input id="kl-q" autocomplete="off" value="${E(S.q)}" placeholder="Ketik nama siswa"></label>${resultsHtml()}</div>
    <div class="kl-chips">${studentsHtml()}</div>
    ${missing?`<p class="kl-note">${missing} siswa ditandai kuning: biodata belum diunggah Admin, isian tempat/tanggal lahir & alamat akan berisi "-".</p>`:''}${manualHtml()}
   </div>`}
   <div class="kl-card"><h2>Detail surat</h2>${k.note?`<p class="kl-note" style="margin:0 0 10px">${E(k.note)}</p>`:''}
    <div class="kl-row"><label class="kl-field"><span>Tanggal surat</span><input type="date" id="kl-date" value="${E(S.date)}"></label>
    <label class="kl-field"><span>Nomor urut${S.next?` (berikutnya: ${S.next})`:''}</span><input type="number" min="1" max="9999" id="kl-start" value="${E(S.start)}"></label></div>
    <p class="kl-field kl-no" id="kl-label">${E(draftLabel())}</p>
    <div class="kl-row">${k.fields.filter(x=>!x.show||x.show()).map(fieldHtml).join('')}</div>
    ${rekHtml()}
    <div class="kl-row">${roles.length>1?`<label class="kl-field"><span>Ditandatangani oleh</span><select id="kl-role"><option value="KS" ${S.role==='KS'?'selected':''}>Kepala Sekolah (KS)</option><option value="WK" ${S.role==='WK'?'selected':''}>Kabid Kesiswaan (WK)</option></select></label>`:''}
    ${S.role==='WK'?`<label class="kl-field"><span>Nama Kabid Kesiswaan</span><input id="kl-wk" value="${E(S.wkName)}"></label>`:`<label class="kl-field"><span>Nama kepala sekolah</span><select id="kl-signer">${signers.map(x=>`<option value="${E(x.id)}" ${x.id===S.signerId?'selected':''}>${E(x.name)}</option>`).join('')||'<option value="">Belum ada kepala sekolah</option>'}</select></label>
    <label class="kl-field"><span>NRKS</span><input id="kl-nrks" value="${E(S.nrks)}" placeholder="NRKS kepala sekolah"></label>`}</div>
    ${S.role==='KS'?`<label class="kl-check"><input type="checkbox" id="kl-sig" ${S.useSig?'checked':''} ${signer()?.signature_url?'':'disabled'}><span>${signer()?.signature_url?'Pakai tanda tangan digital kepala sekolah':'Tanda tangan digital belum ada (diisi tanda tangan basah)'}</span></label>`:''}
    <div class="kl-actions"><button type="button" class="kl-btn primary" id="kl-issue" ${count&&!S.busy?'':'disabled'}>${ic('printer',16)} Terbitkan & cetak ${need&&S.students.length>1?S.students.length+' surat':'surat'}${S.kind==='pindah'?' + pengajuan OPS':''}</button></div>
   </div>
  </div>
  <div class="kl-card"><h2>Pratinjau ${need&&S.students.length>1?`(surat 1 dari ${S.students.length})`:''}</h2><div class="kl-preview">${previewHtml()}</div></div></div>
  <div style="margin-top:14px">${opsHtml()}
  <div class="kl-card kl-hist"><h2>Riwayat surat</h2><div class="kl-row"><label class="kl-field"><span>Cari nomor, nama, atau kelas</span><input id="kl-hq" value="${E(S.hq)}"></label><label class="kl-field"><span>Jenis surat</span><select id="kl-hkind"><option value="">Semua jenis</option>${[...Object.keys(KINDS),...Object.keys(EXTRA_LABEL)].map(id=>`<option value="${id}" ${id===S.hkind?'selected':''}>${E(kindLabel(id))}</option>`).join('')}</select></label></div><div class="kl-scroll" id="kl-hrows">${historyRows()}</div></div>
  ${codesHtml()}</div></div>`;
}

let root=null;
function draw(keepFocus){
  if(!root||!root.isConnected)return;
  const active=document.activeElement?.id,pos=document.activeElement?.selectionStart;
  const wrap=root.querySelector('.kl');if(wrap)wrap.outerHTML=view();else root.insertAdjacentHTML('beforeend',view());
  bind();fit();
  if(keepFocus&&active){const el=document.getElementById(active);if(el){el.focus();try{el.setSelectionRange(pos,pos)}catch(_){}}}
}
function fit(){const box=root.querySelector('.kl-preview');if(!box)return;for(const pp of box.querySelectorAll('.kl-paper')){pp.style.zoom='';const z=Math.min(1,(box.clientWidth-24)/pp.offsetWidth);if(z>0)pp.style.zoom=z.toFixed(3)}}
window.addEventListener('resize',()=>{if(root?.isConnected)fit()});
function refreshPreview(){const b=root.querySelector('.kl-preview');if(b)b.innerHTML=previewHtml();const l=document.getElementById('kl-label');if(l)l.textContent=draftLabel();fit()}
function bindHistory(){
  root.querySelectorAll('[data-kl-reprint]').forEach(b=>b.onclick=()=>{const l=(S.history||[]).find(x=>x.id===b.dataset.klReprint);if(!l)return;
    if(l.payload?.late_number){const pg=window.open('','_blank');if(!pg)return toast('Izinkan pop-up untuk mencetak.',true);window.cqKesLateLetters?.print([l.payload.late_number],()=>{},pg).catch(e=>toast(e.message,true));return}
    const page=window.open('','_blank');if(!page)return toast('Izinkan pop-up untuk mencetak.',true);page.opener=null;printLetters(page,[l])});
  root.querySelectorAll('[data-kl-del]').forEach(b=>b.onclick=()=>remove(b.dataset.klDel,b));
}
async function remove(id,btn){
  const l=(S.history||[]).find(x=>x.id===id);if(!l)return;
  const note=l.kind==='pindah'?' Pengajuan mutasi ke OPS-nya ikut terhapus.':l.payload?.late_number?' Surat ini juga hilang dari riwayat Keterlambatan & SP.':'';
  if(!window.confirm(`Hapus surat ${l.number_label}${l.payload?.nama?' ('+l.payload.nama+')':''}?${note}\nSurat yang dihapus tidak bisa dikembalikan.`))return;
  btn.disabled=true;
  try{await rpc('kesiswaan_letter_delete',{p_id:id});await Promise.all([loadCodes(),refreshNext(),loadHistory()]);draw();toast('Surat dihapus.')}
  catch(e){btn.disabled=false;toast(e.message,true)}
}
async function setOps(id,status){await rpc('kesiswaan_letter_ops',{p_id:id,p_status:status});await loadHistory();draw()}
function useManual(){
  const m=S.m||{};if(!String(m.nama||'').trim()){S.msg='Isi nama siswa.';return draw()}
  const id='manual-'+Date.now();
  S.bio[id]={nama:m.nama,nis:m.nis||'',nisn:m.nisn||'',ttl:m.ttl||'-',jenis_kelamin:m.jk||'',alamat:m.alamat||'',kota:'',ayah:{nama:m.ayah||''},ibu:{nama:m.ibu||''},has_profile:true};
  const st={id,manual:true,name:m.nama,class_name:m.kelas||''};
  S.students=KINDS[S.kind].who==='many'?[...S.students,st]:[st];S.msg='';S.m={};draw();
}
function bind(){
  const $=id=>document.getElementById(id),on=(id,ev,fn)=>{const el=$(id);if(el)el[ev]=fn};
  root.querySelectorAll('[data-kl-kind]').forEach(b=>b.onclick=async()=>{S.kind=b.dataset.klKind;S.msg='';const w=KINDS[S.kind].who;if(w==='none')S.students=[];else if(w!=='many')S.students=S.students.slice(0,1);S.role=signersOf()[0];await refreshNext();draw()});
  on('kl-q','oninput',()=>{S.q=$('kl-q').value;draw(true)});on('kl-q','onkeydown',e=>{if(e.key==='Escape'){S.q='';draw(true)}});
  root.querySelectorAll('[data-kl-add]').forEach(b=>b.onclick=()=>add(S.roster.filter(s=>s.id===b.dataset.klAdd)));
  root.querySelectorAll('[data-kl-class]').forEach(b=>b.onclick=()=>add(S.roster.filter(s=>s.class_name===b.dataset.klClass)));
  root.querySelectorAll('[data-kl-rm]').forEach(b=>b.onclick=()=>{S.students=S.students.filter(s=>s.id!==b.dataset.klRm);draw()});
  root.querySelectorAll('[data-kl-f]').forEach(el=>el.oninput=el.onchange=async()=>{const k=el.dataset.klF;setVal(k,el.type==='checkbox'?el.checked:el.value);
    if(k==='ops'){S.opsName=el.value;try{localStorage.setItem('cq_kes_ops',el.value)}catch(_){}}
    if(k==='pip_versi')return draw(true);
    if(k==='kode'){await refreshNext();return draw()}refreshPreview()});
  root.querySelectorAll('[data-kl-rek]').forEach(el=>el.oninput=()=>{(S.rek[el.dataset.sid]=S.rek[el.dataset.sid]||{})[el.dataset.klRek]=el.value;refreshPreview()});
  const keep=(id,key,store)=>on(id,'oninput',()=>{S[key]=$(id).value;if(store)try{localStorage.setItem(store,S[key])}catch(_){}refreshPreview()});
  keep('kl-nrks','nrks','cq_kes_nrks');keep('kl-wk','wkName','cq_kes_wk');keep('kl-start','start');
  on('kl-date','onchange',async()=>{S.date=$('kl-date').value;if(S.date)await refreshNext();draw()});
  on('kl-role','onchange',()=>{S.role=$('kl-role').value;draw()});
  on('kl-signer','onchange',()=>{S.signerId=$('kl-signer').value;draw()});
  on('kl-sig','onchange',()=>{S.useSig=$('kl-sig').checked;refreshPreview()});
  on('kl-issue','onclick',issue);
  on('kl-manual','onclick',()=>{S.manualOpen=!S.manualOpen;draw()});
  for(const [id] of MF){const el=$('kl-m-'+id);if(el)el.oninput=el.onchange=()=>{(S.m=S.m||{})[id]=el.value}}
  on('kl-madd','onclick',useManual);
  on('kl-copyfmt','onclick',async()=>{try{await navigator.clipboard.writeText(WA_FORMAT[S.kind]);toast('Format isian disalin. Tempel di WA orang tua.')}catch(_){$('kl-paste').value=WA_FORMAT[S.kind];toast('Salin teks format di kotak ini.')}});
  on('kl-parse','onclick',()=>{
    const d=parseBiodata($('kl-paste').value);if(!Object.keys(d).length){S.msg='Isian belum terbaca. Pastikan tiap baris berbentuk "Nama siswa : ...".';return draw()}
    for(const k of ['sekolah_asal','sekolah_tujuan','npsn_tujuan','alasan','pemohon'])if(d[k]&&KINDS[S.kind].fields.some(f=>f.k===k))setVal(k,d[k]);
    if(d.alamat_sekolah)setVal(S.kind==='masuk'?'alamat_asal':'alamat_tujuan',d.alamat_sekolah);
    // Siswa pindah biasanya sudah ada di CQlass: pakai biodatanya, bukan ketikan orang tua.
    const same=S.kind==='pindah'&&(S.roster||[]).filter(s=>d.nama&&s.name.toLowerCase().trim()===d.nama.toLowerCase().trim());
    if(same&&same.length===1)return add(same);
    S.m=Object.fromEntries(MF.map(([id])=>[id,d[id]||'']));S.manualOpen=true;if(d.nama)return useManual();S.msg='Nama siswa belum terbaca. Lengkapi di isian siswa.';draw()});
  root.querySelectorAll('[data-kl-ops]').forEach(el=>el.onchange=()=>setOps(el.dataset.klOps,el.value).catch(e=>{toast(e.message,true);draw()}));
  root.querySelectorAll('[data-kl-opswa]').forEach(b=>b.onclick=()=>{const l=S.history.find(x=>x.id===b.dataset.klOpswa);window.open('https://wa.me/?text='+encodeURIComponent(opsMessage(l)),'_blank','noopener');if(l.ops_status==='belum')toast('Setelah pesan terkirim, ubah status menjadi "Sudah diajukan".')});
  const hist=()=>{S.hq=$('kl-hq').value;S.hkind=$('kl-hkind').value;$('kl-hrows').innerHTML=historyRows();bindHistory()};on('kl-hq','oninput',hist);on('kl-hkind','onchange',hist);bindHistory();
  on('kl-codes','onclick',()=>{S.showCodes=!S.showCodes;draw()});
  on('kl-c-add','onclick',async()=>{try{const d=await rpc('kesiswaan_letter_code_add',{p_name:$('kl-c-name').value,p_abbr:$('kl-c-abbr').value,p_signers:$('kl-c-sign').value,p_note:$('kl-c-note').value});await loadCodes();draw();toast(`Kode ${d.code} ditambahkan. Pakai lewat jenis "Surat Lainnya".`)}catch(e){toast(e.message,true)}});
}
async function add(list){
  const many=KINDS[S.kind].who==='many';S.q='';S.students=(many?[...S.students,...list.filter(s=>!S.students.some(x=>x.id===s.id))]:list.slice(0,1)).slice(0,60);S.msg='';draw();
  try{await ensureBio(S.students.filter(s=>!s.manual));draw()}catch(e){S.msg=e.message;draw()}
}
function problem(){
  const k=KINDS[S.kind],fail=m=>m;
  if(['many','one'].includes(k.who)&&!S.students.length)return fail('Pilih siswa terlebih dahulu.');
  if(!S.date)return fail('Isi tanggal surat.');
  const f=k.fields.find(x=>x.req&&(!x.show||x.show())&&!String(x.type==='code'?curCode():fieldVal(x)).trim());if(f)return `Isi "${f.label}".`;
  if(pipBank()){const x=S.students.find(s=>!String(S.rek[s.id]?.no||'').trim());if(x)return `Isi nomor rekening ${x.name}.`}
  const v=S.vals[S.kind]||{};
  if(S.kind==='dispensasi'&&v.date_to&&v.date_to<v.date_from)return 'Tanggal "sampai" harus sama atau setelah tanggal dispensasi.';
  if(S.kind==='tugas'&&v.tgl_akhir&&v.tgl_akhir<v.tgl)return 'Tanggal "sampai" harus sama atau setelah tanggal tugas.';
  if(S.role==='KS'?!signer():!S.wkName.trim())return 'Pilih penanda tangan.';
  return '';
}
async function issue(){
  S.msg=problem();if(S.msg)return draw();
  const page=window.open('','_blank');if(page){page.opener=null;page.document.body.textContent='Menerbitkan surat…'}
  S.busy=true;draw();
  try{
    await ensureBio(S.students.filter(s=>!s.manual));
    const start=parseInt(S.start,10),list=S.students.length?S.students:[null];
    const d=await rpc('kesiswaan_letter_issue',{p_kind:S.kind,p_date:S.date,p_items:list.map(st=>({student_id:st&&!st.manual?st.id:null,payload:payloadFor(st)})),p_start:Number.isFinite(start)?start:null,p_code:curCode()||null,p_signer:S.role});
    if(page)printLetters(page,d.letters);
    try{await rpc('kesiswaan_letter_printed',{p_ids:d.letters.map(l=>l.id)})}catch(_){}
    const main=d.letters.filter(l=>l.kind===S.kind);
    toast(`${main.length} surat terbit: ${main[0].number_label}${main.length>1?' s.d. '+main.at(-1).number_label:''}.${S.kind==='pindah'?' Pengajuan ke OPS ikut dibuat.':''}`);
    S.students=[];S.vals[S.kind]={};S.rek={};S.history=null;await Promise.all([loadCodes(),refreshNext(),loadHistory()]);
  }catch(e){if(page)page.close();S.msg=e.message}
  S.busy=false;draw();
}
async function loadHistory(){try{const d=await rpc('kesiswaan_letter_list',{p_limit:500});S.history=d.letters||[]}catch(e){S.history=[]}}

window.renderKesiswaanLetters=async function(content){
  if(!content)return;css();root=content;S.date=S.date||iso();S.msg='';
  try{S.wkName=localStorage.getItem('cq_kes_wk')||S.wkName;S.opsName=localStorage.getItem('cq_kes_ops')||'';}catch(_){}
  try{S.nrks=S.nrks||localStorage.getItem('cq_kes_nrks')||'21023L0010266221229613'}catch(_){S.nrks='21023L0010266221229613'}
  content.innerHTML='<div class="kl"><div class="kl-card"><span class="spinner"></span> Menyiapkan surat…</div></div>';
  try{
    const [boot,roster]=await Promise.all([S.boot?Promise.resolve(S.boot):cover('cover_bootstrap'),S.roster?Promise.resolve({students:S.roster}):rpc('kesiswaan_roster',{})]);
    S.boot=boot;S.roster=roster.students||[];
    if(!S.signerId)S.signerId=boot.signers?.current_id||boot.signers?.list?.[0]?.id||'';
    await loadCodes();await Promise.all([refreshNext(),loadHistory()]);
    if(!root.isConnected)return;
    root.innerHTML='';draw();
  }catch(e){content.innerHTML=`<div class="kl"><div class="kl-err">${E(e.message)}</div></div>`}
};
window.__cqKesLetterBody=body;window.__cqKesParseBiodata=parseBiodata;window.__cqKesLetterKinds=KINDS;window.__cqKesPrintLetters=printLetters;
})();
