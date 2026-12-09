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
// Ani: murni 9+(83*.3=24.9)+18+36 = 87.9 -> rapor 88 (B); semua nilai terisi -> Lengkap.
assert.equal(cell('s1','final'),'87.9');assert.equal(cell('s1','rapor'),'88');assert.equal(cell('s1','predicate'),'B');assert.equal(cell('s1','check'),'Lengkap');
// Budi: semua TP A tetap Lengkap (Cek Rapor hanya kelengkapan nilai).
assert.equal(cell('s2','check'),'Lengkap');
// Cici: WWP kosong -> belum lengkap, sebut yang kosong.
assert.equal(cell('s3','final'),'—');assert.match(cell('s3','check'),/Belum lengkap/);assert(cell('s3','check').includes('WWP (walas)'));
assert.equal(w.document.getElementById('ag-check-count').textContent,'1 siswa belum lengkap');
// Saat mengetik: TP2 Ani dikosongkan -> Belum lengkap: TP2; diisi lagi -> Lengkap.
G.setTP(st.students[0],'o2',null);G.refresh('s1');assert.match(cell('s1','check'),/Belum lengkap.*TP2/);assert.equal(w.document.getElementById('ag-check-count').textContent,'2 siswa belum lengkap');
G.setTP(st.students[0],'o2',62);G.refresh('s1');assert.equal(cell('s1','check'),'Lengkap');
assert.equal(cell('s1','rapor'),w.CQ_SCORE.rapor(Number(cell('s1','final'))).toString());assert.equal(cell('s1','predicate'),w.CQ_SCORE.letter(Number(cell('s1','rapor'))),'predicate after typing uses nilai rapor');
// Rambu warna TP terbaik/terendah: dari nilai TP saja (tanpa Tugas, WWP, ASAS), sama dengan narasi Rapor IKM.
const tpCell=(id,o)=>row(id).querySelector(`.ag-score-input[data-objective-id="${o}"]`).closest('td');
// Ani: TP1 96 (A) terbaik hijau, TP2 62 (C) terendah merah.
assert(tpCell('s1','o1').classList.contains('ag-tp-best'));assert(tpCell('s1','o2').classList.contains('ag-tp-worst'));assert(tpCell('s1','o2').title.includes('nilai TP 62 (C)'));
// Budi 95/92: semua A -> oranye, saran TP2 turun ke <= 88 (B).
assert(tpCell('s2','o1').classList.contains('ag-tp-same')&&tpCell('s2','o2').classList.contains('ag-tp-same'));assert(tpCell('s2','o2').title.includes('Saran: TP2 turun ke ≤ 88 (B)'),tpCell('s2','o2').title);
// Cici: WWP kosong tetap diwarnai (TP saja): 80/80 -> sama C, TP1 naik ke >= 82.
assert(tpCell('s3','o1').classList.contains('ag-tp-same'));assert(tpCell('s3','o1').title.includes('TP1 naik ke ≥ 82 (B)'),tpCell('s3','o1').title);
// Tanpa ASAS: urutan murni dari TP.
const mk=(v,a,b)=>({components:comp(v,v,null),tp:tp(a,b)});
assert.equal(G.rank(mk(80,90,85),objectives).best.letter,'A');assert.equal(G.rank(mk(80,90,85),objectives).worst.letter,'B');
assert.equal(G.rank(mk(80,90,85),objectives).same,false);
assert.equal(G.rank(mk(70,null,75),objectives),null,'butuh minimal 2 TP terisi');
console.log('PASS guru input: TP best/worst colours from TP only + saran, Nilai Murni + Nilai Rapor columns, Cek Rapor = kelengkapan nilai + count, predikat from nilai rapor.');
dom.window.close();
