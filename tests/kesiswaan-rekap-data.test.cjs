const {test}=require('node:test'),assert=require('node:assert/strict');
const {aggregate}=require('../kesiswaan-rekap-data.js');
const filter={from:'2026-12-01',to:'2026-12-20',classId:''};
const row=(v={})=>({date:'2026-12-03',class_id:'a',class_name:'1A',student_id:'s1',student_name:'Siswa Uji',...v});
const data=()=>({complete:true,classes:[{id:'a',name:'1A'},{id:'b',name:'1B'}],roster:[row(),row({student_id:'s2'}),row({class_id:'b',student_id:'s3'})],attendance:[row({status:'hadir'}),row({status:'late',student_id:'s2'}),row({status:'unexcused'}),row({status:'unknown'}),row({date:'2026-11-30',status:'hadir'})],attendance_days:[],violations:[row({violation_name:'Telat',points:2,note:'Jam 07:05; Alasan: hujan'}),row({violation_name:'Telat',points:2,note:'Tidak ada waktu'}),row({violation_name:'Telat',note:'Alasan: 07:14'}),row({violation_name:'Kerapihan',points:1})],rewards:[row({reward_name:'Disiplin',points:3}),row({reward_name:'Disiplin',points:3})],cases:[row({category:'Konflik'})],affairs:[row({record_type:'dukungan'}),row({record_type:'masalah_kelas'})]});
test('complete snapshot, correct attendance partition, dates, empty classes and counts',()=>{const r=aggregate(data(),filter);assert.deepEqual(r.kehadiran[0],{kelas:'1A',siswa:2,hari:1,total:4,hadir:1,sakit:0,izin:0,terlambat:1,alfa:1,lainnya:1});assert.equal(r.kehadiran[1].total,0);assert.equal(r.pelanggaran_kelas[0].total,4);assert.equal(r.reward_kelas[0].siswa_penerima,1);assert.equal(r.telat_kelas[0].kejadian,3);assert.equal(r.telat_siswa[0].n,3);assert.equal(r.telat_jam_ringkas.jam_diketahui,1);assert.equal(r.telat_jam_menit[0].jam,'07:00');assert.equal(r.laporan_kelas[0].dukungan,1);assert.equal(r.laporan_kelas[0].catatan_walas,1);assert.equal(r.laporan_kelas[0].masalah_kelas,1);});
test('class isolation and incomplete data rejected; no date or class mutation',()=>{const d=data(),before=JSON.stringify(d);const r=aggregate(d,{...filter,classId:'b'});assert.equal(r.kehadiran.length,1);assert.equal(r.pelanggaran_kelas[0].total,0);assert.equal(r.telat_siswa.length,0);assert.equal(JSON.stringify(d),before);assert.throws(()=>aggregate({...d,complete:false},filter),/belum lengkap/);});
test('counts beyond API page size and deterministic highest first',()=>{const d=data();d.rewards=Array.from({length:10101},(_,i)=>row({reward_name:i===0?'A':'B',points:1}));const r=aggregate(d,filter);assert.equal(r.reward_kelas[0].total,10101);assert.equal(r.reward_jenis[0].jenis,'B');assert.equal(r.reward_jenis[0].n,10100);});
test('ranking UI, Excel report types on correct sheet, and session/dirty-filter protection',async()=>{
 const fs=require('node:fs'),{JSDOM}=require('jsdom'),ExcelJS=require('exceljs');
 const dom=new JSDOM('<div id="content"></div>',{url:'https://example.invalid',runScripts:'outside-only'}),w=dom.window;
 let token='session-a',fetches=0,exported=null,downloads=0;
 w.currentUser={role:'kesiswaan'};w.getAuthToken=()=>token;w.jakartaTodayISO=()=>filter.to;w.SUPABASE_URL='https://example.invalid';w.SUPABASE_PUBLISHABLE_KEY='public';
 w.fetch=async(url,opts)=>{fetches++;assert.match(url,/student-affairs-center$/);assert.equal(JSON.parse(opts.body).action,'report_export');return {ok:true,text:async()=>JSON.stringify(data())}};
 w.ExcelJS={Workbook:class extends ExcelJS.Workbook{constructor(){super();exported=this}}};
 w.URL.createObjectURL=()=>{downloads++;return 'blob:test'};w.URL.revokeObjectURL=()=>{};w.HTMLAnchorElement.prototype.click=()=>{};
 for(const path of ['kesiswaan-report-workbook.js','kesiswaan-rekap-data.js','kesiswaan-super-report.js'])w.eval(fs.readFileSync(path,'utf8'));
 const wait=()=>new Promise(r=>setTimeout(r,15)),q=s=>w.document.querySelector(s);
 try{
  w.renderKesiswaanSuperReport();await wait();q('[data-tab="peringkat"]').click();assert.match(q('#ksr2-body').textContent,/Kehadiran per Kelas/);assert.equal(fetches,1);
  q('[data-rk="telat"]').click();assert.match(q('#ksr2-body').textContent,/Jam diketahui pada 1 dari 3/);
  q('[data-rk-xls]').click();for(let i=0;i<100&&!downloads;i++)await wait();assert.equal(downloads,1);assert.equal(exported.worksheets.length,11);
  const report=exported.getWorksheet('Laporan Guru'),jam=exported.getWorksheet('Jam Terlambat');assert.ok(report.getSheetValues().flat().includes('Jenis laporan terbanyak'));assert.ok(!jam.getSheetValues().flat().includes('Jenis laporan terbanyak'));
  q('#ksr2-from').value='2026-12-02';q('#ksr2-from').dispatchEvent(new w.Event('change'));assert.equal(q('[data-rk-xls]'),null);assert.ok(q('#ksr2-excel').disabled);
  q('#ksr2-apply').click();await wait();q('[data-rk="telat"]').click();token='session-b';q('[data-rk-xls]').click();await wait();assert.equal(downloads,1);w.renderKesiswaanSuperReport();assert.equal(q('[data-rk-xls]'),null);await wait();
 }finally{dom.window.close()}
});
