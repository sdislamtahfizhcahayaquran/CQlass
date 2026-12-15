// Rapor Akhir Semester: Simpan PDF bisa dengan tanda tangan elektronik atau tanpa (ruang TTD tetap). Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,''),{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
w.CSS={escape:s=>String(s)};w.eval(fs.readFileSync('app-core.js','utf8')+"\nraporPreviewState.studentId='st1';raporPreviewState.academicYear='2026/2027';raporPreviewState.semester=1;raporPreviewState.reportType='SEMESTER';raporPreviewState.report={student:{id:'st1',name:'Ani'},academic_year:'2026/2027',semester_no:1,report_type:'SEMESTER',semester_print:{}};");
w.showToast=()=>{};w.eval('showToast=window.showToast');
(async()=>{
 // Preview siap; renderer PDF dicatat apakah tanda tangan disembunyikan saat dirender.
 d.getElementById('content').innerHTML='<select id="rpv-student"><option value="st1" selected>Ani</option></select><button class="rpv-pdf-menu-btn" id="b">Simpan PDF</button><div id="rpv-preview"><section class="rpv-paper srp-page" data-page-no="1"><div class="srp-sign"><img src="x.png"></div></section></div>';
 const seen=[],files=[];
 w.eval("rpElementPdfBlob=async el=>{window.__seen.push(el.classList.contains('rpv-nosign'));return new Blob(['x'])};rpDownloadBlob=(b,n)=>window.__files.push(n);rpPdfProgressStart=()=>()=>{}");
 w.__seen=seen;w.__files=files;
 // Menu: dua pilihan, ikon SVG.
 w.rpSemPdfMenu(d.getElementById('b'));const m=d.getElementById('rpm-pdfmenu');assert(m);
 const items=[...m.querySelectorAll('button')];assert.equal(items.length,2);
 assert(items[0].textContent.includes('Dengan tanda tangan')&&items[1].textContent.includes('Tanpa tanda tangan'));
 assert(m.innerHTML.includes('<svg'));
 // Tanpa tanda tangan.
 items[1].onclick();assert(!d.getElementById('rpm-pdfmenu'),'menu closes');
 await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(seen,[true],'signatures hidden while rendering');assert.equal(files[0],'Ani (tanpa TTD).pdf');
 assert.equal(d.getElementById('rpv-preview').classList.contains('rpv-nosign'),false,'preview restored');
 // Dengan tanda tangan.
 w.rpSemPdfMenu(d.getElementById('b'));d.querySelector('#rpm-pdfmenu button[data-sign="1"]').onclick();await new Promise(r=>setTimeout(r,20));
 assert.deepEqual(seen,[true,false]);assert.equal(files[1],'Ani.pdf');
 // Escape menutup menu.
 w.rpSemPdfMenu(d.getElementById('b'));d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape'}));assert(!d.getElementById('rpm-pdfmenu'));
 // CSS: TTD disembunyikan dengan visibility (ruang tetap), menu tidak tercetak; hanya toolbar semester yang memakai menu.
 const core=fs.readFileSync('app-core.js','utf8');
 assert(core.includes('.rpv-nosign .srp-sign img,#app-screen#app-screen .content .rpv-nosign .srp-sign img{visibility:hidden!important}'));
 assert.equal((core.match(/onclick="rpSemPdfMenu\(this\)"/g)||[]).length,1);
 assert(core.includes("noSign=!!raporPreviewState.report?.semester_print&&window.rpPdfSign===false"),'PTS PDF unaffected');
 dom.window.close();
 console.log('PASS rapor PDF TTD: Simpan PDF with or without e-signature, layout kept, PTS untouched.');
})().catch(e=>{console.error(e);process.exit(1)});
