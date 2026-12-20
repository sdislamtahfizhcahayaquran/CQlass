/* Aggregate only the authorized, complete report_export snapshot. No additional API or write. */
(function(root){
'use strict';
const str=v=>String(v??'').trim();
const norm=v=>str(v).toLowerCase();
const num=v=>Number.isFinite(Number(v))?Number(v):0;
const arr=v=>Array.isArray(v)?v:[];
const cmp=(a,b)=>str(a).localeCompare(str(b),'id',{numeric:true});
const rank=(a,k='n')=>a.sort((x,y)=>num(y[k])-num(x[k])||cmp(x.kelas||x.jenis||x.nama||x.jam||x.hari||x.bulan||x.alasan||x.rentang,y.kelas||y.jenis||y.nama||y.jam||y.hari||y.bulan||y.alasan||y.rentang));
function aggregate(d,filter){
 if(d?.complete!==true)throw Error('Data laporan belum lengkap.');
 const scope=x=>(!filter.classId||x.class_id===filter.classId)&&str(x.date)>=filter.from&&str(x.date)<=filter.to;
 const cls=new Map(), types={pelanggaran:new Map(),reward:new Map()}, details={pelanggaran:new Map(),reward:new Map()}, lateStudents=new Map(),hours=new Map(),minutes=new Map(),days=new Map(),months=new Map(),reasons=new Map(),reports=new Map();
 function klass(x){const id=str(x.class_id||x.id)||'unknown';if(!cls.has(id))cls.set(id,{kelas:str(x.class_name||x.name)||'Tanpa kelas',students:new Set(),days:new Set(),att:{total:0,hadir:0,sakit:0,izin:0,terlambat:0,alfa:0,lainnya:0},vi:{total:0,telat:0,poin:0,students:new Set()},rw:{total:0,poin:0,students:new Set()},late:{kejadian:0,students:new Set()},report:{catatan_walas:0,kasus:0,masalah_kelas:0,dukungan:0}});return cls.get(id)}
 function bump(map,key,initial){if(!map.has(key))map.set(key,{...initial,n:0});const v=map.get(key);v.n++;return v}
 for(const c of arr(d.classes))if(!filter.classId||c.id===filter.classId)klass(c);
 for(const x of arr(d.roster))if(!filter.classId||x.class_id===filter.classId){if(x.student_id)klass(x).students.add(x.student_id)}
 for(const x of arr(d.attendance_days).filter(scope))klass(x).days.add(x.date);
 for(const x of arr(d.attendance).filter(scope)){const c=klass(x),s=norm(x.status);c.days.add(x.date);c.att.total++;const k=/^(hadir|present)$/.test(s)?'hadir':/^(telat|terlambat|late)$/.test(s)?'terlambat':/^(sakit|sick)$/.test(s)?'sakit':/^(izin|excused)$/.test(s)?'izin':/^(alpha|alpa|alfa|unexcused|tanpa keterangan)$/.test(s)?'alfa':'lainnya';c.att[k]++}
 let known=0,lateTotal=0;
 for(const [kind,source,name] of [['pelanggaran',d.violations,'violation_name'],['reward',d.rewards,'reward_name']]){
  for(const x of arr(source).filter(scope)){const c=klass(x),v=kind==='reward'?c.rw:c.vi,jenis=str(x[name])||'Tidak diketahui',kategori=str(x.category)||'Tidak diketahui';v.total++;v.poin+=num(x.points);if(x.student_id)v.students.add(x.student_id);
   const t=bump(types[kind],JSON.stringify([jenis,kategori]),{jenis,kategori,poin:0,students:new Set()});t.poin+=num(x.points);if(x.student_id)t.students.add(x.student_id);
   bump(details[kind],JSON.stringify([x.class_id,jenis]),{kelas:c.kelas,jenis});
   if(kind!=='pelanggaran'||!['telat','terlambat'].includes(norm(jenis)))continue;
   v.telat++;c.late.kejadian++;lateTotal++;
   if(x.student_id){c.late.students.add(x.student_id);bump(lateStudents,JSON.stringify([x.student_id,x.class_id]),{nama:str(x.student_name)||'Tidak diketahui',kelas:c.kelas})}
   const note=str(x.note),match=note.match(/(?:^|[;\n])\s*(?:jam|pukul|waktu datang)\s*[:=]?\s*([01]?\d|2[0-3])[:.]([0-5]\d)\b/i);
   if(match){known++;const h=Number(match[1]),m=Number(match[2]),fmt=n=>String(n).padStart(2,'0'),start=Math.floor(m/15)*15;const slot=fmt(h)+':'+fmt(start);const hour=fmt(h)+':00–'+fmt(h)+':59';const b=bump(hours,hour,{rentang:hour,dari_catatan:0});b.dari_catatan++;bump(minutes,slot,{jam:slot})}
   const date=str(x.date);const dt=new Date(date+'T12:00:00Z');if(!isNaN(dt)) {const hari=new Intl.DateTimeFormat('id-ID',{weekday:'long',timeZone:'UTC'}).format(dt);bump(days,hari,{hari});bump(months,date.slice(0,7),{bulan:date.slice(0,7)})}
   const reason=note.match(/\balasan\s*[:=]\s*([^\n;]+)/i);const alasan=reason?str(reason[1]):'Alasan tidak terstruktur / tidak dicatat';bump(reasons,alasan,{alasan});
  }
 }
 function report(x,key,sumber,jenis){const c=klass(x);c.report[key]++;bump(reports,JSON.stringify([sumber,jenis]),{sumber,jenis})}
 for(const x of arr(d.cases).filter(scope))report(x,'catatan_walas','Catatan walas',str(x.category)||'Tidak diketahui');
 for(const x of arr(d.affairs).filter(scope)){const t=norm(x.record_type),key=({kasus:'kasus',pembinaan:'kasus',catatan_siswa:'catatan_walas',masalah_kelas:'masalah_kelas',dukungan:'dukungan'})[t];if(typeof key==='string')report(x,key,({catatan_walas:'Catatan siswa',kasus:'Kasus/pembinaan',masalah_kelas:'Masalah kelas',dukungan:'Dukungan'})[key],t.replaceAll('_',' '))}
 const c=[...cls.values()],groups=k=>rank([...types[k].values()].map(({students,...v})=>({...v,siswa:students.size})));
 return {kehadiran:c.map(x=>({kelas:x.kelas,siswa:x.students.size,hari:x.days.size,...x.att})),pelanggaran_kelas:c.map(x=>({kelas:x.kelas,total:x.vi.total,telat:x.vi.telat,poin:x.vi.poin,siswa:x.vi.students.size})),pelanggaran_jenis:groups('pelanggaran'),pelanggaran_kelas_jenis:rank([...details.pelanggaran.values()]),reward_kelas:c.map(x=>({kelas:x.kelas,siswa:x.students.size,total:x.rw.total,poin:x.rw.poin,siswa_penerima:x.rw.students.size})),reward_jenis:groups('reward'),reward_kelas_jenis:rank([...details.reward.values()]),telat_kelas:c.map(x=>({kelas:x.kelas,siswa_kelas:x.students.size,siswa_telat:x.late.students.size,kejadian:x.late.kejadian})),telat_jam:rank([...hours.values()]),telat_jam_menit:rank([...minutes.values()]),telat_hari:rank([...days.values()]),telat_bulan:rank([...months.values()]),telat_alasan:rank([...reasons.values()]),telat_siswa:rank([...lateStudents.values()]),telat_jam_ringkas:{kejadian:lateTotal,jam_diketahui:known,jam_dari_catatan:known},laporan_kelas:c.map(x=>({kelas:x.kelas,...x.report})),laporan_jenis:rank([...reports.values()])};
}
const api={aggregate};if(typeof module==='object'&&module.exports)module.exports=api;else root.CQKesiswaanRekap=api;
})(typeof window!=='undefined'?window:globalThis);
