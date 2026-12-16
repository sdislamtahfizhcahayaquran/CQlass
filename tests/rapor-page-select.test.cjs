// Rapor Akhir Semester: pilih halaman yang dicetak (Semua / Yang sudah lengkap / pilih sendiri). Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');

// 1) Template: tiap halaman punya bagian (data-rsec) dan penanda bagian kosong (.srp-miss).
{
 const dom=new JSDOM('<div id="x"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
 w.eval(fs.readFileSync('semester-report-print.js','utf8'));
 const C=w.CQ_SEMESTER_CATALOG,all=(list,v)=>Object.fromEntries(list.flatMap(c=>c.items?c.items.map(i=>[i[0],v]):c.groups.flatMap(g=>g.items.map(i=>[i[0],v]))));
 const report=(entry)=>({student:{id:'st1',name:'Budi',nisn:'1'},class:{name:'4A Banin',grade_level:4},semester_no:1,academic_year:'2026/2027',attendance:{sick:0,excused:0,unexcused:0},points:{},
  semester_print:{subjects:[{id:'s1',name:'Matematika',objectives:[{description:'Bilangan'}]}],class:{grade_level:4},student:{academic:{s1:{final:88,tp:[90],tasks:[85],wwp:80,asas:90}},entry:{data:entry},ekskul:[]}}});
 const pages=entry=>{d.getElementById('x').innerHTML=w.cqSemesterPagesHtml(report(entry),{lang:'id'});return[...d.querySelectorAll('.srp-page')].map(p=>({no:p.dataset.pageNo,sec:p.dataset.rsec,miss:p.querySelectorAll('.srp-miss').length}))};
 const empty=pages({});
 assert.deepEqual([...new Set(empty.map(p=>p.sec))],['kom','sikap','intra','psik','nilai','ikm'],'every page names its section');
 assert(empty.every(p=>/^\d+$/.test(p.no)));
 assert(empty.find(p=>p.sec==='kom').miss>0,'empty comment page is incomplete');
 assert(empty.filter(p=>p.sec==='sikap').every(p=>p.miss>0),'empty sikap pages are incomplete');
 const filled=pages({komentar:'Ananda rajin.',sikap:all(C.SIKAP,'A'),psikomotor:all(C.PSIKOMOTOR,'B'),kepribadian:{sikap:'A',kerajinan:'A',kebersihan:'B'}});
 const by=s=>filled.filter(p=>p.sec===s);
 assert(by('kom').every(p=>!p.miss),'filled comment page is complete');
 assert(by('sikap').every(p=>!p.miss),'filled sikap pages are complete');
 assert(by('psik').every(p=>!p.miss),'filled psikomotor pages are complete');
 assert(by('nilai').every(p=>!p.miss),'final score + kepribadian = complete');
 assert(by('ikm').some(p=>p.miss),'IKM without kokurikuler/kesehatan stays incomplete');
 // Penanda tidak mengubah tampilan: hanya kelas tambahan atau <i hidden>.
 assert(!/srp-miss[^"]*"[^>]*style=/.test(d.getElementById('x').innerHTML));
 dom.window.close();
}

// 2) Preview: mode pilihan, tanda halaman dilewati, Cetak/PDF hanya halaman terpilih.
{
 const dom=new JSDOM(fs.readFileSync('index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,''),{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
 w.CSS={escape:s=>String(s)};w.eval(fs.readFileSync('app-core.js','utf8'));
 let toast='',printed=0;w.showToast=m=>{toast=m};w.print=()=>{printed++};w.eval('showToast=window.showToast');
 const pg=(no,sec,miss)=>`<section class="rpv-paper srp-page" data-page-no="${no}" data-rsec="${sec}">${miss?'<i class="srp-miss" hidden></i>':''}</section>`;
 d.getElementById('content').innerHTML='<div id="rpv-pagesel"></div><div id="rpv-preview">'+pg(1,'kom',0)+pg(2,'sikap',1)+pg(3,'sikap',0)+pg(7,'nilai',1)+'</div>';
 const skipped=()=>[...d.querySelectorAll('.rpv-paper.rpv-skip')].map(p=>p.dataset.pageNo);
 w.eval('rpPageSelApply()');
 assert.deepEqual(skipped(),[],'default: all pages');
 const bar=d.getElementById('rpv-pagesel').textContent;
 assert(bar.includes('Semua (4)')&&bar.includes('Yang sudah lengkap (2)')&&bar.includes('4 dari 4 lembar')&&bar.includes('2 belum lengkap'));
 assert(bar.includes('Hal. 7 · Nilai')&&bar.includes('Belum lengkap')&&bar.includes('Lengkap'));
 assert(bar.includes('Hal. 4–6 · Tahfizh')&&bar.includes('Dicetak terpisah'),'Tahfizh gap explained');
 assert(d.querySelectorAll('#rpv-pagesel .rpv-ps-chip.gap input').length===0,'gap chip cannot be selected');
 let scrolled='';[...d.querySelectorAll('.srp-page')].forEach(p=>{p.scrollIntoView=()=>{scrolled=p.dataset.pageNo}});
 assert.equal([...d.querySelectorAll('.rpv-ps-go')].find(b=>b.textContent.startsWith('Hal. 7')).getAttribute('onclick'),"rpPageSelGo('7')");w.rpPageSelGo('7');assert.equal(scrolled,'7','clicking a page name jumps to it');
 assert.equal(d.querySelector('.srp-page[data-page-no="7"]').classList.contains('rpv-skip'),false,'jumping does not change the selection');
 w.rpPageSelMode('complete');assert.deepEqual(skipped(),['2','7'],'only complete pages');
 assert(d.getElementById('rpv-pagesel').textContent.includes('2 dari 4 lembar'));
 w.rpPageSelToggle('7');assert.deepEqual(skipped(),['2'],'manual pick starts from the current selection');
 w.eval("rpPageSelApply()");assert.deepEqual(skipped(),['2'],'selection kept after re-render');
 w.rpPrintSelected();assert.equal(printed,1);
 for(const n of ['1','3','7'])w.rpPageSelToggle(n);assert.equal(skipped().length,4);
 w.rpPrintSelected();assert.equal(printed,1,'nothing selected: no print');assert(toast.includes('minimal satu halaman'));
 w.rpPageSelMode('all');assert.deepEqual(skipped(),[]);
 // Kosongkan: semua centang lepas, lalu centang satu halaman = hanya halaman itu yang keluar.
 assert.equal(d.getElementById('rpv-ps-clear').disabled,false);d.getElementById('rpv-ps-clear').textContent==='Kosongkan'||assert.fail('Kosongkan button');
 w.rpPageSelClear();assert.equal(skipped().length,4);assert.equal(d.querySelectorAll('#rpv-pagesel input:checked').length,0);assert.equal(d.getElementById('rpv-ps-clear').disabled,true);
 w.rpPageSelToggle('3');assert.deepEqual(skipped(),['1','2','7'],'after Kosongkan only the ticked page prints');
 w.rpPageSelMode('all');assert.deepEqual(skipped(),[]);
 dom.window.close();
}

// 3) Cetak printer menyembunyikan halaman terpilih-tidak; semua renderer PDF + ZIP kelas melewatinya.
const core=fs.readFileSync('app-core.js','utf8');
assert(core.includes('@media print{.rpv-paper.rpv-skip,#rpv-preview .rpv-paper.rpv-skip,#app-screen#app-screen .content .rpv-paper.srp-page.rpv-skip{display:none!important}}'));
assert(core.includes("const pages=[...el.querySelectorAll('.rpv-paper:not(.rpv-skip)')];"));
assert(core.includes('body:has(#rpv-preview) *:not(:has(#rpv-preview)):not(#rpv-preview):not(#rpv-preview *){display:none!important}'),'no blank extra sheet when few pages are printed');
for(const f of ['rapor-pdf-preview-sync.js','rapor-attendance-effective-guard.js'])assert(fs.readFileSync(f,'utf8').includes("const pages=[...el.querySelectorAll('.rpv-paper:not(.rpv-skip)')];"),f);
assert(core.includes("if(!el||!rpHasPrintablePage(el))continue;"),'class ZIP skips students with no selected page');
assert(core.includes("(partial?' (sebagian)':'')"),'partial PDF file name');
assert(core.includes(`onclick="rpSemPrint('print')"`)&&core.includes("if(action==='pdf')rpPrintStudentPdf();else window.rpPrintSelected()")&&!core.includes('🖨 Cetak (TTD basah)'),'print button follows the selection, SVG icon');
console.log('PASS rapor page select: section + completeness per page, Semua / Yang sudah lengkap / pilih sendiri, print and PDF only selected pages.');

// 4) Tanggal Hijriah: rapor Bahasa Indonesia memakai "H", rapor English memakai "AH", apa pun yang diketik walas.
{
 const dom=new JSDOM('<div id="x"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
 w.eval(fs.readFileSync('semester-report-print.js','utf8'));
 const r={student:{id:'st1',name:'Budi'},class:{name:'4A'},semester_no:1,academic_year:'2026/2027',attendance:{},points:{},semester_print:{subjects:[],class:{grade_level:4},student:{academic:{},entry:{data:{}},ekskul:[]}}};
 const dates=(lang,hijri)=>{d.getElementById('x').innerHTML=w.cqSemesterPagesHtml(r,{lang,hijri,printDate:'2026-12-23'});return[...new Set([...d.querySelectorAll('.srp-date u')].map(u=>u.textContent))]};
 for(const typed of ['14 Rajab 1448 AH','14 Rajab 1448 H','14 Rajab 1448','14 Rajab 1448 A.H.','14 Rajab 1448H'])assert.deepEqual(dates('id',typed),['Depok, 14 Rajab 1448 H'],typed);
 assert.deepEqual(dates('en','14 Rajab 1448 H'),['Depok, 14 Rajab 1448 AH']);
 dom.window.close();
 console.log('PASS rapor Hijri date: Indonesian rapor ends with H, English with AH.');
}

// 5) Cetak / Save as PDF tetap membawa warna latar (kotak nilai A-D, pita kuning, kepala tabel) walau
//    "Background graphics" di dialog printer mati.
{
 const src=fs.readFileSync('semester-report-print.js','utf8');
 assert(/const PRINT_CSS=`\.srp-page,\.srp-page \*,#app-screen#app-screen \.content \.srp-page,#app-screen#app-screen \.content \.srp-page \*\{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important/.test(src),'rapor colours are kept when printing');
 console.log('PASS rapor print colours: grade boxes and coloured headers kept when printing.');
}

// 6) Halaman Komentar: kotak komentar mengisi halaman, teks 11pt, tanda tangan 9.5pt di atas footer.
{
 const src=fs.readFileSync('semester-report-print.js','utf8');
 assert(src.includes('.srp-page[data-rsec="kom"] .srp-comment{flex:1 1 auto;display:flex;flex-direction:column'));
 assert(src.includes('.srp-page[data-rsec="kom"] .srp-comment .body{flex:1 1 auto;min-height:0;padding:6mm 7mm;font-size:11pt;line-height:1.75}'));
 // hardenCss memecah selektor di koma: aturan CSS rapor tidak boleh memuat komentar /* */ berkoma.
 const css=src.slice(src.indexOf('const RAPOR_CSS=`'),src.indexOf('`',src.indexOf('const RAPOR_CSS=`')+17));
 assert(!/\/\*[^*]*,[^*]*\*\//.test(css),'no comma inside CSS comments');
 console.log('PASS rapor Komentar page: comment box fills the page, larger text, signatures above the footer.');
}
