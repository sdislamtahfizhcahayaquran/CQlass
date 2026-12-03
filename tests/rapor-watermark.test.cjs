// Watermark logo SD CQ di setiap halaman rapor PTS dan Akhir Semester (preview, cetak, Simpan PDF). Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM(fs.readFileSync('index.html','utf8').replace(/<script[\s\S]*?<\/script>/g,''),{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
w.CSS={escape:s=>String(s)};w.eval(fs.readFileSync('app-core.js','utf8'));
d.getElementById('content').innerHTML='<div class="rpv-paper-wrap" id="rpv-preview"><section class="rpv-paper">PTS</section><section class="rpv-paper srp-page">ASAS 1</section><section class="rpv-paper srp-page">ASAS 2</section></div>';
const root=d.getElementById('rpv-preview');
assert.equal(w.rpAddWatermarks(root),3,'one watermark per page');
assert.equal(w.rpAddWatermarks(root),0,'no duplicates on re-render/print/PDF');
const wm=[...d.querySelectorAll('.rpv-paper>.rpv-wm')];assert.equal(wm.length,3);
assert(wm.every(x=>x.tagName==='IMG'&&x.getAttribute('src')==='logo_sd.png'&&x.getAttribute('aria-hidden')==='true'));
// Cetak langsung (beforeprint) juga memasang watermark pada halaman baru.
root.insertAdjacentHTML('beforeend','<section class="rpv-paper">Halaman baru</section>');w.dispatchEvent(new w.Event('beforeprint'));
assert.equal(d.querySelectorAll('.rpv-paper>.rpv-wm').length,4,'beforeprint adds the missing watermark');
// Gaya: samar, di tengah A4, tidak menghalangi klik.
const core=fs.readFileSync('app-core.js','utf8');
assert(/\.rpv-paper>\.rpv-wm\{position:absolute!important;left:45mm!important;top:88\.5mm!important;width:120mm!important;height:120mm!important;[^}]*opacity:\.13!important;[^}]*pointer-events:none/.test(core));
assert.equal(core.split("const root=document.getElementById('rpv-preview');rpAddWatermarks(root);rpWaitForImages(root)").length-1,2,'both PTS and Akhir Semester previews add watermarks');
// Simpan PDF (kedua renderer) memasang watermark sebelum memfoto halaman.
for(const f of ['rapor-pdf-preview-sync.js','rapor-attendance-effective-guard.js'])assert(fs.readFileSync(f,'utf8').includes("try{if(window.rpAddWatermarks)window.rpAddWatermarks(el)}catch(_){}"),f);
assert(fs.existsSync('logo_sd.png'));
dom.window.close();
console.log('PASS rapor watermark: one CQ logo per page (PTS & Akhir Semester), no duplicates, added before print and PDF, visible in print and centred.');
