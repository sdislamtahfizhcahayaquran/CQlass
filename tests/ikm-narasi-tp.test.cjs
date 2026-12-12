// Narasi Rapor IKM memakai nilai TP saja (bukan gabungan Tugas/WWP/ASAS). Halaman Intrakurikuler tetap gabungan.
// Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="x"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
w.eval(fs.readFileSync('cq-scoring.js','utf8'));w.eval(fs.readFileSync('semester-report-print.js','utf8'));
const subs=[{id:'m',name:'Matematika',objectives:[{description:'Mampu memahami pecahan'},{description:'Mampu mengukur sudut'},{description:'Mampu membaca diagram'}]}];
// TP1 92 (TP saja: A; gabungan: 6+27.6+12+24 = 69.6 -> C), TP2 80 (C), TP3 85 (B).
const acad={m:{tp:[92,80,85],tasks:[60],wwp:60,asas:60,final:77}};
const r={student:{id:'s',name:'Budi'},class:{name:'4A',grade_level:4},semester_no:1,academic_year:'2026/2027',attendance:{},points:{},semester_print:{subjects:subs,class:{grade_level:4},student:{academic:acad,entry:{data:{}},ekskul:[]}}};
const I=w.__cqSemesterInternals,ctx={lang:'id',student:{name:'Budi'},subjects:subs,academic:acad};
const ev=I.ikmEval(ctx,['mtk']);
assert.equal(ev.hi.v,92,'highest TP by TP score');assert.equal(ev.lo.v,80,'lowest TP by TP score');
const text=I.capaian(ctx,ev);
assert(text.startsWith('Ananda Budi sangat baik dalam memahami pecahan'),text);
assert(text.includes('dan cukup baik dalam mengukur sudut'),text);
// TP yang belum dinilai dilewati; tidak perlu menunggu WWP/ASAS.
const part={m:{tp:[88,null,95],tasks:[],wwp:null,asas:null,final:null}};
const ev2=I.ikmEval({...ctx,academic:part},['mtk']);
assert.equal(ev2.hi.v,95);assert.equal(ev2.lo.v,88);
// Halaman Intrakurikuler (rapor kognitif): huruf per TP juga dari nilai TP saja: TP1 = A, tanpa titik di akhir TP.
d.getElementById('x').innerHTML=w.cqSemesterPagesHtml(r,{lang:'id'});
const intra=[...d.querySelectorAll('.srp-page[data-rsec="intra"] tr')].find(tr=>tr.textContent.includes('Mampu memahami pecahan'));
const on=[...intra.querySelectorAll('td.c')].findIndex(td=>td.querySelector('.srp-box.on'));
assert.equal(['A','B','C','D'][on],'A','intrakurikuler letter from TP only');assert(!/\.\s*$/.test(intra.querySelector('td:nth-child(2)')?.textContent||intra.textContent.split('\n')[0]),'TP tanpa titik');
// Halaman IKM memuat narasi TP saja.
assert(d.querySelector('.srp-page[data-rsec="ikm"]').textContent.includes('Ananda Budi sangat baik dalam memahami pecahan'));
// Cek Deskripsi Rapor (guru) memakai aturan yang sama.
const g=fs.readFileSync('guru-nilai-tools.js','utf8');
assert(g.includes("tpOnly.forEach((v,i)=>{if(v==null)return;if(!hi||v>hi.v)hi={v,i};if(!lo||v<lo.v)lo={v,i}});"));
dom.window.close();
console.log('PASS IKM narasi: TP tertinggi/terendah dan hurufnya dari nilai TP saja; Intrakurikuler juga dari nilai TP; Cek Deskripsi Rapor sama.');
