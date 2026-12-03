import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization,apikey,content-type,x-session-token",
  "Access-Control-Allow-Methods": "POST,OPTIONS",
};
const UNIT = "SD";
const J = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
const T = (v: unknown) => String(v ?? "").trim();
const L = (v: unknown) => T(v).toLowerCase();
const NUM = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : null; };
const KEPUTUSAN = new Set(["lulus","lulus_lanjut","mengulang","tidak_lulus"]);
const PREDIKAT = new Set(["mumtaz","jayyid_jiddan","jayyid","ahsan","maqbul","rasib","ممتاز","جيّد جدّا","جيّد","أحسن","مقبول","راسب"]);
const nilaiAspek = (poinAwal:number,bantuan:number) => Math.max(0, Math.round((poinAwal - bantuan) * 100) / 100);

function serviceKey() {
  const packed = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (packed) { try { const x = JSON.parse(packed); if (x?.default) return String(x.default); } catch {} }
  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY");
  if (!key) throw new Error("service_key_missing");
  return key;
}
function db() {
  return createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
}
async function sha(value: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function isActive(v: unknown) { return !["nonaktif", "inactive", "disabled", "blocked", "blokir", "keluar"].includes(L(v)); }
function normalizeRole(v: unknown) { return L(v).replace(/[-\s]+/g, "_"); }

async function auth(s: any, req: Request, b: any) {
  const token = T(req.headers.get("x-session-token") || b.session_token);
  if (!token) return null;
  const { data: ss } = await s.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash", await sha(token)).maybeSingle();
  if (!ss || ss.revoked_at || !ss.expires_at || new Date(ss.expires_at).getTime() <= Date.now()) return null;
  const { data: account } = await s.from("user_accounts").select("id,teacher_id,username,status").eq("id", ss.user_account_id).maybeSingle();
  if (!account || !isActive(account.status)) return null;
  const roles: string[] = [];
  if (L(account.username) === "admin") roles.push("admin");
  if (account.teacher_id) {
    const { data: rr } = await s.from("user_roles").select("role_code,is_active").eq("teacher_id", account.teacher_id).eq("is_active", true);
    for (const r of rr || []) roles.push(normalizeRole(r.role_code));
  }
  return { account, roles: [...new Set(roles)] };
}
function canUse(a: any) {
  return a?.roles?.includes("kabid_quran");
}

async function context(s: any) {
  const { data: unit } = await s.from("school_units").select("id").eq("code", UNIT).maybeSingle();
  if (!unit) throw new Error("school_unit_not_found");
  const { data: year } = await s.from("academic_years").select("id,name").eq("school_unit_id", unit.id).eq("is_active", true).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!year) throw new Error("academic_year_not_found");
  const { data: sem } = await s.from("semesters").select("semester_no").eq("academic_year_id", year.id).eq("is_active", true).limit(1).maybeSingle();
  const semesterNo = Number(sem?.semester_no || 0);
  if (![1, 2].includes(semesterNo)) throw new Error("active_semester_not_found");
  return { unitId: unit.id, yearId: year.id, yearName: year.name, semesterNo };
}

async function classes(s: any) {
  const { data, error } = await s.from("classes").select("id,name,code,grade_level,rombel,gender_group").eq("is_active", true).order("grade_level").order("name");
  if (error) throw error;
  return data || [];
}

async function roster(s: any, ctx: any, classId: string) {
  const { data: e, error: ee } = await s.from("student_enrollments").select("student_id").eq("class_id", classId)
    .eq("academic_year_id", ctx.yearId).eq("semester_no", ctx.semesterNo).eq("is_active", true);
  if (ee) throw ee;
  const ids = [...new Set((e || []).map((x: any) => x.student_id).filter(Boolean))] as string[];
  if (!ids.length) return [];
  const { data: studs, error: se } = await s.from("students").select("id,full_name,status").in("id", ids);
  if (se) throw se;
  return (studs || []).filter((x: any) => isActive(x.status))
    .map((x: any) => ({ student_id: x.id, name: x.full_name }))
    .sort((a: any, b: any) => a.name.localeCompare(b.name, "id"));
}

const STATUS_OF: Record<string, string> = { lulus: "lulus", lulus_lanjut: "lulus", mengulang: "mengulang", tidak_lulus: "tidak_lulus" };

async function chunkIn(s: any, table: string, cols: string, field: string, ids: string[]) {
  const out: any[] = [];
  for (let i = 0; i < ids.length; i += 200) {
    const { data, error } = await s.from(table).select(cols).in(field, ids.slice(i, i + 200));
    if (error) throw error;
    out.push(...(data || []));
  }
  return out;
}

async function teacherNameOfAccount(s: any, accountId: string) {
  const { data: acc } = await s.from("user_accounts").select("teacher_id,username").eq("id", accountId).maybeSingle();
  if (!acc?.teacher_id) return T(acc?.username);
  const { data: t } = await s.from("teachers").select("full_name").eq("id", acc.teacher_id).maybeSingle();
  return T(t?.full_name) || T(acc.username);
}

async function kabidTeacher(s: any) {
  const { data } = await s.from("user_roles").select("teacher_id,role_code").eq("is_active", true).in("role_code", ["kabid_quran", "kabid-quran", "Kabid Quran"]).limit(5);
  const tid = (data || []).map((r: any) => r.teacher_id).find(Boolean);
  if (!tid) return { id: "", name: "" };
  const { data: t } = await s.from("teachers").select("full_name").eq("id", tid).maybeSingle();
  return { id: tid as string, name: T(t?.full_name) };
}

// Tanda tangan digital: memakai tanda tangan guru yang sama dengan rapor (teacher_signatures)
const SIG_BUCKET = "teacher-signatures";
async function signatureUrl(s: any, teacherId: string) {
  if (!teacherId) return "";
  const { data } = await s.from("teacher_signatures").select("storage_path").eq("teacher_id", teacherId).maybeSingle();
  if (!data?.storage_path) return "";
  const { data: u } = await s.storage.from(SIG_BUCKET).createSignedUrl(data.storage_path, 60 * 60 * 6);
  return T(u?.signedUrl);
}
async function signatureSave(s: any, teacherId: string, body: any) {
  if (!teacherId) return J({ success: false, error: "akun_tidak_terhubung_ke_guru" }, 400);
  const raw = T(body.png_base64).replace(/^data:image\/png;base64,/, "");
  if (!raw) return J({ success: false, error: "png_empty" }, 400);
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(raw), (c) => c.charCodeAt(0)); } catch { return J({ success: false, error: "png_invalid" }, 400); }
  if (bytes.byteLength > 1500000) return J({ success: false, error: "png_too_large" }, 400);
  if (!(bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)) return J({ success: false, error: "png_invalid" }, 400);
  const { data: prev } = await s.from("teacher_signatures").select("storage_path").eq("teacher_id", teacherId).maybeSingle();
  const path = `${teacherId}/signature-${Date.now()}.png`;
  const up = await s.storage.from(SIG_BUCKET).upload(path, bytes, { contentType: "image/png", upsert: false, cacheControl: "0" });
  if (up.error) throw up.error;
  const { error } = await s.from("teacher_signatures").upsert({ teacher_id: teacherId, storage_path: path, mime_type: "image/png", file_size: bytes.byteLength, updated_at: new Date().toISOString() });
  if (error) { await s.storage.from(SIG_BUCKET).remove([path]); throw error; }
  if (prev?.storage_path && prev.storage_path !== path) await s.storage.from(SIG_BUCKET).remove([prev.storage_path]);
  return J({ success: true, message: "Tanda tangan tersimpan.", signature_url: await signatureUrl(s, teacherId) });
}
async function signatureDelete(s: any, teacherId: string) {
  const { data: prev } = await s.from("teacher_signatures").select("storage_path").eq("teacher_id", teacherId).maybeSingle();
  if (prev) {
    const { error } = await s.from("teacher_signatures").delete().eq("teacher_id", teacherId);
    if (error) throw error;
    if (prev.storage_path) await s.storage.from(SIG_BUCKET).remove([prev.storage_path]);
  }
  return J({ success: true, message: "Tanda tangan dihapus." });
}
async function teacherNames(s: any) {
  const { data } = await s.from("teachers").select("full_name,status").order("full_name");
  return (data || []).filter((t: any) => isActive(t.status)).map((t: any) => T(t.full_name)).filter(Boolean);
}

async function register(s: any, ctx: any, accountId: string, body: any) {
  const classId = T(body.class_id), examType = T(body.exam_type) || "ukj";
  const juz = examType === "komprehensif" ? "KOMPREHENSIF" : T(body.juz);
  const ids = [...new Set((Array.isArray(body.student_ids) ? body.student_ids : []).map(T).filter(Boolean))] as string[];
  if (!classId || !ids.length) return J({ success: false, error: "pilih_kelas_dan_siswa" }, 400);
  if (!["ukj", "komprehensif"].includes(examType)) return J({ success: false, error: "exam_type_invalid" }, 400);
  if (!juz || (examType === "ukj" && !/^([1-9]|[12]\d|30)$/.test(juz))) return J({ success: false, error: "juz_tidak_valid" }, 400);
  const rows = ids.map((sid) => ({ academic_year_id: ctx.yearId, semester_no: ctx.semesterNo, student_id: sid, class_id: classId, exam_type: examType, juz, registered_by_account_id: accountId }));
  const { data, error } = await s.from("tahfizh_ukj_participants").upsert(rows, { onConflict: "academic_year_id,semester_no,student_id,exam_type,juz", ignoreDuplicates: true }).select("id");
  if (error) throw error;
  const added = (data || []).length;
  return J({ success: true, added, skipped: ids.length - added, message: added + " siswa didaftarkan" + (ids.length - added ? " (" + (ids.length - added) + " sudah terdaftar)" : "") + "." });
}

async function unregister(s: any, ctx: any, body: any) {
  const id = T(body.id);
  if (!id) return J({ success: false, error: "id_required" }, 400);
  const { data: p } = await s.from("tahfizh_ukj_participants").select("id,attempts,academic_year_id,semester_no").eq("id", id).maybeSingle();
  if (!p || p.academic_year_id !== ctx.yearId || p.semester_no !== ctx.semesterNo) return J({ success: false, error: "peserta_tidak_ditemukan" }, 404);
  if (Number(p.attempts) > 0) return J({ success: false, error: "sudah_ada_nilai_tidak_bisa_dihapus" }, 400);
  const { error } = await s.from("tahfizh_ukj_participants").delete().eq("id", id);
  if (error) throw error;
  return J({ success: true, message: "Peserta dihapus dari daftar." });
}

// Papan tracking: semua peserta periode aktif + seluruh nilai periode itu (untuk rekap & lembar Excel)
async function board(s: any, ctx: any) {
  const { data: parts, error } = await s.from("tahfizh_ukj_participants").select("*")
    .eq("academic_year_id", ctx.yearId).eq("semester_no", ctx.semesterNo).order("created_at");
  if (error) throw error;
  const { data: scores, error: se } = await s.from("tahfizh_ukj_scores").select("*")
    .eq("academic_year_id", ctx.yearId).eq("semester_no", ctx.semesterNo)
    .order("tanggal", { ascending: true }).order("created_at", { ascending: true });
  if (se) throw se;
  // Nilai yang diinput sebelum fitur daftar peserta ada: jadikan peserta agar ikut ter-track
  const keyOf = (x: any) => x.student_id + "|" + x.exam_type + "|" + x.juz;
  const known = new Set((parts || []).map(keyOf));
  const latest = new Map<string, any>();
  for (const r of scores || []) latest.set(keyOf(r), r);
  const orphans = [...latest.entries()].filter(([k]) => !known.has(k)).map(([, r]) => ({
    academic_year_id: ctx.yearId, semester_no: ctx.semesterNo, student_id: r.student_id, class_id: r.class_id, exam_type: r.exam_type, juz: r.juz,
    status: STATUS_OF[r.keputusan_penguji] || "menunggu", latest_score_id: r.id, attempts: (scores || []).filter((x: any) => keyOf(x) === keyOf(r)).length, registered_by_account_id: r.created_by_account_id,
  }));
  if (orphans.length) {
    const { data: ins, error: oe } = await s.from("tahfizh_ukj_participants").upsert(orphans, { onConflict: "academic_year_id,semester_no,student_id,exam_type,juz", ignoreDuplicates: true }).select("*");
    if (oe) throw oe;
    parts!.push(...(ins || []));
  }
  const sids = [...new Set([...(parts || []), ...(scores || [])].map((x: any) => x.student_id))] as string[];
  const studs = sids.length ? await chunkIn(s, "students", "id,full_name,gender,nis", "id", sids) : [];
  const sm = new Map(studs.map((x: any) => [x.id, x]));
  const { data: cls } = await s.from("classes").select("id,name,grade_level,gender_group");
  const cm = new Map((cls || []).map((x: any) => [x.id, x]));
  const roster = sids.length ? await chunkIn(s, "partner_tahfizh_halaqah_roster", "student_id,partner_teacher_id,academic_year_id,semester_no,is_active", "student_id", sids) : [];
  const musyrifOf = new Map<string, string>();
  for (const r of roster) if (r.is_active && r.academic_year_id === ctx.yearId && r.semester_no === ctx.semesterNo && r.partner_teacher_id) musyrifOf.set(r.student_id, r.partner_teacher_id);
  const accIds = [...new Set((scores || []).map((x: any) => x.created_by_account_id).filter(Boolean))] as string[];
  const accs = accIds.length ? await chunkIn(s, "user_accounts", "id,teacher_id,username", "id", accIds) : [];
  const tIds = [...new Set([...musyrifOf.values(), ...accs.map((a: any) => a.teacher_id)].filter(Boolean))] as string[];
  const teachers = tIds.length ? await chunkIn(s, "teachers", "id,full_name", "id", tIds) : [];
  const tm = new Map(teachers.map((t: any) => [t.id, t.full_name]));
  const accName = new Map(accs.map((a: any) => [a.id, tm.get(a.teacher_id) || a.username]));
  const who = (sid: string, cid: string) => {
    const st: any = sm.get(sid) || {}, c: any = cm.get(cid) || {};
    return { student_name: st.full_name || "-", nis: st.nis || "", class_name: c.name || "-", grade_level: c.grade_level || null, gender_group: c.gender_group || "", musyrif_name: tm.get(musyrifOf.get(sid) || "") || "" };
  };
  return {
    participants: (parts || []).map((p: any) => ({ ...p, ...who(p.student_id, p.class_id) })),
    scores: (scores || []).map((r: any) => ({ ...r, ...who(r.student_id, r.class_id), penguji_name: T(r.penguji_name) || accName.get(r.created_by_account_id) || "" })),
  };
}

async function syncParticipant(s: any, ctx: any, accountId: string, score: any) {
  const status = STATUS_OF[score.keputusan_penguji] || "menunggu";
  const key = { academic_year_id: ctx.yearId, semester_no: ctx.semesterNo, student_id: score.student_id, exam_type: score.exam_type, juz: score.juz };
  const { data: p } = await s.from("tahfizh_ukj_participants").select("id,attempts,latest_score_id").match(key).maybeSingle();
  if (p) {
    const attempts = p.latest_score_id === score.id ? Math.max(1, Number(p.attempts)) : Number(p.attempts) + 1;
    await s.from("tahfizh_ukj_participants").update({ status, latest_score_id: score.id, attempts, class_id: score.class_id, updated_at: new Date().toISOString() }).eq("id", p.id);
  } else {
    await s.from("tahfizh_ukj_participants").insert({ ...key, class_id: score.class_id, status, latest_score_id: score.id, attempts: 1, registered_by_account_id: accountId });
  }
}

async function save(s: any, ctx: any, accountId: string, body: any) {
  const studentId=T(body.student_id),classId=T(body.class_id),examType=T(body.exam_type)||'ukj';
  const tanggal=T(body.tanggal)||new Date().toISOString().slice(0,10),catatan=T(body.catatan),keputusan=T(body.keputusan_penguji),keputusanDetail=T(body.keputusan_detail),predikat=T(body.predikat);
  if(!studentId||!classId)return J({success:false,error:'student_and_class_required'},400);
  if(!['ukj','komprehensif'].includes(examType))return J({success:false,error:'exam_type_invalid'},400);
  if(!KEPUTUSAN.has(keputusan))return J({success:false,error:'keputusan_penguji_invalid'},400);
  if(!predikat||!PREDIKAT.has(predikat))return J({success:false,error:'predikat_invalid'},400);
  if(catatan.length>500)return J({success:false,error:'catatan_terlalu_panjang'},400);
  const pengujiName=T(body.penguji_name).slice(0,120)||await teacherNameOfAccount(s,accountId);
  let row:any={penguji_name:pengujiName,academic_year_id:ctx.yearId,semester_no:ctx.semesterNo,student_id:studentId,class_id:classId,tanggal,catatan:catatan||null,predikat,keputusan_penguji:keputusan,keputusan_detail:keputusanDetail||null,created_by_account_id:accountId,exam_type:examType};
  if(examType==='ukj'){
    const juz=T(body.juz),surat=T(body.surat_diujikan);if(!juz)return J({success:false,error:'juz_required'},400);
    const kelT=NUM(body.kelancaran_tanbih),kelB=NUM(body.kelancaran_bantuan),gunT=NUM(body.gunnah_tanbih),gunB=NUM(body.gunnah_bantuan),madT=NUM(body.mad_tanbih),madB=NUM(body.mad_bantuan),makT=NUM(body.makhroj_tanbih),makB=NUM(body.makhroj_bantuan);
    if([kelT,kelB,gunT,gunB,madT,madB,makT,makB].some(v=>v===null))return J({success:false,error:'poin_tidak_valid'},400);
    const nKel=nilaiAspek(40,kelB!),nGun=nilaiAspek(20,gunB!),nMad=nilaiAspek(20,madB!),nMak=nilaiAspek(20,makB!),total=Math.round((nKel+nGun+nMad+nMak)*100)/100;
    row={...row,juz,surat_diujikan:surat||null,kelancaran_tanbih:kelT,kelancaran_bantuan:kelB,kelancaran_nilai:nKel,gunnah_tanbih:gunT,gunnah_bantuan:gunB,gunnah_nilai:nGun,mad_tanbih:madT,mad_bantuan:madB,mad_nilai:nMad,makhroj_tanbih:makT,makhroj_bantuan:makB,makhroj_nilai:nMak,total_nilai:total,comprehensive_data:null};
  }else{
    const d=body.comprehensive_data;if(!d||!Array.isArray(d.juz)||!d.juz.length)return J({success:false,error:'comprehensive_data_required'},400);
    const scores=d.juz.map((j:any)=>Math.max(0,100-['kelancaran','gunnah','mad','makhroj'].reduce((n,k)=>n+(NUM(j?.[k]?.bantuan)||0),0)));
    const total=Math.round((scores.reduce((a:number,b:number)=>a+b,0)/scores.length)*100)/100;
    row={...row,juz:'KOMPREHENSIF',surat_diujikan:'Juz 30-25',kelancaran_tanbih:0,kelancaran_bantuan:0,kelancaran_nilai:null,gunnah_tanbih:0,gunnah_bantuan:0,gunnah_nilai:null,mad_tanbih:0,mad_bantuan:0,mad_nilai:null,makhroj_tanbih:0,makhroj_bantuan:0,makhroj_nilai:null,total_nilai:total,comprehensive_data:{...d,nilai_perjuz:scores}};
  }
  const scoreId=T(body.score_id);
  const existing=scoreId?await s.from('tahfizh_ukj_scores').select('id').eq('id',scoreId).eq('student_id',studentId).maybeSingle():await s.from('tahfizh_ukj_scores').select('id').eq('student_id',studentId).eq('class_id',classId).eq('tanggal',tanggal).eq('exam_type',examType).eq('juz',row.juz).order('created_at',{ascending:false}).limit(1).maybeSingle();if(existing.error)throw existing.error;
  const q=existing.data?await s.from('tahfizh_ukj_scores').update({...row,updated_at:new Date().toISOString()}).eq('id',existing.data.id).select('*').single():await s.from('tahfizh_ukj_scores').insert(row).select('*').single();if(q.error)throw q.error;
  await syncParticipant(s,ctx,accountId,q.data);
  return J({success:true,message:examType==='ukj'?'Nilai UKJ tersimpan.':'Nilai Komprehensif tersimpan.',data:q.data});
}

async function recent(s: any, classId: string) {
  let q = s.from("tahfizh_ukj_scores").select("*").order("tanggal", { ascending: false }).order("created_at", { ascending: false }).limit(50);
  if (classId) q = q.eq("class_id", classId);
  const { data, error } = await q;
  if (error) throw error;
  const sids = [...new Set((data || []).map((x: any) => x.student_id))] as string[];
  if (!sids.length) return [];
  const { data: studs } = await s.from("students").select("id,full_name").in("id", sids);
  const sm = new Map((studs || []).map((x: any) => [x.id, x.full_name]));
  return (data || []).map((r: any) => ({ ...r, student_name: sm.get(r.student_id) || "-" }));
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return J({ success: false, error: "method_not_allowed" }, 405);
  try {
    const s = db();
    const body = await req.json().catch(() => ({}));
    const a = await auth(s, req, body);
    if (!a || !canUse(a)) return J({ success: false, error: "forbidden" }, 403);
    const ctx = await context(s);
    const action = L(body.action);

    if (action === "bootstrap") {
      const kabid = await kabidTeacher(s);
      return J({ success: true, academic_year: ctx.yearName, semester_no: ctx.semesterNo, classes: await classes(s), kabid_name: kabid.name, kabid_signature_url: await signatureUrl(s, kabid.id), is_kabid_self: !!a.account.teacher_id && a.account.teacher_id === kabid.id, penguji_name: await teacherNameOfAccount(s, a.account.id), teachers: await teacherNames(s) });
    }
    // Hanya Kabid sendiri yang boleh mengganti tanda tangannya
    if (action === "signature_save" || action === "signature_delete") {
      const kabid = await kabidTeacher(s);
      if (!kabid.id || kabid.id !== T(a.account.teacher_id)) return J({ success: false, error: "hanya_kabid_sendiri" }, 403);
      return action === "signature_save" ? await signatureSave(s, kabid.id, body) : await signatureDelete(s, kabid.id);
    }
    if (action === "board") return J({ success: true, academic_year: ctx.yearName, semester_no: ctx.semesterNo, ...(await board(s, ctx)) });
    if (action === "register") return await register(s, ctx, a.account.id, body);
    if (action === "unregister") return await unregister(s, ctx, body);
    if (action === "roster") {
      const classId = T(body.class_id);
      if (!classId) return J({ success: false, error: "class_required" }, 400);
      return J({ success: true, students: await roster(s, ctx, classId) });
    }
    if (action === "save") return await save(s, ctx, a.account.id, body);
    if (action === "recent") return J({ success: true, rows: await recent(s, T(body.class_id)) });
    return J({ success: false, error: "unknown_action" }, 400);
  } catch (e) {
    console.error("tahfizh-ukj-score", e);
    return J({ success: false, error: T((e as any)?.message) || "internal_error" }, 500);
  }
});
