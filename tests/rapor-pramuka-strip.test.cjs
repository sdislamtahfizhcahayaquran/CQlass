// 6 Banat tanpa Pramuka (2026/2027 Semester 1): tercetak "-", bukan "belum lengkap". Kelas lain tetap. Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="x"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
w.eval(fs.readFileSync('cq-scoring.js','utf8'));w.eval(fs.readFileSync('semester-report-print.js','utf8'));
const row=(name,ekskul=[],sem=1,year='2026/2027',lang='id')=>{const r={student:{id:'s',name:'A'},class:{name,grade_level:6},semester_no:sem,academic_year:year,attendance:{},points:{},semester_print:{subjects:[],class:{grade_level:6},student:{academic:{},entry:{data:{}},ekskul}}};
 d.getElementById('x').innerHTML=w.cqSemesterPagesHtml(r,{lang});const tr=[...d.querySelectorAll('tr')].find(t=>/Pramuka/.test(t.cells[1]?.textContent||''));return{p:tr.cells[2].textContent,k:tr.cells[3].textContent,miss:!!tr.querySelector('.srp-miss')}};
assert.deepEqual(row('6 Banat'),{p:'-',k:'-',miss:false});
assert.deepEqual(row('6 Banat',[],1,'2026/2027','en'),{p:'-',k:'-',miss:false});
assert.equal(row('6 Banat',[{name:'Pramuka',rating:'B'}]).p,'B','nilai yang diisi tetap tercetak');
for(const c of ['6 Banin','1A Banat','5A Banat'])assert.equal(row(c).miss,true,c+' tidak berubah');
assert.equal(row('6 Banat',[],2).miss,true,'semester 2 tidak ikut');assert.equal(row('6 Banat',[],1,'2027/2028').miss,true,'tahun lain tidak ikut');
console.log('PASS strip Pramuka 6 Banat');
