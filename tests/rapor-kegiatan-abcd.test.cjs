const assert=require('assert'),fs=require('fs'),path=require('path');const {JSDOM}=require('jsdom');
(async()=>{
 const dom=new JSDOM('<div id="c"></div>',{runScripts:'outside-only',url:'https://x.test/'}),w=dom.window;let saved=null;
 w.CSS={escape:s=>s};w.SUPABASE_URL='https://x.test';w.SUPABASE_PUBLISHABLE_KEY='k';w.getAuthToken=()=>'t';w.showToast=()=>{};w.escapeHtml=s=>s.replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
 const activities=[{code:'MD',name:'MD'},{code:'TASMI',name:'Tasmi'},{code:'PRAMUKA',name:'Pramuka'}];
 const data={success:true,can_edit:true,editable_codes:['MD','TASMI'],activities,students:[{id:'s1',name:'Ali',grades:{MD:'B',TASMI:'D',PRAMUKA:''}},{id:'s2',name:'Umar',grades:{MD:'D',TASMI:'',PRAMUKA:''}}]};
 w.fetch=async(u,o)=>{const b=JSON.parse(o.body);if(b.action==='save_matrix')saved=b.entries;return{ok:true,text:async()=>JSON.stringify(b.action==='bootstrap'?{success:true,classes:[{id:'c1',name:'1A'}]}:data)}};
 w.eval(fs.readFileSync(path.join(__dirname,'../school-activity-report.js'),'utf8'));
 const tick=()=>new Promise(r=>setTimeout(r,20)),$=s=>w.document.querySelector(s),all=s=>[...w.document.querySelectorAll(s)];
 await w.renderSchoolActivityReport($('#c'));await tick();
 assert.deepEqual(all('.sar-val').map(x=>x.textContent),['B','D','—','D','—','—']);
 assert.deepEqual(all('.sar-grade').map(x=>x.textContent),['A','D']);
 w.sarEdit();assert.equal(all('select.sar-cell').length,4);
 const set=(el,v)=>{el.value=v;el.dispatchEvent(new w.Event('change',{bubbles:true}))};
 const t1=$('select.sar-cell[data-student=s1][data-code=TASMI]');set(t1,'C');
 assert.deepEqual(all('.sar-grade').map(x=>x.textContent),['A','D']);
 w.sarUndo();assert.equal(t1.value,'D');w.sarRedo();assert.equal(t1.value,'C');
 set($('.sar-fill-pick[data-code=MD]'),'A');assert.deepEqual(all('select.sar-cell[data-code=MD]').map(x=>x.value),['A','A']);
 assert.deepEqual(all('.sar-grade').map(x=>x.textContent),['A','C']);
 w.sarUndo();assert.deepEqual(all('select.sar-cell[data-code=MD]').map(x=>x.value),['B','D']);
 await w.sarSave();
 // Sel yang belum diisi tidak ikut dikirim; D = tidak ikut.
 assert.deepEqual(saved.map(x=>[x.student_id,x.activity_code,x.grade,x.participated].join()),['s1,MD,B,true','s1,TASMI,C,true','s2,MD,D,false']);
 console.log('rapor-kegiatan-abcd OK');
})().catch(e=>{console.error(e);process.exit(1)});
