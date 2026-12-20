const {test}=require('node:test');
const fs=require('node:fs');
const files=['cq-scoring.js','cq-legger-export.js','guru-nilai-tools.js','walas-class-leger.js'];
const html='<div id="sidebar"></div><main id="content"></main>';
const {JSDOM}=require('jsdom');
// Skenario DOM dengan data dummy; tidak menghubungi Supabase produksi.
async function run(role,scenario){
  function setup(role){
    window.currentUser={role}; window.activeModule=role==='walas'?'leger-kelas':'dashboard';
    window.SUPABASE_URL='https://example.invalid';window.SUPABASE_PUBLISHABLE_KEY='mock';window.getAuthToken=()=> 'mock';
    window.loadActiveAcademicPeriod=async()=>({academic_year:'2026/2027',semester_no:1});
    window.pending=[];
    window.fetch=(_url,opt)=>new Promise(resolve=>{
      const request=JSON.parse(opt.body);
      window.pending.push({request,reply:data=>resolve({ok:true,json:async()=>data})});
    });
    if(!window.AbortController)window.AbortController=class{constructor(){this.signal={}}abort(){}};
  }
  const dom=new JSDOM(html,{runScripts:'outside-only',url:'https://example.invalid/'});
  try{
    const w=dom.window;
    w.eval('('+setup.toString()+')('+JSON.stringify(role)+')');
    for(const f of files)w.eval(fs.readFileSync(f,'utf8'));
    await w.eval('('+scenario.toString()+')()');
  }finally{dom.window.close()}
}
test('Walas: dua tab, menu lama hilang, data pengampu tetap memakai bootstrap/load, hasil lambat tidak menimpa tab',async()=>{
  await run('walas',async function(){
    const ok=(value,message)=>{if(!value)throw Error(message)};
    const q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,0));
    const take=action=>{const i=pending.findIndex(x=>x.request.action===action);ok(i>=0,'request '+action+' tidak ditemukan');return pending.splice(i,1)[0]};
    const period={academic_year:'2026/2027',semester_no:1};
    const own={id:'own',class_id:'c1',class_name:'5A',subject_name:'Matematika'};
    ok(!q('[data-cq-guru-nilai]'),'menu terpisah masih ada');
    renderWalasClassLeger(q('#content'));await tick();
    const home=take('homeroom_bootstrap');
    ok(q('[data-mode="leger"]').getAttribute('aria-selected')==='true','Leger bukan tab awal');
    q('[data-mode="tools"]').click();await tick();
    const tool=take('bootstrap');
    ok(q('#wcl-leger-pane').hidden&&!q('#wcl-tools-pane').hidden,'tab tidak berpindah');
    home.reply({...period,assignments:[]});await tick();
    ok(q('#wcl-leger-pane').textContent.includes('Belum ada kelas'),'hasil Leger tidak tersimpan');
    ok(q('#wcl-tools-pane').textContent.includes('Memuat mapel'),'hasil Leger menimpa Tools');
    tool.reply({...period,assignments:[own]});await tick();
    ok(q('#cq-gnt')&&q('#gnt-dl'),'tools tidak muncul');
    ok(q('#cq-gnt').textContent.includes('Matematika'),'penugasan pengampu tidak terlihat');
    let exported;
    window.CQ_LEGGER.download=async(name,models)=>{exported={name,models}};
    q('#gnt-dl').click();await tick();
    const dl=take('load');ok(dl.request.assignment_id==='own','download tidak memakai ID pengampu');
    dl.reply({assignment:own,components:{tp:[]},students:[]});await tick();
    ok(exported&&exported.name.endsWith('.xlsx')&&exported.models.length===1,'unduh Excel di tab gagal');
    q('#cq-gnt [data-tab="cek"]').click();q('#gnt-run').click();await tick();
    const check=take('load');ok(check.request.assignment_id==='own','cek tidak memakai ID pengampu');
    check.reply({assignment:own,components:{tp:[{description:'Membaca bilangan'},{description:'Menghitung'}]},students:[{name:'Siswa Dummy',tp:[{score:95},{score:80}],components:{TUGAS_1:{score:90},WWP:{score:90},ASAS:{score:90}}}]});await tick();
    ok(q('#cq-gnt').textContent.includes('Siswa Dummy'),'cek deskripsi gagal');
    q('[data-mode="leger"]').click();ok(!q('#cq-gnt')&&!q('#wcl-leger-pane').hidden,'host tools lama masih ada');
    q('[data-mode="tools"]').click();await tick();const slow=take('bootstrap');
    const stale=q('#wcl-tools-pane').firstElementChild;
    q('[data-mode="leger"]').click();q('[data-mode="tools"]').click();await tick();
    const fresh=take('bootstrap');ok(!stale.isConnected,'host lama belum dilepas');
    slow.reply({...period,assignments:[{...own,subject_name:'NILAI LAMA'}]});await tick();
    ok(!q('#wcl-tools-pane').textContent.includes('NILAI LAMA'),'respons lama menimpa tab baru');
    fresh.reply({...period,assignments:[own]});await tick();ok(q('#cq-gnt'),'tab baru tidak dimuat');
    q('[data-mode="leger"]').click();ok(!q('#wcl-leger-pane').hidden,'Leger tidak kembali');
  });
});
test('Guru Mapel: menu lama tetap ada, embedded Walas ditolak, menu lama masih berfungsi',async()=>{
  await run('guru',async function(){
    const ok=(v,m)=>{if(!v)throw Error(m)},q=s=>document.querySelector(s),tick=()=>new Promise(r=>setTimeout(r,0));
    const item=q('[data-cq-guru-nilai]');ok(item,'menu Guru Mapel hilang');
    await renderGuruNilaiToolsEmbedded(q('#content'));
    ok(pending.length===0&&q('#content').textContent.includes('hanya untuk wali kelas'),'embedded dapat diakses Guru');
    item.click();await tick();
    ok(activeModule==='guru-nilai-tools'&&pending.length===1&&pending[0].request.action==='bootstrap','menu lama tidak memuat penugasan');
    pending.shift().reply({academic_year:'2026/2027',semester_no:1,assignments:[]});await tick();
    ok(q('#cq-gnt')&&q('#cq-gnt').textContent.includes('Belum ada mapel'),'render Guru gagal');
  });
});
