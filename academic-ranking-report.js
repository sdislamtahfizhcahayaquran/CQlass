(function(){'use strict';if(window.__cqAcademicRankingReportV3)return;window.__cqAcademicRankingReportV3=true;
const BASE=(typeof SUPABASE_URL!=='undefined'?SUPABASE_URL:'https://lmglkxzemtvxcgktiord.supabase.co'),KEY=(typeof SUPABASE_PUBLISHABLE_KEY!=='undefined'?SUPABASE_PUBLISHABLE_KEY:'sb_publishable_3HyNVUYXakILMKo2SK-DJw_ka7-Yx93'),API=BASE+'/functions/v1/academic-ranking-report';
const E=v=>String(v??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m])),tok=()=>{try{return typeof getAuthToken==='function'?getAuthToken():(localStorage.getItem('cqlass_session_token')||'')}catch(_){return''}};
function css(){if(document.getElementById('cq-rank2-css'))return;let s=document.createElement('style');s.id='cq-rank2-css';s.textContent='.cqr{max-width:1200px;margin:auto;color:#17343a}.cqr h2{margin:0;font-size:21px}.cqr-sub{font-size:11px;color:#71868a;margin-top:4px}.cqr-head{display:flex;justify-content:space-between;gap:12px;align-items:end;margin-bottom:13px}.cqr-card{background:#fff;border:1px solid #dfe9ee;border-radius:14px;padding:14px}.cqr-tabs,.cqr-filter{display:flex;gap:7px;flex-wrap:wrap;margin-bottom:11px}.cqr-btn{border:1px solid #d8e3eb;background:#f6f9fb;border-radius:9px;padding:8px 11px;font:800 11px inherit;cursor:pointer;color:#486675}.cqr-btn.on{background:#0c8279;color:#fff;border-color:#0c8279}.cqr select{height:36px;border:1px solid #cedde6;border-radius:9px;padding:0 10px;background:#fff;font:700 11px inherit}.cqr-kpis{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin-bottom:11px}.cqr-kpi{background:#f5f8fb;border-radius:10px;padding:9px}.cqr-kpi b{display:block;font-size:16px;color:#173f67}.cqr-kpi span{font-size:9.5px;color:#71868a}.cqr-table{overflow:auto;border:1px solid #e1e9ee;border-radius:10px}.cqr table{width:100%;border-collapse:collapse;min-width:850px}.cqr th,.cqr td{padding:8px 9px;border-bottom:1px solid #e8eef2;font-size:10.5px;text-align:left}.cqr th{background:#eef4f8;position:sticky;top:0}.cqr .num{text-align:center}.cqr-star{display:inline-block;padding:4px 7px;border-radius:999px;background:#e0ecf9;color:#245f9d;font-weight:900}.cqr-link{font-weight:800;color:#245f9d;cursor:pointer}.cqr-detail td{background:#f8fafc}.cqr-scores{display:flex;gap:6px;flex-wrap:wrap}.cqr-score{background:#fff;border:1px solid #dfe8ee;border-radius:8px;padding:5px 7px}.cqr-score b{color:#173f67}.cqr-best{font-weight:900;color:#173f67}@media(max-width:700px){.cqr-kpis{grid-template-columns:1fr 1fr}.cqr-head{display:block}}';document.head.appendChild(s)}
let S={period:'ASAS',basis:'class',level:'grade',grade:1,classId:'',subject:'',open:'',data:null,cache:{}};
const RK={school:{cls:'school_rank',sub:'rs',n:'school_n'},grade:{cls:'grade_rank',sub:'rg',n:'grade_n'},class:{cls:'class_rank',sub:'rc',n:'class_n'}};
async function req(period){const h={'Content-Type':'application/json','apikey':KEY,'Authorization':'Bearer '+KEY},t=tok();if(t)h['x-session-token']=t;const r=await fetch(API,{method:'POST',headers:h,body:JSON.stringify({action:'list',period})}),d=await r.json().catch(()=>({}));if(!r.ok||d.success===false)throw Error(d.error||'ranking_load_failed');return d}
function css3(){if(document.getElementById('cq-rank3-css'))return;const s=document.createElement('style');s.id='cq-rank3-css';s.textContent='.cqr-row{display:flex;gap:16px;flex-wrap:wrap;margin-bottom:11px}.cqr-grp{min-width:0}.cqr-lab{font-size:10px;font-weight:800;color:#71868a;margin:0 0 5px;text-transform:uppercase;letter-spacing:.04em}.cqr-note{font-size:11px;color:#486675;background:#f5f8fb;border-radius:10px;padding:9px 11px;margin-bottom:11px;line-height:1.5}.cqr-tabs{margin-bottom:0}.cqr .num{text-align:right}';document.head.appendChild(s)}
function scope(){let a=S.data?.rows||[];if(S.level==='grade')a=a.filter(x=>+x.grade_level===+S.grade);else if(S.level==='class')a=a.filter(x=>String(x.class_id)===String(S.classId));return a}
function subjOptions(a){const m=new Map;for(const x of a)for(const v of (x.subject_scores||[]))if(!m.has(v.k))m.set(v.k,v.n);return[...m].map(([k,n])=>({k,n})).sort((p,q)=>String(p.n).localeCompare(String(q.n),'id'))}
function sv(x,k){return(x.subject_scores||[]).find(v=>v.k===k)}
const byName=(p,q)=>String(p.student_name).localeCompare(String(q.student_name),'id');
function viewRows(a){
  if(S.basis==='class'){const f=RK[S.level].cls;return a.slice().sort((p,q)=>(p.complete===q.complete?0:p.complete?-1:1)||(p[f]||1e9)-(q[f]||1e9)||byName(p,q))}
  const f=RK[S.level].sub;return a.filter(x=>sv(x,S.subject)).sort((p,q)=>sv(p,S.subject)[f]-sv(q,S.subject)[f]||byName(p,q))}
const f2=v=>Number(v||0).toFixed(2),dash=v=>v===null||v===undefined?'-':v;
function paint(c){
  const homeroom=S.data?.scope==='homeroom',all=S.data?.rows||[],a=scope(),opts=subjOptions(a);
  if(S.basis==='subject'&&!opts.some(o=>o.k===S.subject))S.subject=opts[0]?.k||'';
  const v=viewRows(a),fm=S.data?.formula||'',cls=S.data?.classes||[];
  let kp;
  if(S.basis==='class'){const done=v.filter(x=>x.complete),n=done.length?done[0][RK[S.level].n]:0,avg=done.length?done.reduce((s,x)=>s+Number(x.average),0)/done.length:0,top=done.length?Math.max(...done.map(x=>Number(x.average))):0,sub=new Set(a.flatMap(x=>(x.subject_scores||[]).map(y=>y.k))).size;
    kp=[[v.length,'Jumlah siswa'],[n,'Peserta ranking'],[sub,'Jumlah mapel'],[f2(avg),'Rata-rata'],[f2(top),'Rata-rata tertinggi']]}
  else{const vals=v.map(x=>sv(x,S.subject).v),avg=vals.length?vals.reduce((s,n)=>s+n,0)/vals.length:0;
    kp=[[v.length,'Jumlah siswa'],[f2(avg),'Rata-rata nilai'],[vals.length?Math.max(...vals):'-','Nilai tertinggi'],[vals.length?Math.min(...vals):'-','Nilai terendah']]}
  const lv=[['school','Satu Sekolah'],['grade','Per Angkatan'],['class','Per Kelas']].filter(x=>!(homeroom&&x[0]==='school'));
  if(homeroom&&S.level==='school')S.level='grade';
  const sel=S.level==='grade'?'<select id="cqr-grade">'+[1,2,3,4,5,6].map(g=>'<option value="'+g+'" '+(g===+S.grade?'selected':'')+'>Angkatan Kelas '+g+'</option>').join('')+'</select>':S.level==='class'?'<select id="cqr-class">'+cls.map(x=>'<option value="'+E(x.id)+'" '+(String(x.id)===String(S.classId)?'selected':'')+'>'+E(x.name)+'</option>').join('')+'</select>':'<div class="cqr-sub" style="margin:0">Seluruh siswa kelas 1-6.</div>';
  const subSel=S.basis==='subject'?'<div class="cqr-grp"><div class="cqr-lab">Mapel</div><select id="cqr-subj">'+opts.map(o=>'<option value="'+E(o.k)+'" '+(o.k===S.subject?'selected':'')+'>'+E(o.n)+'</option>').join('')+'</select></div>':'';
  const note=S.period==='PTS'?'Nilai PTS dihitung dari Tugas dan TP yang sudah terisi ('+E(fm)+'), jadi ikut berubah bila guru menambah nilai sesudah PTS.':'Nilai ASAS = '+E(fm)+'.';
  const note2=S.basis==='class'?' Ranking jumlah semua mapel hanya untuk siswa yang semua mapelnya sudah bernilai; nilai sama = ranking sama. Satu sekolah diurutkan dari rata-rata karena jumlah mapel tiap angkatan berbeda.':' Mapel yang namanya sama digabung untuk ranking satu sekolah; nilai sama = ranking sama.';
  const head=S.basis==='class'?'<tr><th class="num">Rank</th><th>Nama Siswa</th><th>Kelas</th><th class="num">Jumlah Nilai</th><th class="num">Rata-rata</th><th class="num">Rank Kelas</th><th class="num">Rank Angkatan</th><th class="num">Rank Sekolah</th><th>Catatan</th></tr>':'<tr><th class="num">Rank</th><th>Nama Siswa</th><th>Kelas</th><th class="num">Nilai</th><th class="num">Rank Kelas</th><th class="num">Rank Angkatan</th><th class="num">Rank Sekolah</th></tr>';
  const rowsHtml=v.map(x=>{
    let tr;
    if(S.basis==='class'){const r=x[RK[S.level].cls];tr='<tr><td class="num"><b>'+dash(r)+'</b></td><td><span class="cqr-link" data-student="'+E(x.student_id)+'">'+E(x.student_name)+'</span></td><td>'+E(x.class_name)+'</td><td class="num"><b>'+x.total+'</b></td><td class="num">'+f2(x.average)+'</td><td class="num">'+dash(x.class_rank)+'</td><td class="num">'+dash(x.grade_rank)+'</td><td class="num">'+dash(x.school_rank)+'</td><td>'+(x.complete?'Lengkap':'Belum lengkap: '+(x.missing_subjects||[]).map(E).join(', '))+'</td></tr>';
      if(S.open===x.student_id)tr+='<tr class="cqr-detail"><td colspan="9"><div class="cqr-scores">'+(x.subject_scores||[]).map(y=>'<span class="cqr-score">'+E(y.n)+' <b>'+y.v+'</b></span>').join('')+'</div></td></tr>'}
    else{const y=sv(x,S.subject);tr='<tr><td class="num"><b>'+y[RK[S.level].sub]+'</b></td><td>'+E(x.student_name)+'</td><td>'+E(x.class_name)+'</td><td class="num"><b>'+y.v+'</b></td><td class="num">'+y.rc+'</td><td class="num">'+y.rg+'</td><td class="num">'+y.rs+'</td></tr>'}
    return tr}).join('');
  const none=S.basis==='subject'&&!opts.length?'<div class="cqr-sub" style="padding:12px">Belum ada nilai mapel pada '+(S.period==='PTS'?'PTS':'ASAS')+' untuk pilihan ini.</div>':'';
  c.innerHTML='<div class="cqr"><div class="cqr-head"><div><h2>Rekapan Nilai & Ranking</h2><div class="cqr-sub">Pilih penilaian, dasar ranking, lalu tingkat ranking.</div></div><div class="cqr-sub">TA '+E(S.data?.academic_year||'-')+' · Semester '+E(S.data?.semester_no||'-')+'</div></div><div class="cqr-card">'
   +'<div class="cqr-row"><div class="cqr-grp"><div class="cqr-lab">Penilaian</div><div class="cqr-tabs" style="margin:0">'+[['PTS','PTS'],['ASAS','ASAS']].map(x=>'<button class="cqr-btn '+(S.period===x[0]?'on':'')+'" data-period="'+x[0]+'">'+x[1]+'</button>').join('')+'</div></div>'
   +'<div class="cqr-grp"><div class="cqr-lab">Ranking berdasarkan</div><div class="cqr-tabs" style="margin:0">'+[['class','Kelas (semua mapel)'],['subject','Mapel']].map(x=>'<button class="cqr-btn '+(S.basis===x[0]?'on':'')+'" data-basis="'+x[0]+'">'+x[1]+'</button>').join('')+'</div></div></div>'
   +'<div class="cqr-row"><div class="cqr-grp"><div class="cqr-lab">Tingkat ranking</div><div class="cqr-tabs" style="margin:0">'+lv.map(x=>'<button class="cqr-btn '+(S.level===x[0]?'on':'')+'" data-level="'+x[0]+'">'+x[1]+'</button>').join('')+'</div></div><div class="cqr-grp"><div class="cqr-lab">&nbsp;</div>'+sel+'</div>'+subSel+'</div>'
   +'<div class="cqr-note">'+note+note2+'</div><div class="cqr-kpis">'+kp.map(x=>'<div class="cqr-kpi"><b>'+x[0]+'</b><span>'+x[1]+'</span></div>').join('')+'</div>'
   +'<div class="cqr-table"><table><thead>'+head+'</thead><tbody>'+rowsHtml+'</tbody></table>'+none+'</div></div></div>';
  c.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{if(S.period!==b.dataset.period){S.period=b.dataset.period;S.open='';load(c)}});
  c.querySelectorAll('[data-basis]').forEach(b=>b.onclick=()=>{S.basis=b.dataset.basis;S.open='';paint(c)});
  c.querySelectorAll('[data-level]').forEach(b=>b.onclick=()=>{S.level=b.dataset.level;if(S.level==='class'&&!S.classId)S.classId=S.data?.classes?.[0]?.id||'';S.open='';paint(c)});
  c.querySelectorAll('[data-student]').forEach(el=>el.onclick=()=>{S.open=S.open===el.dataset.student?'':el.dataset.student;paint(c)});
  c.querySelector('#cqr-grade')?.addEventListener('change',e=>{S.grade=+e.target.value;S.open='';paint(c)});
  c.querySelector('#cqr-class')?.addEventListener('change',e=>{S.classId=e.target.value;S.open='';paint(c)});
  c.querySelector('#cqr-subj')?.addEventListener('change',e=>{S.subject=e.target.value;paint(c)})}
async function load(c){css();css3();c.innerHTML='<div class="cqr-card">Memuat rekapan nilai '+E(S.period)+'...</div>';
  try{S.data=await req(S.period);if(S.data?.scope==='homeroom'&&S.level==='school')S.level='grade';if(!S.classId||!(S.data?.classes||[]).some(x=>String(x.id)===String(S.classId)))S.classId=S.data?.classes?.[0]?.id||'';paint(c)}
  catch(e){c.innerHTML='<div class="cqr-card">Rekapan nilai gagal dimuat: '+E(e?.message||e||'error')+'</div>';console.error('Academic ranking render failed',e)}}
function install(){
  // Sidebar registration is owned by academic-sidebar-clean-v1.js.
  // This module only exposes its renderer to avoid duplicate Ranking items.
  window.renderAcademicRankingReport=load;
  return true;
}
install();
})();
