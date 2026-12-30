(()=>{
const URL_='https://lmglkxzemtvxcgktiord.supabase.co/functions/v1/parent-inbox';
const tok=()=>localStorage.getItem('cqlass_session_token')||'';
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const api=async(action,x={})=>{const r=await fetch(URL_,{method:'POST',headers:{'content-type':'application/json','x-session-token':tok()},body:JSON.stringify({action,...x})});const j=await r.json();if(!r.ok)throw Error(j.error||'Gagal');return j};
const btn=document.createElement('button');btn.textContent='Laporan Ortu';
btn.style.cssText='position:fixed;left:14px;bottom:14px;z-index:9000;display:none;padding:12px 18px;border:0;border-radius:24px;background:#055c3c;color:#fff;font:bold 14px Tahoma,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.3)';
const box=document.createElement('div');box.style.cssText='position:fixed;inset:0;z-index:9001;display:none;overflow:auto;background:#f4f7f5;color:#15211c;font:14px/1.5 Tahoma,sans-serif;padding:16px';
let D,tab='Pesan',urut='belum',H,M;
const kls=async(x)=>{const r=await fetch(URL_.replace('parent-inbox','parent-class'),{method:'POST',headers:{'x-session-token':tok()},body:JSON.stringify(x)});const j=await r.json();if(!r.ok)throw Error(j.error);return j};
const IN='width:100%;padding:10px;margin-top:8px;box-sizing:border-box';
function materiView(){
 return `<form id="materi">${card('Bagikan materi',`<div><select name="class_id" required style="${IN}">${M.kelas.map(k=>`<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select><input name="mapel" list="mp" placeholder="Mata pelajaran" required style="${IN}"><datalist id="mp">${[...new Set(M.kelas.flatMap(k=>k.mapel))].map(x=>`<option>${esc(x)}</option>`).join('')}</datalist><input name="judul" placeholder="Judul materi" required style="${IN}"><textarea name="isi" rows="3" placeholder="Penjelasan atau tugas" style="${IN}"></textarea><input name="link" type="url" placeholder="Link lampiran, https:// (opsional)" style="${IN}"><button style="${IN};border:0;background:#055c3c;color:#fff">Bagikan</button></div>`)}</form>`
 +card('Sudah dibagikan',M.post.map(p=>row(esc(p.mapel+': '+p.judul),tb('h',p.id,'Hapus'))).join(''));
}
const ITEM=['Dzikir pagi','Sholat dhuha','Sholat dzuhur','Perbuatan baik','Minum 1 liter','Makan habis','Makan rapi','Kebersihan'];
const school=async(x)=>{const r=await fetch(URL_.replace('parent-inbox','parent-school'),{method:'POST',headers:{'x-session-token':tok()},body:JSON.stringify(x)});const j=await r.json();if(!r.ok)throw Error(j.error);return j};
const cek=(n,l,on)=>`<label style="display:inline-block;margin:6px 14px 0 0"><input type="checkbox" name="${n}" value="${l}" ${on?'checked':''}> ${l}</label>`;
function harian(){
 const lama=Object.values(H.isi)[0]||{},mode=k=>lama[k[0]]===k[1];
 return `<form id="harian">${card('Untuk satu kelas',`<div><textarea name="materi" rows="3" placeholder="Materi pelajaran hari ini" style="width:100%">${esc(lama.Materi||'')}</textarea>${cek('puasa','Hari puasa',mode(['Makan habis','Puasa']))}${cek('cepat','Pulang cepat',mode(['Sholat dzuhur','Di rumah']))}</div>`)}
 ${card('Centang hanya yang TIDAK dilakukan',H.siswa.map(s=>{const d=H.isi[s.id]||{};return `<details style="border-top:1px solid #e3e8e5;padding:8px 0" data-id="${s.id}"><summary>${esc(s.full_name)}</summary>${ITEM.map(i=>cek('tidak',i,d[i]==='Belum')).join('')}${cek('udzur','Udzur sholat',d['Sholat dhuha']==='Udzur')}<input name="catatan" placeholder="Catatan (opsional)" value="${esc(d['Catatan walas']||'')}" style="width:100%;margin-top:6px"></details>`}).join(''))}
 <div style="max-width:760px;margin:auto"><button style="width:100%;padding:14px;border:0;border-radius:12px;background:#055c3c;color:#fff;font-weight:bold">Simpan laporan hari ini</button></div></form>`;
}
async function simpanHarian(f){
 const materi=f.elements.materi.value.trim(),puasa=f.elements.puasa.checked,cepat=f.elements.cepat.checked;
 const rows=[...f.querySelectorAll('details')].map(el=>{const no=[...el.querySelectorAll('[name=tidak]:checked')].map(x=>x.value),udz=el.querySelector('[name=udzur]').checked,cat=el.querySelector('[name=catatan]').value.trim(),data={};
  ITEM.forEach(i=>data[i]=udz&&i.startsWith('Sholat')?'Udzur':puasa&&/Makan|Minum/.test(i)?'Puasa':cepat&&i==='Sholat dzuhur'?'Di rumah':no.includes(i)?'Belum':'Sudah');
  if(materi)data.Materi=materi;if(cat)data['Catatan walas']=cat;return{student_id:el.dataset.id,data}});
 const r=await school({action:'simpan',rows});alert('Tersimpan untuk '+r.ok+' siswa');H=await school({action:'roster'});draw();
}
const card=(t,h)=>`<div style="background:#fff;border-radius:14px;padding:14px;margin:0 auto 12px;max-width:760px"><b>${t}</b>${h||'<div>Belum ada.</div>'}</div>`;
const row=(a,b)=>`<div style="display:flex;justify-content:space-between;gap:10px;padding:5px 0;border-top:1px solid #e3e8e5"><span>${a}</span><span style="text-align:right">${b}</span></div>`;
const tb=(k,v,l,on)=>`<button data-${k}="${v}" style="padding:8px 14px;margin:0 6px 8px 0;border-radius:10px;border:1px solid #055c3c;background:${on?'#055c3c':'#fff'};color:${on?'#fff':'#055c3c'}">${l}</button>`;
const nama=i=>esc(D.nama[i]||'Siswa');
const isi=m=>m.kind==='izin'?`${esc(m.data.alasan)} ${esc(m.data.tanggal)}: ${esc(m.data.ket)}`:m.kind==='jemput'?`${esc(m.data.nama)} (${esc(m.data.hub)})`:`[${esc(String(m.data.tujuan||'').split(/[ :]/)[0])}] ${esc(m.data.jenis)}: ${esc(m.data.pesan)}`;
function view(){
 if(tab==='Materi')return M?materiView():card('Materi','<div>Memuat...</div>');
 if(tab==='Harian')return H?harian():card('Harian','<div>Memuat...</div>');
 if(tab!=='Rekap'){const k={Pesan:'lapor',Izin:'izin',Penjemput:'jemput'}[tab];
  return card(tab,D.msg.filter(m=>m.kind===k).map(m=>row(`<b>${nama(m.student_id)}</b><br>${isi(m)}`,k==='jemput'?'':`${esc(m.status)}<br>${m.status!=='Selesai'?tb('s',m.id+':Diproses','Proses')+tb('s',m.id+':Selesai','Selesai'):''}`)).join(''))}
 const hitung=id=>D.rep.filter(r=>r.student_id===id&&r.report_date.startsWith(D.bulan)).length;
 const belum=D.walas.filter(id=>!D.rep.some(r=>r.student_id===id&&r.report_date===D.hari));
 const rajin=[...D.walas].sort((a,b)=>hitung(b)-hitung(a));
 const week=D.rep.filter(r=>r.report_date>=D.minggu);
 let n=0,ok=0;week.forEach(r=>['Subuh','Ashar','Maghrib','Isya'].forEach(w=>{const v=r.data[w];if(v&&v!=='Udzur'){n++;if(v==='Tepat waktu')ok++}}));
 const bel=week.filter(r=>String(r.data.mapel0||'').trim()).length;
 const pct=(a,b)=>b?Math.round(a/b*100)+'%':'-';
 return card('Rekap 7 hari (dari isian ortu)',row('Laporan masuk',week.length)+row('Sholat tepat waktu di rumah',pct(ok,n))+row('Ada catatan belajar',pct(bel,week.length)))
  +tb('u','belum','Belum isi',urut==='belum')+tb('u','rajin','Paling rajin',urut==='rajin')
  +card(urut==='belum'?'Belum isi hari ini':'Paling rajin bulan ini',(urut==='belum'?belum:rajin).map(id=>row(nama(id),hitung(id)+' hari')).join(''));
}
function draw(){
 const t=['Materi','Pesan','Izin','Penjemput',...(D.walas.length?['Harian','Rekap']:[])];
 box.innerHTML=`<div style="max-width:760px;margin:0 auto 10px;display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0;color:#055c3c">Laporan Orang Tua</h2>${tb('x',1,'Tutup')}</div><div style="max-width:760px;margin:auto">${t.map(x=>tb('t',x,x,x===tab)).join('')}</div>`+view();
}
const muat=async()=>{D=await api('data');if(!D.allowed){D={msg:[],nama:{},walas:[],rep:[]};tab='Materi';draw();M=await kls({action:'kelas'})}draw()};
btn.onclick=async()=>{try{box.style.display='block';box.textContent='Memuat...';await muat()}catch(e){box.style.display='none';alert(e.message)}};
box.onclick=async e=>{const d=e.target.dataset;try{
 if(d.x)box.style.display='none';
 else if(d.h){await kls({action:'hapus',id:+d.h});M=await kls({action:'kelas'});draw()}
 else if(d.t){tab=d.t;draw();if(tab==='Materi'){M=await kls({action:'kelas'});draw()}if(tab==='Harian'){H=await school({action:'roster'});draw()}}
 else if(d.u){urut=d.u;draw()}
 else if(d.s){const[id,status]=d.s.split(':');await api('status',{id:+id,status});await muat()}
}catch(x){alert(x.message)}};
box.addEventListener('submit',async e=>{e.preventDefault();try{if(e.target.id==='materi'){await kls({action:'post',...Object.fromEntries(new FormData(e.target))});alert('Terkirim');M=await kls({action:'kelas'});draw();return}await simpanHarian(e.target);await kls({action:'harian'})}catch(x){alert(x.message)}});
document.body.append(btn,box);
let last=null;
setInterval(async()=>{const t=tok();if(t===last)return;last=t;btn.style.display=box.style.display='none';if(!t)return;
 try{if((await api('cek')).allowed||(await kls({action:'kelas'}).catch(()=>({kelas:[]}))).kelas.length)btn.style.display='block'}catch(e){setTimeout(()=>{last=null},60000)}},5000);
})();
