// CQlass — Invoice pembayaran pelatih ekskul (dipanggil dari index.ts, hanya untuk Kabid Kegiatan / Admin).
// Data otomatis dari extracurricular_sessions (tanggal + materi), extracurricular_session_students (absensi)
// dan extracurricular_assignment_members (peserta). Tarif & rekening dari extracurricular_coach_payment_profiles.
const H={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"content-type, apikey, authorization, x-session-token","Access-Control-Allow-Methods":"POST,OPTIONS","Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-cache, must-revalidate"};
const reply=(b:any,s=200)=>new Response(JSON.stringify(b),{status:s,headers:H});
const txt=(v:any)=>String(v??"").trim();
const low=(v:any)=>txt(v).toLowerCase();
const isDate=(v:any)=>/^\d{4}-\d{2}-\d{2}$/.test(txt(v))&&Number.isFinite(Date.parse(txt(v)+"T00:00:00Z"));
const ATT:any={HADIR:"H",IZIN:"I",SAKIT:"S",ALFA:"A",ALPA:"A"};
export const INVOICE_ACTIONS=["invoice_setup","save_payment_profiles","invoice_preview","invoice_issue","invoice_get","invoice_void"];
function fail(m:string):never{throw new Error("VALIDATION:"+m)}
async function rows(q:any){const r=await q;if(r.error)throw r.error;return r.data||[]}
async function inBatches(sb:any,table:string,select:string,col:string,ids:string[],extra?:(q:any)=>any){const out:any[]=[];const u=[...new Set(ids.filter(Boolean))];for(let i=0;i<u.length;i+=80){let q=sb.from(table).select(select).in(col,u.slice(i,i+80));if(extra)q=extra(q);out.push(...await rows(q))}return out}

async function setup(sb:any,p:any){
  const [ex,asg,prof,inv,unit]=await Promise.all([
    rows(sb.from("extracurriculars").select("id,name,code").eq("is_active",true).order("name")),
    rows(sb.from("extracurricular_coach_assignments").select("id,extracurricular_id,coach_name,assignment_label,sort_order").eq("is_active",true).order("sort_order")),
    rows(sb.from("extracurricular_coach_payment_profiles").select("*")),
    rows(sb.from("extracurricular_invoices").select("id,invoice_no,invoice_year,seq,extracurricular_id,extracurricular_name,date_from,date_to,total,status,created_at").order("created_at",{ascending:false}).limit(200)),
    sb.from("school_units").select("name,principal_name").eq("code","SD").maybeSingle()
  ]);
  const pm=new Map(prof.map((x:any)=>[x.assignment_id,x]));
  const year=new Date().getFullYear(),nextSeq=1+Math.max(0,...inv.filter((x:any)=>x.invoice_year===year).map((x:any)=>Number(x.seq)||0));
  const lastTo:any={};for(const x of inv){if(x.status!=="issued")continue;if(!lastTo[x.extracurricular_id]||x.date_to>lastTo[x.extracurricular_id])lastTo[x.extracurricular_id]=x.date_to}
  return{
    academic_year:p.academic_year,semester_no:p.semester_no,principal_name:txt(unit.data?.principal_name),school_name:txt(unit.data?.name),next_seq:nextSeq,invoice_year:year,
    extracurriculars:ex.map((e:any)=>({id:e.id,name:e.name,last_invoiced_to:lastTo[e.id]||null,assignments:asg.filter((a:any)=>a.extracurricular_id===e.id).map((a:any)=>{const f:any=pm.get(a.id)||{};return{id:a.id,coach_name:a.coach_name,label:a.assignment_label||a.coach_name,payee_name:f.payee_name||"",rate_type:f.rate_type||"per_session",rate_amount:Number(f.rate_amount||0),bank_name:f.bank_name||"",account_number:f.account_number||"",account_holder:f.account_holder||""}})})).filter((e:any)=>e.assignments.length),
    invoices:inv
  };
}

async function saveProfiles(sb:any,a:any,b:any){
  const items=Array.isArray(b.items)?b.items:fail("Format data tidak valid.");if(items.length>300)fail("Data terlalu banyak.");
  const ids=items.map((x:any)=>txt(x.assignment_id));const known=new Set((await inBatches(sb,"extracurricular_coach_assignments","id","id",ids)).map((x:any)=>x.id));
  const now=new Date().toISOString();
  const clean=items.map((x:any)=>{const id=txt(x.assignment_id);if(!known.has(id))fail("Pelatih/kelompok tidak ditemukan.");const rate=Number(x.rate_amount||0);if(!Number.isFinite(rate)||rate<0||rate>1e9)fail("Nominal honor tidak valid.");const acc=txt(x.account_number).replace(/\s+/g,"");if(acc&&!/^[0-9-]{4,30}$/.test(acc))fail("Nomor rekening hanya boleh angka (4–30 digit).");return{assignment_id:id,payee_name:txt(x.payee_name).slice(0,120)||null,rate_type:x.rate_type==="flat"?"flat":"per_session",rate_amount:Math.round(rate),bank_name:txt(x.bank_name).slice(0,60)||null,account_number:acc||null,account_holder:txt(x.account_holder).slice(0,120)||null,updated_by:a.id,updated_at:now}});
  if(clean.length){const {error}=await sb.from("extracurricular_coach_payment_profiles").upsert(clean,{onConflict:"assignment_id"});if(error)throw error}
  return clean.length;
}

// Susun isi invoice per ekskul untuk rentang tanggal.
async function build(sb:any,p:any,exIds:string[],from:string,to:string){
  if(!isDate(from)||!isDate(to)||from>to)fail("Isi rentang tanggal yang benar.");
  const ids=[...new Set(exIds.map(txt).filter(Boolean))];if(!ids.length)fail("Pilih minimal satu ekskul.");if(ids.length>40)fail("Terlalu banyak ekskul.");
  const [ex,asg]=await Promise.all([inBatches(sb,"extracurriculars","id,name","id",ids),inBatches(sb,"extracurricular_coach_assignments","id,extracurricular_id,coach_name,assignment_label,sort_order,is_active","extracurricular_id",ids)]);
  const active=asg.filter((a:any)=>a.is_active).sort((x:any,y:any)=>(x.sort_order||0)-(y.sort_order||0));
  const aids=active.map((a:any)=>a.id);
  const [prof,allSess,mem]=await Promise.all([
    inBatches(sb,"extracurricular_coach_payment_profiles","*","assignment_id",aids),
    inBatches(sb,"extracurricular_sessions","id,assignment_id,session_date,material,photo_path","assignment_id",aids,(q:any)=>q.lte("session_date",to).order("session_date",{ascending:true})),
    inBatches(sb,"extracurricular_assignment_members","assignment_id,student_id,is_active","assignment_id",aids)
  ]);
  const pm=new Map(prof.map((x:any)=>[x.assignment_id,x]));
  const byA=new Map<string,any[]>();for(const s of allSess.sort((x:any,y:any)=>String(x.session_date).localeCompare(String(y.session_date)))){if(!byA.has(s.assignment_id))byA.set(s.assignment_id,[]);byA.get(s.assignment_id)!.push(s)}
  const inRange:any[]=[];for(const [aid,list] of byA)list.forEach((s:any,i:number)=>{s.no=i+1;if(s.session_date>=from&&s.session_date<=to)inRange.push(s)});
  const memA=mem.filter((m:any)=>m.is_active!==false);
  const sids=[...new Set(memA.map((m:any)=>m.student_id))] as string[];
  const [students,enr,att]=await Promise.all([
    inBatches(sb,"students","id,full_name","id",sids),
    inBatches(sb,"student_enrollments","student_id,class_id","student_id",sids,(q:any)=>q.eq("academic_year_id",p.academic_year_id).eq("semester_no",p.semester_no).eq("is_active",true)),
    inBatches(sb,"extracurricular_session_students","session_id,student_id,attendance_status","session_id",inRange.map((s:any)=>s.id))
  ]);
  const classes=await inBatches(sb,"classes","id,name","id",enr.map((e:any)=>e.class_id));
  const sm=new Map(students.map((s:any)=>[s.id,s.full_name])),cn=new Map(classes.map((c:any)=>[c.id,c.name])),sc=new Map(enr.map((e:any)=>[e.student_id,cn.get(e.class_id)||""]));
  const am=new Map(att.map((x:any)=>[`${x.session_id}|${x.student_id}`,ATT[txt(x.attendance_status).toUpperCase()]||txt(x.attendance_status).slice(0,1).toUpperCase()]));
  const exName=new Map(ex.map((e:any)=>[e.id,e.name]));
  const out:any[]=[];
  for(const exid of ids){
    const groups:any[]=[],lines=new Map<string,any>(),warnings:string[]=[];
    for(const a of active.filter((x:any)=>x.extracurricular_id===exid)){
      const f:any=pm.get(a.id)||{},sess=inRange.filter((s:any)=>s.assignment_id===a.id);
      if(!sess.length)continue;
      const payee=txt(f.payee_name)||txt(a.coach_name);
      const studs=memA.filter((m:any)=>m.assignment_id===a.id).map((m:any)=>({id:m.student_id,name:sm.get(m.student_id)||"-",class_name:sc.get(m.student_id)||"",att:sess.map((s:any)=>am.get(`${s.id}|${m.student_id}`)||"-")})).sort((x:any,y:any)=>x.class_name.localeCompare(y.class_name,"id",{numeric:true})||x.name.localeCompare(y.name,"id"));
      groups.push({assignment_id:a.id,coach_name:a.coach_name,label:a.assignment_label||a.coach_name,payee_name:payee,sessions:sess.map((s:any)=>({date:s.session_date,no:s.no,material:txt(s.material),photo_path:s.photo_path||null})),students:studs});
      const rate=Number(f.rate_amount||0),amount=f.rate_type==="flat"?rate:rate*sess.length;
      if(!rate)warnings.push(`Honor ${payee} belum diisi.`);
      if(!txt(f.account_number))warnings.push(`No. rekening ${payee} belum diisi.`);
      const k=low(payee);const l=lines.get(k)||{payee_name:payee,sessions:0,groups:0,amount:0,rate_type:f.rate_type||"per_session",rate_amount:rate,bank_name:txt(f.bank_name),account_number:txt(f.account_number),account_holder:txt(f.account_holder)};
      l.sessions+=sess.length;l.groups++;l.amount+=amount;if(!l.account_number&&txt(f.account_number)){l.account_number=txt(f.account_number);l.bank_name=txt(f.bank_name);l.account_holder=txt(f.account_holder)}
      lines.set(k,l);
    }
    const ls=[...lines.values()],participants=new Set(groups.flatMap((g:any)=>g.students.map((s:any)=>s.id))).size;
    out.push({extracurricular_id:exid,extracurricular_name:exName.get(exid)||"Ekskul",date_from:from,date_to:to,coaches:ls.length,participants,sessions:groups.reduce((n:number,g:any)=>n+g.sessions.length,0),max_sessions:Math.max(0,...ls.map((l:any)=>l.sessions/(l.groups||1))),total:ls.reduce((n:number,l:any)=>n+l.amount,0),lines:ls,groups,warnings:[...new Set(warnings)]});
  }
  return out;
}

// Foto dokumentasi (bucket privat activity-photos): link sementara 6 jam, dibuat saat cetak.
async function withPhotos(sb:any,list:any[]){
  const paths=[...new Set(list.flatMap((x:any)=>(x.groups||[]).flatMap((g:any)=>(g.sessions||[]).map((s:any)=>s.photo_path).filter(Boolean))))] as string[];
  if(!paths.length)return list;
  const urls=new Map<string,string>();
  for(let i=0;i<paths.length;i+=100){const {data,error}=await sb.storage.from("activity-photos").createSignedUrls(paths.slice(i,i+100),21600);if(error){console.error("photos",error);continue}for(const d of data||[])if(d.path&&d.signedUrl)urls.set(d.path,d.signedUrl)}
  for(const x of list)for(const g of x.groups||[])for(const s of g.sessions||[])s.photo_url=s.photo_path?urls.get(s.photo_path)||"":"";
  return list;
}

async function issue(sb:any,a:any,p:any,b:any){
  const data=(await build(sb,p,b.extracurricular_ids||[],txt(b.date_from),txt(b.date_to))).filter((x:any)=>x.groups.length);
  if(!data.length)fail("Tidak ada pertemuan pada rentang tanggal ini.");
  if(!b.force){
    const ov=await rows(sb.from("extracurricular_invoices").select("invoice_no,extracurricular_name,date_from,date_to").eq("status","issued").in("extracurricular_id",data.map((x:any)=>x.extracurricular_id)).lte("date_from",txt(b.date_to)).gte("date_to",txt(b.date_from)));
    if(ov.length)return reply({success:false,error:"overlap",message:"Sudah ada invoice untuk rentang tanggal yang bertumpuk: "+ov.map((x:any)=>`${x.invoice_no} (${x.extracurricular_name})`).join(", ")+".",overlaps:ov},409);
  }
  const year=new Date().getFullYear();
  const used=await rows(sb.from("extracurricular_invoices").select("seq").eq("invoice_year",year));
  let seq=Math.max(Number(b.start_seq)||0,1+Math.max(0,...used.map((x:any)=>Number(x.seq)||0)));
  const meta={issued_at:new Date().toISOString(),issued_by:a.id,issuer_name:txt(b.issuer_name).slice(0,120),principal_name:txt(b.principal_name).slice(0,120),place:txt(b.place).slice(0,60)||"Depok",academic_year:p.academic_year,semester_no:p.semester_no};
  const saved:any[]=[];
  for(const inv of data){
    const no=`INV/EKSKUL/${String(seq).padStart(2,"0")}/${year}`;
    const r=await sb.from("extracurricular_invoices").insert({invoice_no:no,invoice_year:year,seq,academic_year_id:p.academic_year_id,semester_no:p.semester_no,extracurricular_id:inv.extracurricular_id,extracurricular_name:inv.extracurricular_name,date_from:inv.date_from,date_to:inv.date_to,total:inv.total,snapshot:{...inv,invoice_no:no,meta},created_by:a.id}).select("id,invoice_no").single();
    if(r.error)throw r.error;saved.push({...inv,id:r.data.id,invoice_no:no,meta});seq++;
  }
  return reply({success:true,invoices:await withPhotos(sb,saved)});
}

export async function handleInvoice(sb:any,a:any,p:any,action:string,b:any){
  try{
    if(action==="invoice_setup")return reply({success:true,...await setup(sb,p)});
    if(action==="save_payment_profiles"){const n=await saveProfiles(sb,a,b);return reply({success:true,saved:n,...await setup(sb,p)})}
    if(action==="invoice_preview")return reply({success:true,invoices:await build(sb,p,b.extracurricular_ids||[],txt(b.date_from),txt(b.date_to))});
    if(action==="invoice_issue")return await issue(sb,a,p,b);
    const id=txt(b.id);if(!id)fail("Invoice tidak dipilih.");
    if(action==="invoice_get"){const r=await sb.from("extracurricular_invoices").select("id,invoice_no,status,snapshot").eq("id",id).maybeSingle();if(r.error)throw r.error;if(!r.data)fail("Invoice tidak ditemukan.");const [inv]=await withPhotos(sb,[{...r.data.snapshot,id:r.data.id,invoice_no:r.data.invoice_no,status:r.data.status}]);return reply({success:true,invoice:inv})}
    if(action==="invoice_void"){const {error}=await sb.from("extracurricular_invoices").update({status:"void",voided_at:new Date().toISOString(),voided_by:a.id}).eq("id",id).eq("status","issued");if(error)throw error;return reply({success:true,...await setup(sb,p)})}
    return reply({success:false,error:"unknown_action"},400);
  }catch(e){const m=txt((e as any)?.message);if(m.startsWith("VALIDATION:"))return reply({success:false,error:m.slice(11)},400);console.error("invoice",e);return reply({success:false,error:m||"internal_error"},500)}
}
