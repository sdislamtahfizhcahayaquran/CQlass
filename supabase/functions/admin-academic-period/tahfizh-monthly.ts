// CQlass — Upload Data Tahfizh bulanan (route /admin-academic-period/tahfizh-monthly).
// Excel dari aplikasi tahfizh dibaca di browser (sheet "Data Individu"); nama siswa dicocokkan di browser,
// server hanya menerima student_id yang terdaftar aktif di tahun ajaran aktif. Dipakai Bintang Tahfizh Rapor Semester.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.55.0';
const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,apikey,content-type,x-session-token','Access-Control-Allow-Methods':'POST,OPTIONS'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json','Cache-Control':'no-store'}});
const text=(v:unknown)=>String(v??'').trim(),low=(v:unknown)=>text(v).toLowerCase();
function key(){const packed=Deno.env.get('SUPABASE_SECRET_KEYS');if(packed){try{const k=JSON.parse(packed).default;if(k)return k}catch{}}return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||Deno.env.get('SUPABASE_SECRET_KEY')!}
const db=createClient(Deno.env.get('SUPABASE_URL')!,key(),{auth:{persistSession:false}});
async function rows(q:any){const r=await q;if(r.error)throw r.error;return r.data}
async function all(make:()=>any){const out:any[]=[];for(let from=0;;from+=1000){const part=await rows(make().range(from,from+999));out.push(...(part||[]));if(!part||part.length<1000)return out}}
const INACTIVE=['inactive','nonaktif','disabled','blocked','blokir'];
const LEFT=['nonaktif','inactive','disabled','blokir','blocked','keluar','lulus'];
export const TAHFIZH_UPLOAD_ROLES=['admin','kabid_quran'];
const normRole=(v:unknown)=>low(v).replace(/[-\s]+/g,'_');
function fail(message:string):never{throw new Error('VALIDATION:'+message)}

async function account(req:Request){const token=text(req.headers.get('x-session-token'));if(!token)return null;const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token));const hash=[...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');const session=await rows(db.from('user_sessions').select('user_account_id,expires_at,revoked_at').eq('token_hash',hash).maybeSingle());if(!session||session.revoked_at||!session.expires_at||Date.parse(session.expires_at)<=Date.now())return null;const a=await rows(db.from('user_accounts').select('id,teacher_id,username,status').eq('id',session.user_account_id).maybeSingle());if(!a||INACTIVE.includes(low(a.status)))return null;return a}
async function allowed(a:any){if(low(a.username)==='admin')return true;const [acc,tr]=await Promise.all([rows(db.from('user_account_roles').select('role_code,role').eq('user_account_id',a.id).eq('is_active',true)),a.teacher_id?rows(db.from('user_roles').select('role_code').eq('teacher_id',a.teacher_id).eq('is_active',true)):Promise.resolve([])]);return[...(acc||[]),...(tr||[])].some((r:any)=>TAHFIZH_UPLOAD_ROLES.includes(normRole(r.role_code||r.role)))}
async function activePeriod(){const year=await rows(db.from('academic_years').select('id,name').eq('is_active',true).single());const sem=await rows(db.from('semesters').select('semester_no').eq('academic_year_id',year.id).eq('is_active',true).single());return{year,semester_no:Number(sem.semester_no)}}
// Juli–Desember = semester 1, Januari–Juni = semester 2.
export const semesterOfMonth=(m:number)=>m>=7?1:2;
const numOrNull=(v:any,label:string)=>{if(v===null||v===undefined||text(v)==='')return null;const n=Number(String(v).replace(',','.'));if(!Number.isFinite(n)||Math.abs(n)>100000)fail(`${label} harus angka.`);return n};
const short=(v:any,max=120)=>{const s=text(v);return s?s.slice(0,max):null};
export function cleanRow(r:any){if(!r||typeof r!=='object'||Array.isArray(r))fail('Format baris tidak valid.');const persen=numOrNull(r.persen,'% pencapaian');if(persen!==null&&(persen<0||persen>100))fail('% pencapaian tidak wajar.');
 return{student_id:text(r.student_id),musyrif:short(r.musyrif),target_kelas:numOrNull(r.target_kelas,'Target kelas'),target_lp:numOrNull(r.target_lp,'Target LP'),target_bulan:numOrNull(r.target_bulan,'Target bulan'),surah:short(r.surah),capaian_bulan:numOrNull(r.capaian_bulan,'Capaian bulan'),total_capaian:numOrNull(r.total_capaian,'Total capaian'),zona:short(r.zona,40),persen,status:short(r.status,40),juz:short(r.juz,40),kuadran:short(r.kuadran,20)}}

// Kelas aktif + siswanya, untuk pencocokan nama di browser.
async function roster(p:any){const classes=await rows(db.from('classes').select('id,name,grade_level').eq('academic_year_id',p.year.id).eq('is_active',true).order('grade_level').order('name'));
 const en=await all(()=>db.from('student_enrollments').select('student_id,class_id').eq('academic_year_id',p.year.id).eq('semester_no',p.semester_no).eq('is_active',true).order('student_id',{ascending:true}));
 const ids=[...new Set(en.map((e:any)=>text(e.student_id)))];const st:any[]=[];for(let i=0;i<ids.length;i+=300)st.push(...(await rows(db.from('students').select('id,full_name,nis,status').in('id',ids.slice(i,i+300)))));
 const sm=new Map(st.filter((s:any)=>!LEFT.includes(low(s.status))).map((s:any)=>[text(s.id),s]));const by=new Map<string,any[]>();
 for(const e of en){const s:any=sm.get(text(e.student_id));if(!s)continue;const c=text(e.class_id);if(!by.has(c))by.set(c,[]);by.get(c)!.push({id:text(s.id),name:text(s.full_name),nis:text(s.nis)})}
 return(classes||[]).map((c:any)=>({id:text(c.id),name:text(c.name),grade_level:Number(c.grade_level)||null,students:(by.get(text(c.id))||[]).sort((a:any,b:any)=>a.name.localeCompare(b.name,'id'))}))}
async function summary(p:any){const r=await all(()=>db.from('tahfizh_monthly_uploads').select('month_no,semester_no,persen,source_file,updated_at').eq('academic_year_id',p.year.id).order('id',{ascending:true}));const m=new Map<number,any>();
 for(const x of r){const k=Number(x.month_no);const o=m.get(k)||{month_no:k,semester_no:Number(x.semester_no),students:0,over100:0,updated_at:'',source_file:''};o.students++;if(Number(x.persen)>1)o.over100++;if(text(x.updated_at)>o.updated_at){o.updated_at=text(x.updated_at);o.source_file=text(x.source_file)}m.set(k,o)}
 const order=(k:number)=>k>=7?k-7:k+5;return[...m.values()].sort((a,b)=>order(a.month_no)-order(b.month_no))}

export async function handleTahfizhMonthly(req:Request){if(req.method==='OPTIONS')return new Response('ok',{headers});if(req.method!=='POST')return reply({success:false,error:'method_not_allowed'},405);try{
 const user=await account(req);if(!user)return reply({success:false,error:'Sesi login tidak valid.'},401);
 if(!(await allowed(user)))return reply({success:false,error:"Akses khusus Admin dan Kabid Qur'an."},403);
 const b=await req.json().catch(()=>({}));const action=text(b.action)||'bootstrap';
 if(!['bootstrap','save'].includes(action))return reply({success:false,error:'Aksi tidak dikenal.'},400);
 const p=await activePeriod();
 if(action==='bootstrap')return reply({success:true,academic_year:p.year.name,academic_year_id:p.year.id,semester_no:p.semester_no,classes:await roster(p),months:await summary(p)});
 if(b.academic_year_id!==p.year.id)return reply({success:false,error:'Tahun ajaran berubah. Muat ulang halaman.'},409);
 const month=Number(b.month_no);if(!Number.isInteger(month)||month<1||month>12)fail('Bulan tidak valid.');
 const list=Array.isArray(b.rows)?b.rows:fail('Format data tidak valid.');if(!list.length)fail('Tidak ada baris untuk disimpan.');if(list.length>900)fail('Baris terlalu banyak (maks. 900).');
 const cls=await roster(p);const home=new Map<string,string>();for(const c of cls)for(const s of c.students)home.set(s.id,c.id);
 const seen=new Set<string>();const now=new Date().toISOString(),file=text(b.source_file).slice(0,200)||null;
 const out=list.map((r:any)=>{const c=cleanRow(r);if(!home.has(c.student_id))fail('Ada siswa yang tidak terdaftar aktif di tahun ajaran ini. Muat ulang halaman.');if(seen.has(c.student_id))fail('Satu siswa terpilih lebih dari sekali. Periksa pilihan nama.');seen.add(c.student_id);
  return{...c,class_id:home.get(c.student_id),academic_year_id:p.year.id,semester_no:semesterOfMonth(month),month_no:month,source_file:file,uploaded_by:user.id,updated_at:now}});
 for(let i=0;i<out.length;i+=300){const{error}=await db.from('tahfizh_monthly_uploads').upsert(out.slice(i,i+300),{onConflict:'student_id,academic_year_id,month_no'});if(error)throw error}
 return reply({success:true,saved:out.length,months:await summary(p)});
 }catch(e){const msg=text((e as any)?.message);if(msg.startsWith('VALIDATION:'))return reply({success:false,error:msg.slice(11)},400);console.error('tahfizh-monthly',e);return reply({success:false,error:'Tidak dapat memproses data tahfizh. Silakan muat ulang atau coba kembali.'},500)}}
