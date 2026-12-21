const vm=require('vm'),fs=require('fs'),assert=require('assert');
const source=fs.readFileSync(require('path').join(__dirname,'../teacher-input-monitor.js'),'utf8').replace('window.renderCqInputMonitor=render;','window.renderCqInputMonitor=render;window._test={count,total,groupCounts,trendCounts,statusCounts,bars,statusChart,excel,excelDate,setView,options,periodKey};');
const saved={sheets:[],requests:[]};
function wsMock(name){const sheet={name,cells:{},rows:{},data:[]};saved.sheets.push(sheet);return {columns:[],mergeCells(){},getCell(r,c){return sheet.cells[r+','+c]??={}},getRow(i){return sheet.rows[i]??={}},addRow(vals){sheet.data.push(vals)},eachRow(fn){for(const vals of sheet.data)fn({eachCell(o,f){for(const v of vals)f({value:v})}},5)}}}
const document={readyState:'loading',addEventListener(){},getElementById(){return null},createElement(){return {}},head:{appendChild(){}}};
const records=[{source:'pjbl_logs',label:'Log PjBL',bidang:'Akademik',status:'ok',count:10,new_count:5,date_basis:'created_at',actor_basis:'guru terkait',known_actor:5},{source:'other',label:'Laporan',bidang:'Kegiatan',status:'ok',count:0},{source:'notimestamp',label:'Arsip',bidang:'Akademik',status:'no_timestamp'}];
const details=[{tanggal:'2026-12-01',kelas:'1A',guru_terkait:'Guru A',asal:'CQlass',jumlah:4,dibuat:3},{tanggal:'2026-12-01',kelas:'1B',guru_terkait:'Guru B',asal:'CQlass',jumlah:2,dibuat:1},{tanggal:'2026-12-08',kelas:'1A',guru_terkait:'Guru A',asal:'CQlass',jumlah:4,dibuat:1}];
const ctx={window:{CQ_LEGGER:{download:async(filename,models,extra)=>{saved.filename=filename;saved.sheets=[];await extra({addWorksheet:wsMock})}}},document,currentUser:{role:'pimpinan'},getAuthToken:()=> 'test-token',SUPABASE_URL:'https://example.invalid',SUPABASE_PUBLISHABLE_KEY:'test',fetch:async(_url,opts)=>{const p=JSON.parse(opts.body);saved.requests.push(p);return {ok:true,json:async()=>({success:true,scope:'management',from:p.p_from,to:p.p_to,checked_at:'2026-12-22T05:00:00Z',rows:p.p_source?[{...records[0],details,schedule_status:'ok',schedule:[{tahun:'2026/2027',semester_no:1,kelas:'1A',week_no:1,date_text:'20 Juli',phase:'Pengenalan',is_school_agenda:false,has_log:true,has_activity:true,has_photo:false}]}]:records})}},alert(msg){throw Error(msg)},Date,Intl,console};
vm.createContext(ctx);vm.runInContext(source,ctx);const t=ctx.window._test;
function plain(x){return JSON.parse(JSON.stringify(x))}
assert.deepEqual(plain(t.groupCounts(records.filter(x=>x.status==='ok'),r=>r.bidang,'count')),[{label:'Akademik',value:10},{label:'Kegiatan',value:0}]);
assert.deepEqual(plain(t.statusCounts(records).map(x=>x.value)),[1,1,1]);
assert.equal(t.periodKey('2026-12-01','week'),'2026-11-30');assert.equal(t.periodKey('2026-12-01','month'),'2026-12');
assert.deepEqual(plain(t.trendCounts(details,'day','2026-12-01','2026-12-08',true).map(x=>x.value)),[6,0,0,0,0,0,0,4]);
assert.deepEqual(plain(t.trendCounts(details,'week','2026-12-01','2026-12-08',true).map(x=>x.value)),[6,4]);
assert.deepEqual(plain(t.trendCounts(details,'month','2026-12-01','2026-12-31',true).map(x=>x.value)),[10]);
assert.equal(t.trendCounts(details,'day','2026-12-01','2026-12-08',false).length,2);
assert(t.bars('X','Y',[{label:'<img>',value:2}]).includes('&lt;img&gt;'));
assert(t.statusChart(records).includes('Belum terverifikasi'));
assert(t.options(['A','B','A','<x>'],'Semua').includes('&lt;x&gt;'));
(async()=>{const btn={disabled:false,textContent:'Unduh'};await t.excel(btn,'rekap.xlsx','Rekap',['Tanggal','Jumlah'],[[t.excelDate('2026-12-01'),10]],'Periode',[{name:'Data grafik',headers:['Jenis','Jumlah'],rows:[['Log PjBL',10]]}]);assert.equal(saved.filename,'rekap.xlsx');assert.equal(saved.sheets.length,2);assert.equal(saved.sheets[0].data[0][1],10);assert(saved.sheets[0].data[0][0] instanceof Date);assert.equal(saved.sheets[1].data[0][1],10);assert.equal(btn.disabled,false);console.log('PASS: aggregation, zero vs unknown, day/week/month grouping and partial data, escaping, multi-sheet export');})().catch(e=>{console.error(e);process.exit(1)});

