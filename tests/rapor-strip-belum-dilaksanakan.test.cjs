// Strip (-) untuk kegiatan Program Intra yang belum dilaksanakan: cetak, kelengkapan, dan input walas.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
(async()=>{
 const dom=new JSDOM('<div id="x"></div><div id="c"></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window,d=w.document;
 w.eval(fs.readFileSync('semester-report-print.js','utf8'));const C=w.CQ_SEMESTER_CATALOG;
 const full=Object.fromEntries(C.PSIKOMOTOR.flatMap(c=>c.groups.flatMap(g=>g.items.map(i=>[i[0],'B']))));
 const psik=(v,lang='id')=>{d.getElementById('x').innerHTML=w.cqSemesterPagesHtml({student:{id:'s',name:'Budi'},class:{name:'1A',grade_level:1},semester_no:1,academic_year:'2026/2027',attendance:{},points:{},semester_print:{subjects:[],class:{grade_level:1},student:{academic:{},entry:{data:{psikomotor:v}},ekskul:[]}}},{lang});return[...d.querySelectorAll('.srp-page[data-rsec=psik]')]};
 const strip=C.setPsikValue({...full,intra_3:'D'},'intra_3','-');
 assert.equal(strip.intra_3,undefined);for(const[k,v]of Object.entries(strip)){assert(/^[a-z0-9_]{1,40}$/.test(k));assert(/^[A-D]$/.test(v),'server menerima penanda')}
 let pg=psik(strip),row=pg.flatMap(p=>[...p.querySelectorAll('tr')]).find(r=>r.textContent.includes('Pekan bahasa'));
 assert.deepEqual([...row.cells].map(x=>x.textContent),['-','Pekan bahasa','-','-','-','-']);assert(pg.every(p=>!p.querySelector('.srp-miss')),'strip = lengkap');
 assert(pg.some(p=>p.textContent.includes('- = Belum dilaksanakan')));assert(psik(strip,'en').some(p=>p.textContent.includes('Not yet held')));
 assert(!psik(full).some(p=>p.textContent.includes('Belum dilaksanakan')));
 const kosong={...full};delete kosong.intra_3;assert(psik(kosong).some(p=>p.querySelector('.srp-miss')),'kosong biasa tetap belum lengkap');
 assert.equal(C.psikValue(C.setPsikValue(strip,'intra_3','A'),'intra_3'),'A');assert.equal(C.psikValue(C.setPsikValue(strip,'intra_3',''),'intra_3'),'');
 assert.equal(C.psikValue(C.setPsikValue(full,'pbl_k1','-'),'pbl_k1'),'','strip hanya Program Intra');
 // Input walas
 let saved=null;Object.assign(w,{SUPABASE_URL:'https://x.invalid',SUPABASE_PUBLISHABLE_KEY:'k',getAuthToken:()=>'t',confirm:()=>true});
 w.eval("var currentUser={role:'walas',username:'u'},activeModule='semester-report'");
 w.fetch=async(u,o)=>{const b=JSON.parse(o.body);let r={success:true,academic_year_id:'y',semester_no:1,classes:[{id:'k',name:'1A Banin'}]};if(b.action==='load')r={success:true,students:[{id:'s1',name:'Ali'},{id:'s2',name:'Umar'}],entries:[{student_id:'s1',version:1,data:{psikomotor:strip}},{student_id:'s2',version:1,data:{psikomotor:full}}]};if(b.action==='save'){saved=b.entries;r={success:true,saved:b.entries.length,entries:b.entries.map(e=>({...e,version:2}))}}return{ok:true,json:async()=>r}};
 w.eval(fs.readFileSync('semester-report-walas.js','utf8'));const c=d.getElementById('c'),tick=()=>new Promise(r=>setTimeout(r,20));
 await w.renderSemesterReportWalas(c);await tick();c.querySelector('[data-tab=psikomotor]').click();c.querySelector('[data-section=psik_intra_1]').click();
 const cell=(r,k)=>c.querySelector(`input.sr-g[data-r="${r}"][data-c="${k}"]`),type=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event('input'))};
 assert.equal(cell(0,2).value,'-');assert.equal(cell(1,2).value,'B');
 type(cell(1,2),'-');assert.equal(cell(1,2).getAttribute('aria-invalid'),'false');
 const f=c.querySelector('[data-fill="1"]');f.value='strip';f.dispatchEvent(new w.Event('change'));assert.equal(cell(0,1).value,'-');
 type(cell(0,1),'C');c.querySelector('#sr-save').click();await tick();
 assert.equal(saved.find(x=>x.student_id==='s1').data.psikomotor.intra_2,'C');assert.equal(saved.find(x=>x.student_id==='s1').data.psikomotor.belum_intra_2,undefined);
 assert.equal(saved.find(x=>x.student_id==='s2').data.psikomotor.belum_intra_3,'A');assert.equal(saved.find(x=>x.student_id==='s2').data.psikomotor.intra_3,undefined);
 c.querySelector('[data-section=psik_pbl_k1]').click();type(cell(0,0),'-');assert.equal(cell(0,0).getAttribute('aria-invalid'),'true');
 console.log('PASS strip belum dilaksanakan');dom.window.close();
})().catch(e=>{console.error(e);process.exit(1)});
