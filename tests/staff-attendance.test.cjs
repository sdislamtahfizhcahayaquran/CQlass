// Absensi karyawan lewat HP: aturan status harian di edge function + uji halaman absen.html mode pratinjau.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {stripTypeScriptTypes}=require('node:module');
const src=fs.readFileSync('supabase/functions/staff-attendance/index.ts','utf8');
const pick=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b));
const code=[
  pick('const txt =','function serviceKey'),
  pick('function jakarta(','// ---------- Akun'),
  'var DEFAULT_HOURS='+JSON.stringify({1:{on:true,in:'07:00',out:'16:00'},2:{on:true,in:'07:00',out:'16:00'},3:{on:true,in:'07:00',out:'16:00'},4:{on:true,in:'07:00',out:'16:00'},5:{on:true,in:'07:00',out:'16:00'},6:{on:false,in:'07:30',out:'12:00'},7:{on:false,in:'07:00',out:'12:00'}})+';var TZ="Asia/Jakarta";const LEAVE_KINDS=["izin","sakit","cuti","dinas"];',
  pick('function dayRule(','async function recordsFor('),
  pick('function summarize(','async function leaveSubmit('),
  pick('function eligibility(','// ---------- Aturan'),
].join('\n');
const c={Intl,Date,Math,Number,String,JSON};vm.createContext(c);vm.runInContext(stripTypeScriptTypes(code),c);
const settings={work_hours:JSON.parse(JSON.stringify(c.DEFAULT_HOURS)),late_tolerance_min:0,excluded_account_ids:[],rollout:'admin'};
const cal={overrides:new Map(),holidays:new Map([['2026-12-25',{title:'Libur Natal'}]])};
const at=(d,t)=>({recorded_at:new Date(`${d}T${t}:00+07:00`).toISOString()});
const now={date:'2026-12-17',seconds:10*3600};

// Senin-Jumat kerja, Sabtu-Ahad libur, libur kaldik, override menang
assert.equal(c.dayRule('2026-12-14',settings,cal).work,true);
assert.equal(c.dayRule('2026-12-19',settings,cal).work,false);
assert.equal(c.dayRule('2026-12-25',settings,cal).title,'Libur Natal');
cal.overrides.set('2026-12-25',{is_workday:true,title:'Tetap masuk'});
assert.equal(c.dayRule('2026-12-25',settings,cal).work,true);cal.overrides.clear();
const r=c.dayRule('2026-12-16',settings,cal);
// tepat waktu, terlambat, pulang cepat, lupa pulang
let d=c.computeDay('2026-12-16',r,{masuk:at('2026-12-16','06:55'),pulang:at('2026-12-16','16:05')},null,settings,now,'2026-12-01');
assert.equal(d.code,'hadir');assert.equal(d.masuk,'06:55');assert.equal(d.early_min,0);
d=c.computeDay('2026-12-16',r,{masuk:at('2026-12-16','07:12'),pulang:at('2026-12-16','15:30')},null,settings,now,'2026-12-01');
assert.equal(d.code,'terlambat');assert.equal(d.late_min,12);assert.equal(d.early_min,30);
d=c.computeDay('2026-12-16',r,{masuk:at('2026-12-16','07:00')},null,settings,now,'2026-12-01');
assert.equal(d.code,'hadir');assert.equal(d.no_pulang,true);
settings.late_tolerance_min=10;assert.equal(c.computeDay('2026-12-16',r,{masuk:at('2026-12-16','07:08')},null,settings,now,'2026-12-01').code,'hadir');settings.late_tolerance_min=0;
// izin disetujui, alfa, belum berlaku, belum absen hari ini, libur
assert.equal(c.computeDay('2026-12-16',r,null,{id:'l',kind:'sakit'},settings,now,'2026-12-01').code,'sakit');
assert.equal(c.computeDay('2026-12-16',r,null,null,settings,now,'2026-12-01').code,'alfa');
assert.equal(c.computeDay('2026-12-16',r,null,null,settings,now,null).code,'belum_berlaku');
assert.equal(c.computeDay('2026-12-17',c.dayRule('2026-12-17',settings,cal),null,null,settings,now,'2026-12-01').code,'belum_absen');
assert.equal(c.computeDay('2026-12-19',c.dayRule('2026-12-19',settings,cal),null,null,settings,now,'2026-12-01').code,'libur');
assert.equal(c.computeDay('2026-12-19',c.dayRule('2026-12-19',settings,cal),{masuk:at('2026-12-19','08:00')},null,settings,now,'2026-12-01').code,'hadir_libur');
const s=c.summarize([{work:true,code:'hadir',late_min:0},{work:true,code:'terlambat',late_min:12,early_min:30},{work:true,code:'sakit'},{work:true,code:'alfa'},{work:false,code:'libur'}]);
assert.deepEqual([s.hari_kerja,s.hadir,s.terlambat,s.menit_terlambat,s.sakit,s.alfa,s.pulang_cepat],[4,2,1,12,1,1,1]);
// jarak dan jam WIB
assert.ok(Math.abs(c.distanceM(-6.4,106.8,-6.4,106.8009)-99.4)<1);
assert.equal(c.jakarta(new Date('2026-12-16T23:30:00Z')).date,'2026-12-17');
assert.equal(c.jakarta(new Date('2026-12-16T23:30:00Z')).time,'06:30');
// siapa yang wajib absen
assert.equal(c.eligibility({id:'a',roles:['guru'],canManage:false},settings).ok,false);
assert.equal(c.eligibility({id:'a',roles:['hrd'],canManage:true},settings).ok,true);
assert.equal(c.eligibility({id:'a',roles:['yayasan','admin'],canManage:true},settings).ok,false);
assert.equal(c.eligibility({id:'a',roles:['guru'],canManage:false},{...settings,rollout:'all'}).ok,true);
assert.equal(c.eligibility({id:'a',roles:['guru'],canManage:false},{...settings,rollout:'all',excluded_account_ids:['a']}).ok,false);
// rute: staf tidak bisa membuka rekap, rekap tidak bisa mengubah pengaturan
assert.ok(src.indexOf('if (!me.canManage) return json')<src.indexOf('action === "month"'));
assert.ok(src.indexOf('if (!me.canSettings) return json')<src.indexOf('action === "settings_save"'));
assert.ok(src.indexOf('if (!me.canSettings) return json')<src.indexOf('action === "manual"'));

// ---- halaman absen.html mode pratinjau ----
const {JSDOM}=require('jsdom');
const html=fs.readFileSync('absen.html','utf8').replace(/<script src="absen\.js[^"]*"><\/script>/,'');
const dom=new JSDOM(html,{url:'https://example.test/absen.html?demo=1',runScripts:'outside-only',pretendToBeVisual:true});
const w=dom.window,errors=[];
w.addEventListener('error',e=>errors.push(e.error||e.message));
const ctx=new Proxy({},{get:(t,k)=>k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
w.HTMLCanvasElement.prototype.getContext=()=>ctx;w.HTMLCanvasElement.prototype.toDataURL=()=>'data:image/jpeg;base64,/9j/AA==';
w.confirm=()=>true;w.prompt=()=>'';w.scrollTo=()=>{};w.URL.createObjectURL=()=>'blob:x';w.URL.revokeObjectURL=()=>{};
w.ExcelJS=require('exceljs');
let saved=null;w.HTMLAnchorElement.prototype.click=function(){saved=this.download;};
w.eval(fs.readFileSync('absen.js','utf8'));
const tick=(ms=30)=>new Promise(r=>setTimeout(r,ms));
const $=s=>w.document.querySelector(s),click=s=>{const el=typeof s==='string'?$(s):s;assert.ok(el,'tidak ada '+s);el.click();};
(async()=>{
  await tick();
  assert.match($('#app').textContent,/Absensi Karyawan/);assert.match($('#app').textContent,/Pratinjau/);
  assert.equal(/[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u.test(fs.readFileSync('absen.js','utf8')+html),false,'tanpa emoji');
  // absen masuk
  click('#sa-in');await tick(900);
  click('#sa-snap');await tick();assert.equal($('#sa-send').disabled,false);
  click('#sa-send');await tick(80);
  assert.match($('#sa-main').textContent,/Masuk/);assert.equal($('#sa-in').disabled,true);
  // riwayat, izin
  click('[data-tab="riwayat"]');await tick();assert.ok(w.document.querySelectorAll('.sa-day').length>=28);
  click('[data-tab="izin"]');await tick();
  $('#ln').value='Keperluan keluarga';$('#sa-lv').dispatchEvent(new w.Event('submit',{cancelable:true}));await tick(60);
  assert.match($('#sa-main').textContent,/Menunggu/);
  // kelola
  click('[data-tab="kelola"]');await tick();assert.ok(w.document.querySelectorAll('#sa-k .sa-item').length>=10);
  click('[data-m="bulan"]');await tick();assert.ok(w.document.querySelectorAll('.sa-tbl tbody tr').length>=10);
  click('#kx');await tick(1500);assert.match(saved||'',/^Rekap Absensi Karyawan .+\.xlsx$/);
  click('[data-m="setuju"]');await tick();click('[data-lv][data-d="approved"]');await tick(60);assert.match($('#sa-k').textContent,/Disetujui/);
  click('[data-m="atur"]');await tick();assert.ok($('#save'));click('#save');await tick(60);
  assert.deepEqual(errors,[]);
  console.log('PASS: status harian (hadir, terlambat, toleransi, pulang awal, lupa pulang, izin, alfa, libur, override); siapa wajib absen; akses rekap dan pengaturan; pratinjau absen, riwayat, izin, kelola, Excel.');
})().catch(e=>{console.error(e);process.exitCode=1;});
