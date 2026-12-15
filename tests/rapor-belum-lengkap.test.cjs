// Rapor Akhir Semester: pop-up "Rapor belum lengkap" (apa yang kosong + siapa yang mengisi) sebelum Cetak / Simpan PDF.
// Tanpa request ke produksi. Rapor PTS tidak memakai pop-up ini.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');

// 1) Template: setiap isian kosong punya label (data-miss) dan pengisi (data-who).
{
 const dom=new JSDOM('<div id="x"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
 w.eval(fs.readFileSync('semester-report-print.js','utf8'));
 const report={student:{id:'st1',name:'Budi',nisn:'1'},class:{name:'4A Banin',grade_level:4},semester_no:1,academic_year:'2026/2027',attendance:{},points:{},
  semester_print:{subjects:[{id:'s1',name:'Matematika',objectives:[{description:'Bilangan'}]},{id:'s2',name:'PJOK',objectives:[{description:'Lari'}]}],class:{grade_level:4},
   student:{academic:{s1:{final:88,tp:[90],tasks:[85],wwp:80,asas:90}},entry:{data:{}},ekskul:[{name:'Futsal'}]}}};
 d.getElementById('x').innerHTML=w.cqSemesterPagesHtml(report,{lang:'id'});
 const miss=[...d.querySelectorAll('.srp-miss')];
 assert(miss.length>0);
 assert(miss.every(m=>m.getAttribute('data-miss')&&['walas','mapel','ekskul'].includes(m.getAttribute('data-who'))),'every empty field is labelled');
 const has=(what,who)=>miss.some(m=>m.getAttribute('data-miss')===what&&m.getAttribute('data-who')===who);
 assert(has('Komentar umum','walas'),'comment');
 assert(has('Nilai PJOK','mapel')&&!has('Nilai Matematika','mapel'),'only the subject without a score');
 assert(has('Predikat ekskul Futsal','ekskul'),'ekskul');
 assert(has('Tinggi dan berat badan','walas'),'height and weight');
 assert(has('Kepribadian: Sikap','walas'),'kepribadian');
 // English rapor keeps the Indonesian labels for the pop-up.
 d.getElementById('x').innerHTML=w.cqSemesterPagesHtml(report,{lang:'en'});
 assert([...d.querySelectorAll('.srp-miss')].some(m=>m.getAttribute('data-miss')==='Komentar umum'));
 dom.window.close();
}

// 2) Preview: chip, pop-up, tombol Cetak / Simpan PDF.
{
 const dom=new JSDOM(fs.readFileSync('index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,''),{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
 w.CSS={escape:s=>String(s)};w.eval(fs.readFileSync('app-core.js','utf8'));
 let printed=0,pdf=0;w.print=()=>{printed++};w.showToast=()=>{};w.eval('showToast=window.showToast;rpPrintStudentPdf=()=>{window.__pdf=(window.__pdf||0)+1}');
 const m=(what,who)=>`<i class="srp-miss" data-miss="${what}" data-who="${who}" hidden></i>`;
 const pg=(no,sec,inner)=>`<section class="rpv-paper srp-page" data-page-no="${no}" data-rsec="${sec}">${inner}</section>`;
 const load=html=>{d.getElementById('content').innerHTML='<div id="rpv-pagesel"></div><button id="rpv-miss-chip" hidden></button><div id="rpv-preview">'+html+'</div>';w.eval('rpPageSelApply();rpMissChip()')};
 load(pg(1,'kom',m('Komentar umum','walas'))+pg(2,'sikap','')+pg(7,'nilai',m('Nilai PJOK','mapel')+m('Nilai Bahasa Arab','mapel'))+pg(12,'ikm',m('Predikat ekskul Futsal','ekskul')+m('Tinggi dan berat badan','walas')));
 const chip=d.getElementById('rpv-miss-chip');assert.equal(chip.hidden,false);assert(chip.textContent.includes('5 isian belum lengkap'));assert(chip.innerHTML.includes('<svg'),'SVG icon, no emoji');
 // Chip: lihat saja, tanpa tombol cetak.
 w.rpMissOpen();let ov=d.getElementById('rpm-ov');assert(ov);const txt=ov.textContent;
 assert(txt.includes('Rapor siswa belum lengkap'),'title (no report loaded)');
 assert(txt.includes('Masih ada 5 isian kosong')&&txt.includes('1 dari 4 halaman sudah lengkap'));
 const gt=[...ov.querySelectorAll('.rpm-gt')].map(x=>x.textContent);assert.deepEqual(gt,['Diisi wali kelas','Diisi guru mapel','Diisi pembina ekskul']);
 assert(txt.includes('Nilai PJOK, Nilai Bahasa Arab'),'same page grouped in one row');
 assert(txt.includes('Tutup')&&!txt.includes('Tetap cetak'));
 assert.equal(ov.querySelector('.rpm-go').getAttribute('onclick'),"rpMissClose();rpPageSelGo('1')",'Lihat closes and jumps');w.rpMissClose();assert(!d.getElementById('rpm-ov'));
 // Cetak dengan isian kosong: pop-up dulu, tidak langsung mencetak.
 w.rpSemPrint('print');assert.equal(printed,0);ov=d.getElementById('rpm-ov');assert(ov.textContent.includes('tanda strip'));
 const btn=t=>[...ov.querySelectorAll('.rpm-ft button')].find(b=>b.textContent.startsWith(t));const run=b=>w.eval(b.getAttribute('onclick'));
 assert(btn('Batal')&&btn('Cetak yang lengkap (1)')&&btn('Tetap cetak semua'));
 run(btn('Batal'));assert.equal(printed,0);assert(!d.getElementById('rpm-ov'));
 w.rpSemPrint('print');const btn2=t=>[...d.querySelectorAll('#rpm-ov .rpm-ft button')].find(b=>b.textContent.startsWith(t));
 run(btn2('Tetap cetak semua'));assert.equal(printed,1);assert.equal(d.querySelectorAll('.rpv-skip').length,0,'all pages printed');
 // Cetak yang lengkap: hanya halaman 2 yang tercetak.
 w.rpSemPrint('print');run(btn2('Cetak yang lengkap'));assert.equal(printed,2);
 assert.deepEqual([...d.querySelectorAll('.srp-page:not(.rpv-skip)')].map(p=>p.dataset.pageNo),['2']);
 // Halaman yang dipilih sudah lengkap semua: langsung cetak tanpa pop-up.
 w.rpSemPrint('print');assert.equal(printed,3);assert(!d.getElementById('rpm-ov'));
 // Simpan PDF ikut dijaga.
 w.rpPageSelMode('all');w.rpSemPrint('pdf');assert(d.getElementById('rpm-ov'));run(btn2('Tetap cetak semua'));assert.equal(w.__pdf,1);
 // Rapor lengkap: chip hilang, cetak langsung.
 load(pg(1,'kom','')+pg(2,'sikap',''));assert.equal(d.getElementById('rpv-miss-chip').hidden,true);w.rpSemPrint('print');assert.equal(printed,4);assert(!d.getElementById('rpm-ov'));
 // Escape menutup.
 load(pg(1,'kom',m('Komentar umum','walas')));w.rpMissOpen();d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(!d.getElementById('rpm-ov'));
 dom.window.close();
}

// 3) Hanya toolbar Rapor Akhir Semester yang memakai penjaga; tombol rapor PTS tidak berubah.
const core=fs.readFileSync('app-core.js','utf8');
assert(core.includes(`onclick="rpSemPdfMenu(this)"`)&&core.includes(`onclick="rpSemPrint('print')"`)&&core.includes("window.rpSemPrint('pdf')"),'PDF goes through the TTD menu, then the guard');
assert.equal((core.match(/onclick="rpSem(Print|PdfMenu)\(/g)||[]).length,2,'used only in the semester toolbar');
assert(core.includes('@media print{.rpm-ov{display:none!important}}'),'pop-up never printed');
console.log('PASS rapor belum lengkap: labels per empty field, chip, pop-up grouped by who fills it, print/PDF guard, PTS untouched.');
