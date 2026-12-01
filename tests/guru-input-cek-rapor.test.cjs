// Halaman input nilai guru: kolom Nilai Murni + Nilai Rapor dan peringatan "Cek Rapor" yang berubah saat mengetik. Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,''),{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window;w.document.getElementById('content').innerHTML='<div id="academic-grid-table-area"></div>';
w.CSS={escape:s=>String(s).replace(/["\\]/g,'\\$&')};w.eval(fs.readFileSync('cq-scoring.js','utf8'));w.eval(fs.readFileSync('app-core.js','utf8')+'\n;window.__g={state:()=>academicGridState,render:renderAcademicGridTable,setTP:academicSetTPScore,refresh:academicRefreshStudentRow,rank:academicTpRank};');const G=w.__g;
const comp=(t,w2,a)=>({TUGAS_1:{score:t},TUGAS_2:{score:t},TUGAS_3:{score:t},TUGAS_4:{score:null},TUGAS_5:{score:null},WWP:{score:w2},ASAS:{score:a}});
const objectives=[{id:'o1',code:'TP1'},{id:'o2',code:'TP2'}];
const tp=(a,b)=>[{learning_objective_id:'o1',score:a},{learning_objective_id:'o2',score:b}];
const st=G.state();st.objectives=objectives;st.canEdit=true;st.students=JSON.parse(JSON.stringify([
 {id:'s1',name:'Ani',components:comp(90,90,90),tp:tp(96,70)},
 {id:'s2',name:'Budi',components:comp(95,95,95),tp:tp(95,92)},
 {id:'s3',name:'Cici',components:comp(80,null,80),tp:tp(80,80)}]));G.render();
const row=id=>w.document.querySelector(`tr[data-student-id="${id}"]`),cell=(id,k)=>row(id).querySelector(`[data-calc="${k}"]`).textContent.trim();
const heads=[...w.document.querySelectorAll('#academic-score-table thead th')].map(t=>t.textContent);
assert(heads.includes('Nilai Murni')&&heads.includes('Nilai Rapor')&&heads.includes('Cek Rapor')&&!heads.includes('NA'));
// Ani: murni 9+(83*.3=24.9)+18+36 = 87.9 -> rapor 88 (B); TP 96 -> A, TP 70 -> B: tidak ada peringatan.
assert.equal(cell('s1','final'),'87.9');assert.equal(cell('s1','rapor'),'88');assert.equal(cell('s1','predicate'),'B');assert.equal(cell('s1','check'),'✓');
// Budi: semua TP A -> peringatan.
assert.match(cell('s2','check'),/Semua TP A/);assert.match(row('s2').querySelector('.ag-warn').title,/minimal 1 TP terbaik dan 1 TP terendah/);
// Cici: WWP kosong -> belum ada nilai dan belum ada peringatan.
assert.equal(cell('s3','final'),'—');assert.equal(cell('s3','check'),'—');
assert.equal(w.document.getElementById('ag-check-count').textContent,'⚠ 1 siswa: TP terbaik = terendah');
// Saat mengetik: TP2 Budi diturunkan -> peringatan hilang, hitungan ikut berubah, predikat tetap dari nilai rapor.
G.setTP(st.students[1],'o2',60);G.refresh('s2');
assert.equal(cell('s2','check'),'✓');assert.equal(w.document.getElementById('ag-check-count').hidden,true);
G.setTP(st.students[0],'o2',62);G.refresh('s1');
assert.equal(cell('s1','rapor'),w.CQ_SCORE.rapor(Number(cell('s1','final'))).toString());assert.equal(cell('s1','predicate'),w.CQ_SCORE.letter(Number(cell('s1','rapor'))),'predicate after typing uses nilai rapor');
// Rambu warna TP terbaik/terendah di sel input + saran nilai.
const tpCell=(id,o)=>row(id).querySelector(`.ag-score-input[data-objective-id="${o}"]`).closest('td');
// Ani (sudah diubah TP2=62): TP1 terbaik hijau, TP2 terendah merah.
assert(tpCell('s1','o1').classList.contains('ag-tp-best'));assert(tpCell('s1','o2').classList.contains('ag-tp-worst'));
// Budi (TP2=60): huruf berbeda -> hijau/merah, tanpa saran.
assert(tpCell('s2','o1').classList.contains('ag-tp-best')&&tpCell('s2','o2').classList.contains('ag-tp-worst'));
// Budi kembali 95/92: semua A -> kedua sel oranye, saran TP2 turun ke <= 74 (B).
G.setTP(st.students[1],'o2',92);G.refresh('s2');
assert(tpCell('s2','o1').classList.contains('ag-tp-same')&&tpCell('s2','o2').classList.contains('ag-tp-same'));
assert.equal(row('s2').querySelector('.ag-hint').textContent,'TP2 turun ke ≤ 74 (B)');assert.match(tpCell('s2','o2').title,/Saran: TP2 turun ke ≤ 74/);
// Cici: WWP kosong -> tidak diwarnai.
assert(!tpCell('s3','o1').className.match(/ag-tp-/));
// Rank langsung: B,B -> hanya bisa turun; C,C dengan dasar rendah -> tidak bisa dibedakan.
const mk=(v,a,b)=>({components:comp(v,v,v),tp:tp(a,b)});
assert.equal(G.rank(mk(80,90,88),objectives).hint,'TP2 turun ke ≤ 86 (C)');
assert.match(G.rank(mk(70,80,75),objectives).hint,/tidak bisa dibedakan/);
assert.equal(G.rank(mk(70,null,75),objectives),null,'butuh minimal 2 TP terisi');
console.log('PASS guru input: TP best/worst colours + saran, Nilai Murni + Nilai Rapor columns, live Cek Rapor warning and count, predikat from nilai rapor.');
dom.window.close();
