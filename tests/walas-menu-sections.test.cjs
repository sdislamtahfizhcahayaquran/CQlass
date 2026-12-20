const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n');
const app=read('app-core.js');
const nav=app.slice(app.indexOf('const MODULE_GROUPS = ['),app.indexOf('/* ==========================================================\n   MODUL: CATATAN MASALAH SISWA'));
function element(){
  return {children:[],dataset:{},style:{},className:'',textContent:'',
    set innerHTML(v){this._html=v;this.children=[]},get innerHTML(){return this._html||''},
    appendChild(el){this.children.push(el);return el}};
}
function env(role){
  const sidebar=element(),content=element(),head=element(),calls=[];
  const ctx={console,currentUser:{role,nama:'Tes',username:'uji'},
    document:{readyState:'complete',head,querySelector:()=>null,createElement:element,
      getElementById:id=>({sidebar,content}[id]||head.children.find(e=>e.id===id)||null)},
    setTimeout:()=>0,setInterval:()=>0,clearTimeout:()=>{},clearInterval:()=>{}};
  ctx.window=ctx;
  for(const name of new Set(nav.match(/\brender[A-Za-z0-9_]+/g)||[]))if(!(name in ctx))ctx[name]=()=>calls.push(name);
  ctx.renderWalasClassLeger=()=>calls.push('leger-kelas');
  vm.createContext(ctx);
  vm.runInContext(nav,ctx);
  vm.runInContext("MODULE_GROUPS.find(g=>g.id==='akademik').items.push({id:'rpp-lp',label:'RPP & LP',roles:['guru','walas'],built:true,render(){}})",ctx);
  vm.runInContext(read('teacher-walas-sidebar-clean.js'),ctx);
  const get=code=>vm.runInContext(code,ctx);
  const groups=()=>JSON.parse(get('JSON.stringify(cqWalasMenuGroups())'));
  const open=id=>{get('openGroupId='+JSON.stringify(id));ctx.renderSidebar();return sidebar.children.flatMap(el=>el.children)};
  return {ctx,sidebar,calls,get,groups,open};
}
const ids=['leger','leger-kelas','rpp-lp','pjbl','bilingual','semester-report','rapor-kegiatan','market-day','absensi','kedisiplinan','reward','masalah','rapor'];
test('Walas: Penilaian & Rapor memiliki empat subjudul dan seluruh menu urut',()=>{
  const e=env('walas'),groups=e.groups(),g=groups.find(g=>g.id==='penilaian-walas');
  assert.deepEqual(g.items.map(i=>i.id),ids);
  assert.deepEqual(g.roles,['walas']);
  const elements=e.open('penilaian-walas');
  assert.deepEqual(elements.filter(el=>el.className==='nav-section-label').map(el=>el.textContent),['Akademik','Kegiatan','Kesiswaan','Rapor']);
  assert(e.sidebar.children.some(el=>el.innerHTML.includes('Penilaian & Rapor')));
  assert(!groups.some(g=>g.id==='akademik-walas'));
  assert(g.items.find(i=>i.id==='leger').label==='Input Nilai');
  assert(g.items.find(i=>i.id==='rapor').label==='Cetak Rapor');
});
test('Walas: render berulang tidak menggandakan menu, proyeksi tidak mengubah registry, klik Leger bekerja',()=>{
  const e=env('walas');
  for(let n=0;n<3;n++)e.open('penilaian-walas');
  const before=e.get('JSON.stringify(MODULE_GROUPS)');
  const visible=e.groups().flatMap(g=>g.items.map(i=>i.id));
  for(const id of ids)assert.equal(visible.filter(i=>i===id).length,1,id);
  assert.equal(e.get('JSON.stringify(MODULE_GROUPS)'),before);
  const menu=e.open('penilaian-walas').find(el=>el.innerHTML.includes('<span>Leger Kelas</span>'));
  assert(menu&&menu.onclick);menu.onclick();
  assert.deepEqual(e.calls,['leger-kelas']);assert.equal(e.get('openGroupId'),'penilaian-walas');
  assert.equal(e.get('activeModule'),'leger-kelas');
});
test('Guru: menu tidak berubah, termasuk setelah berganti akun Walas → Guru',()=>{
  const e=env('guru');
  function check(){
    assert.equal(e.ctx.cqWalasMenuGroups(),null);
    assert(e.open('pembelajaran-guru').some(el=>el.innerHTML.includes('Input Nilai')));
    assert(!e.sidebar.children.some(el=>el.innerHTML.includes('Penilaian & Rapor')));
    assert(!e.sidebar.children.flatMap(el=>el.children).some(el=>el.className==='nav-section-label'));
  }
  check();e.ctx.currentUser.role='walas';e.open('penilaian-walas');assert(e.groups());
  e.ctx.currentUser.role='guru';check();
});
