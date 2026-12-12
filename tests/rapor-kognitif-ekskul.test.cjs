// Rapor kognitif tanpa titik di akhir TP + keterangan ekskul bernarasi. Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="x"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
w.eval(fs.readFileSync('cq-scoring.js','utf8'));w.eval(fs.readFileSync('semester-report-print.js','utf8'));const I=w.__cqSemesterInternals;
assert.equal(I.noDot('Mampu memahami pecahan.'),'Mampu memahami pecahan');assert.equal(I.noDot('Mampu membaca diagram. '),'Mampu membaca diagram');assert.equal(I.noDot(''),'');
// Narasi ekskul: predikat + kemampuan; catatan pembina dipakai bila ada; nama gabungan = narasi umum.
assert.equal(I.ekskulNarasi({name:'Sepak Bola'},'B','id'),'Baik, menguasai teknik dasar _dribbling_ dan _passing_ serta mampu bekerja sama dalam tim.');
assert.equal(I.ekskulNarasi({name:'Pramuka'},'B','id'),'Baik, aktif mengikuti kegiatan kepramukaan dengan disiplin, mandiri dan mampu bekerja sama dalam regu.');
assert.match(I.ekskulNarasi({name:'Taekwondo'},'A','id'),/^Sangat baik, menguasai teknik dasar pukulan/);
assert.match(I.ekskulNarasi({name:'Robotic'},'C','id'),/^Cukup, mulai mampu merakit/);
assert.match(I.ekskulNarasi({name:'Futsal & Bola Basket'},'B','id'),/^Baik, aktif dan tekun/);
assert.match(I.ekskulNarasi({name:'English Club'},'A','en'),/^Excellent, able to communicate in simple English/);
assert.equal(I.ekskulNarasi({name:'Archery',remarks:'Tepat sasaran.'},'A','id'),'Tepat sasaran.');
assert.equal(I.ekskulNarasi({name:'Archery'},'','id'),'');
// Halaman: TP tanpa titik, ekskul bernarasi dengan kata asing miring.
const subs=[{id:'m',name:'Matematika',objectives:[{description:'Mampu memahami pecahan.'},{description:'Mampu mengukur sudut.'}]}];
const r={student:{id:'s',name:'Budi'},class:{name:'4A',grade_level:4},semester_no:1,academic_year:'2026/2027',attendance:{},points:{},
 semester_print:{subjects:subs,class:{grade_level:4},student:{academic:{m:{final:88,tp:[92,70],tasks:[90],wwp:90,asas:90}},entry:{data:{}},ekskul:[{name:'Pramuka',rating:'B'},{name:'Sepak Bola',rating:'A',external:true,institution:'SSB Depok'}]}}};
d.getElementById('x').innerHTML=w.cqSemesterPagesHtml(r,{lang:'id'});
const intraTxt=[...d.querySelectorAll('.srp-page[data-rsec="intra"]')].map(p=>p.textContent).join(' ');
assert(fs.readFileSync('semester-report-print.js','utf8').includes('.srp-page[data-rsec="intra"] .srp-t tbody td:nth-child(2){text-align:justify'),'TP kognitif rata kanan-kiri');
assert(intraTxt.includes('Mampu memahami pecahan')&&!intraTxt.includes('pecahan.')&&!intraTxt.includes('sudut.'),'TP tanpa titik');
const eksRow=[...d.querySelectorAll('tr')].find(tr=>tr.textContent.includes('Sepak Bola'));
assert(eksRow.innerHTML.includes('<i>dribbling</i>'),'kata asing miring');assert.match(eksRow.textContent,/Sangat baik, menguasai teknik dasar dribbling dan passing serta mampu bekerja sama dalam tim\. \(luar sekolah: SSB Depok\)/);
assert.match([...d.querySelectorAll('tr')].find(tr=>/^\s*1\s*Pramuka/.test(tr.textContent)).textContent,/Baik, aktif mengikuti kegiatan kepramukaan/);
// Capaian Kompetensi memakai nama panggilan; bila kosong, nama lengkap.
const cap=html=>{d.getElementById('x').innerHTML=html;return [...d.querySelectorAll('*')].map(e=>e.childElementCount?'':e.textContent).find(t=>/^Ananda /.test(t))||''};
r.semester_print.subjects=[{id:'m',name:'Matematika',objectives:[{description:'Mampu memahami pecahan.'},{description:'Mampu mengukur sudut.'}]}];
assert.match(cap(w.cqSemesterPagesHtml(r,{lang:'id'})),/^Ananda Budi /,'tanpa panggilan: nama lengkap');
r.semester_print.student.nickname='Ubay';r.student.name='Muhammad Zubair';
const c2=cap(w.cqSemesterPagesHtml(r,{lang:'id'}));assert.match(c2,/^Ananda Ubay /,c2);
r.semester_print.student.nickname='';assert.match(cap(w.cqSemesterPagesHtml(r,{lang:'id'})),/^Ananda Muhammad Zubair /);
console.log('PASS rapor kognitif rata kanan-kiri, tanpa titik TP + ekskul bernarasi + capaian pakai nama panggilan (predikat + kemampuan, catatan pembina, nama gabungan, EN, miring).');
dom.window.close();
