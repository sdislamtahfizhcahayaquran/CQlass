// Sikap A: butir "Menghadiri majelis ilmu bersama orang tua" (tauhid_8) dihapus dari input walas dan rapor.
// Nilai lama di database dibiarkan, tetapi tidak ditampilkan lagi. Tanpa request ke produksi.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const store=new Map();const w={document:{getElementById:id=>store.get(id)||null,createElement:()=>({}),head:{appendChild:el=>{if(el.id)store.set(el.id,el)}}}};w.window=w;
const ctx=vm.createContext({...w,Intl,Date,Number,String,Math,Array,Object,Map,Set,Error,RegExp,JSON});
vm.runInContext(fs.readFileSync('semester-report-print.js','utf8'),ctx);
const C=w.CQ_SEMESTER_CATALOG;assert(C,'catalog loaded');
const A=C.SIKAP.find(s=>s.code==='A');const keys=JSON.parse(JSON.stringify(A.items.map(i=>i[0])));
assert.deepEqual(keys,['tauhid_1','tauhid_2','tauhid_3','tauhid_4','tauhid_5','tauhid_6','tauhid_7'],'Sikap A has 7 items');
assert(!JSON.stringify(C.SIKAP).includes('majelis ilmu'),'item text removed');
assert(!fs.readFileSync('semester-report-print.js','utf8').includes('tauhid_8'));
console.log('PASS Sikap A: "Menghadiri majelis ilmu bersama orang tua" removed from walas input and rapor.');
