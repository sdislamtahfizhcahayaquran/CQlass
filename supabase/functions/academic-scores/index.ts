import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// ============================================================================
// CQLASS ACADEMIC V7.2 — FINAL
// EDGE FUNCTION: academic-scores
//
// Verify JWT: OFF
//
// Action:
// - bootstrap
// - load
// - wwp (ringan: hanya nilai WWP, untuk sinkron berkala halaman guru)
// - save_component
// - save_tp
//
// Catatan penting V7.2:
// - teacher_subject_assignments = sumber penugasan mapel guru
// - learning_objectives = MASTER TP (tidak difilter hanya "CP")
// - student_enrollments dibaca berdasarkan kelas/periode, tanpa syarat is_active
// - guru pengampu dapat edit; Akademik/Pimpinan/Admin monitor read-only
// ============================================================================

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-session-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SCHOOL_UNIT_CODE = "SD";
const DEFAULT_ACADEMIC_YEAR = "2026/2027";
const DEFAULT_SEMESTER = 1;

// Tugas 1-10: jumlah kolom Tugas di halaman input mengikuti jumlah TP (maksimal 10).
const TASK_COMPONENTS = Array.from({ length: 10 }, (_, i) => `TUGAS_${i + 1}`);
const NON_TP_COMPONENTS: readonly string[] = [...TASK_COMPONENTS, "WWP", "ASAS"];

const READ_ALL_ROLES = ["admin", "pimpinan", "akademik"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

function txt(value: unknown): string {
  return String(value ?? "").trim();
}

function low(value: unknown): string {
  return txt(value).toLowerCase();
}

function upper(value: unknown): string {
  return txt(value).toUpperCase();
}

function normalizeRole(v:any){const x=low(v).replace(/[-\s]+/g,"_");const aliases:Record<string,string>={administrator:"admin",kepsek:"pimpinan",kepala_sekolah:"pimpinan",kabid_akademik:"akademik",academic:"akademik",kabid_kegiatan:"kegiatan",kabid_kesiswaan:"kesiswaan",student_affair:"kesiswaan",wali_kelas:"walas",homeroom:"walas",teacher:"guru",pengajar:"guru",kabid_tahfizh:"kabid_quran",guru_tahfizh:"tahfizh"};return aliases[x]||x}

function isAccountActive(status: unknown): boolean {
  const s = low(status);
  return !["nonaktif", "inactive", "disabled", "blokir", "blocked", "keluar", "lulus"].includes(s);
}

function isValidScore(value: unknown): boolean {
  if (value === null || value === undefined || txt(value) === "") return true;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 && n <= 100;
}

function parseScore(value: unknown): number | null {
  if (value === null || value === undefined || txt(value) === "") return null;
  return Number(value);
}

function getServiceKey(): string {
  const packed = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (packed) {
    try {
      const parsed = JSON.parse(packed);
      if (parsed?.default) return String(parsed.default);
    } catch (_) {}
  }

  const key =
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ||
    Deno.env.get("SUPABASE_SECRET_KEY");

  if (!key) throw new Error("service_key_missing");
  return key;
}

function getSupabase() {
  const url = Deno.env.get("SUPABASE_URL");
  if (!url) throw new Error("supabase_url_missing");

  return createClient(url, getServiceKey(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

async function sha256(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function extractSessionToken(req: Request, body: any): string {
  return txt(
    req.headers.get("x-session-token") ||
      body?.session_token ||
      body?.sessionToken,
  );
}

async function validateSession(supabase: any, req: Request, body: any) {
  const token = extractSessionToken(req, body);
  if (!token) {
    return {
      ok: false,
      response: json({ success: false, error: "session_invalid" }, 401),
    };
  }

  const tokenHash = await sha256(token);

  const { data: session, error: sessionError } = await supabase
    .from("user_sessions")
    .select("id,user_account_id,expires_at,revoked_at,last_used_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (sessionError || !session || session.revoked_at) {
    return {
      ok: false,
      response: json({ success: false, error: "session_invalid" }, 401),
    };
  }

  if (!session.expires_at || new Date(session.expires_at).getTime() <= Date.now()) {
    return {
      ok: false,
      response: json({ success: false, error: "session_expired" }, 401),
    };
  }

  const { data: account, error: accountError } = await supabase
    .from("user_accounts")
    .select("id,teacher_id,username,email,status,must_change_password")
    .eq("id", session.user_account_id)
    .maybeSingle();

  if (accountError || !account) {
    return {
      ok: false,
      response: json({ success: false, error: "account_not_found" }, 401),
    };
  }

  if (!isAccountActive(account.status)) {
    return {
      ok: false,
      response: json({ success: false, error: "account_inactive" }, 403),
    };
  }

  // Non-kritis: jangan gagalkan request bila kolom last_used_at bermasalah.
  // Cukup dicatat tiap 10 menit supaya membaca nilai tidak selalu menulis ke database.
  const lastUsed = Date.parse(session.last_used_at || "");
  if (!Number.isFinite(lastUsed) || Date.now() - lastUsed > 600_000) {
    try {
      await supabase
        .from("user_sessions")
        .update({ last_used_at: new Date().toISOString() })
        .eq("id", session.id);
    } catch (_) {}
  }

  return { ok: true, account, session };
}

async function getRoles(supabase: any, account: any): Promise<string[]> {
  const roles: string[] = [];



  const teacherId = txt(account.teacher_id);
  if (teacherId) {
    const { data, error } = await supabase
      .from("user_roles")
      .select("role_code,is_active")
      .eq("teacher_id", teacherId)
      .eq("is_active", true);

    if (error) throw error;

    for (const row of data || []) {
      const role = normalizeRole(row.role_code);
      if (role) roles.push(role);
    }

    // Semua akun yang terhubung guru minimal punya hak dasar guru.
    roles.push("guru");
  }

  return [...new Set(roles)];
}

function canBrowseAll(roles: string[]): boolean {
  return roles.some((r) => READ_ALL_ROLES.includes(r));
}

// Only initial bootstrap may resolve the school's active period.
// Explicit period payloads and all existing write paths retain their behavior.
async function resolveBootstrapPeriod(supabase: any) {
  const { data: unit, error: ue } = await supabase.from("school_units")
    .select("id").eq("code", SCHOOL_UNIT_CODE).single();
  if (ue || !unit) throw new Error("school_unit_not_found");
  const { data: year, error: ye } = await supabase.from("academic_years")
    .select("id,name").eq("school_unit_id", unit.id).eq("is_active", true).single();
  if (ye || !year) throw new Error("active_academic_year_not_found");
  const { data: semester, error: se } = await supabase.from("semesters")
    .select("semester_no").eq("academic_year_id", year.id).eq("is_active", true).single();
  if (se || !semester || ![1,2].includes(Number(semester.semester_no)))
    throw new Error("active_semester_not_found");
  return { unit, year, semesterNo: Number(semester.semester_no) };
}

async function resolvePeriod(
  supabase: any,
  academicYearName: string,
  semesterNo: number,
) {
  if (![1, 2].includes(semesterNo)) throw new Error("semester_invalid");

  const { data: unit, error: unitError } = await supabase
    .from("school_units")
    .select("id")
    .eq("code", SCHOOL_UNIT_CODE)
    .single();

  if (unitError || !unit) throw new Error("school_unit_not_found");

  const { data: year, error: yearError } = await supabase
    .from("academic_years")
    .select("id,name")
    .eq("school_unit_id", unit.id)
    .eq("name", academicYearName)
    .single();

  if (yearError || !year) throw new Error("academic_year_not_found");

  return { unit, year, semesterNo };
}

async function scorePeriodActive(s:any,yearId:string,semesterNo:number){
 const {data:year,error:ye}=await s.from("academic_years").select("is_active").eq("id",yearId).single();if(ye)throw ye;
 const {data:semester,error:se}=await s.from("semesters").select("is_active").eq("academic_year_id",yearId).eq("semester_no",semesterNo).maybeSingle();if(se)throw se;
 return year?.is_active===true&&semester?.is_active===true;
}

// Kelas yang diwalikan akun ini pada periode terpilih (tabel report_class_assignments).
async function loadHomeroomClassIds(supabase: any, account: any, academicYearId: string, semesterNo: number): Promise<string[]> {
  const teacherId = txt(account.teacher_id);
  if (!teacherId) return [];
  const { data, error } = await supabase
    .from("report_class_assignments")
    .select("class_id")
    .eq("homeroom_teacher_id", teacherId)
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo);
  if (error) throw error;
  return [...new Set((data || []).map((x: any) => txt(x.class_id)).filter(Boolean))];
}

async function loadAssignments(
  supabase: any,
  account: any,
  roles: string[],
  academicYearId: string,
  semesterNo: number,
  onlyId = "",
  homeroomIds: string[] | null = null,
) {
  let query = supabase
    .from("teacher_subject_assignments")
    .select(`
      id,
      teacher_id,
      class_id,
      subject_id,
      academic_year_id,
      semester_no,
      is_active
    `)
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo)
    .eq("is_active", true);

  if (onlyId) query = query.eq("id", onlyId);

  // Scope khusus Leger Kelas: hanya kelas yang diwalikan pada periode ini.
  // Null menjaga semua jalur input nilai lama tetap seperti sebelumnya.
  if (homeroomIds !== null) {
    if (!homeroomIds.length) return [];
    query = query.in("class_id", homeroomIds);
  } else if (!canBrowseAll(roles)) {
    const teacherId = txt(account.teacher_id);
    if (!teacherId) return [];
    query = query.eq("teacher_id", teacherId);
  }

  const { data: rows, error } = await query;
  if (error) throw error;
  if (!rows?.length) return [];

  const classIds = [...new Set(rows.map((r: any) => txt(r.class_id)).filter(Boolean))];
  const subjectIds = [...new Set(rows.map((r: any) => txt(r.subject_id)).filter(Boolean))];
  const teacherIds = [...new Set(rows.map((r: any) => txt(r.teacher_id)).filter(Boolean))];

  const [classRes, subjectRes, teacherRes] = await Promise.all([
    supabase
      .from("classes")
      .select("id,code,name,grade_level")
      .in("id", classIds),
    supabase
      .from("subjects")
      .select("id,code,name,grade_level,sort_order")
      .in("id", subjectIds),
    supabase
      .from("teachers")
      .select("id,teacher_code,full_name")
      .in("id", teacherIds),
  ]);

  if (classRes.error) throw classRes.error;
  if (subjectRes.error) throw subjectRes.error;
  if (teacherRes.error) throw teacherRes.error;

  const classMap = new Map((classRes.data || []).map((x: any) => [txt(x.id), x]));
  const subjectMap = new Map((subjectRes.data || []).map((x: any) => [txt(x.id), x]));
  const teacherMap = new Map((teacherRes.data || []).map((x: any) => [txt(x.id), x]));
  const currentTeacherId = txt(account.teacher_id);

  return rows
    .map((row: any) => {
      const cls: any = classMap.get(txt(row.class_id)) || {};
      const subject: any = subjectMap.get(txt(row.subject_id)) || {};
      const teacher: any = teacherMap.get(txt(row.teacher_id)) || {};

      return {
        id: txt(row.id),
        teacher_id: txt(row.teacher_id),
        teacher_code: txt(teacher.teacher_code),
        teacher_name: txt(teacher.full_name),
        class_id: txt(row.class_id),
        class_code: txt(cls.code),
        class_name: txt(cls.name) || txt(cls.code),
        grade_level: Number(cls.grade_level) || null,
        subject_id: txt(row.subject_id),
        subject_code: txt(subject.code),
        subject_name: txt(subject.name),
        subject_sort_order: Number(subject.sort_order) || 9999,

        // Hanya guru pengampu persis yang boleh mengedit nilai.
        // Akademik/Pimpinan/Admin dapat melihat tetapi read-only.
        can_edit: Boolean(
          homeroomIds === null &&
          currentTeacherId &&
          currentTeacherId === txt(row.teacher_id),
        ),
      };
    })
    .filter((x: any) => x.class_id && x.subject_id)
    .sort((a: any, b: any) => {
      const classCompare = a.class_name.localeCompare(b.class_name, "id", { numeric: true });
      if (classCompare) return classCompare;
      if (a.subject_sort_order !== b.subject_sort_order) {
        return a.subject_sort_order - b.subject_sort_order;
      }
      return a.subject_name.localeCompare(b.subject_name, "id", { numeric: true });
    });
}

async function getAssignment(
  supabase: any,
  account: any,
  roles: string[],
  academicYearId: string,
  semesterNo: number,
  assignmentId: string,
  homeroomIds: string[] | null = null,
) {
  const assignments = await loadAssignments(
    supabase,
    account,
    roles,
    academicYearId,
    semesterNo,
    assignmentId,
    homeroomIds,
  );

  return assignments.find((x: any) => x.id === assignmentId) || null;
}

// ============================================================================
// SISWA
// ============================================================================

async function loadRoster(
  supabase: any,
  academicYearId: string,
  semesterNo: number,
  classId: string,
) {
  // V7.2:
  // student_enrollments tidak bergantung pada kolom is_active.
  // Gunakan kelas + periode, lalu dedupe student_id.
  let query = supabase
    .from("student_enrollments")
    .select("student_id")
    .eq("class_id", classId);

  // Kolom periode memang dipakai pada data CQlass saat ini.
  // Jika data lama punya duplikasi, Set di bawah tetap mencegah siswa ganda.
  query = query
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo);

  const { data: enrollments, error: enrollmentError } = await query;
  if (enrollmentError) throw enrollmentError;

  const studentIds = [
    ...new Set(
      (enrollments || [])
        .map((x: any) => txt(x.student_id))
        .filter(Boolean),
    ),
  ];

  if (!studentIds.length) return [];

  const { data: students, error: studentError } = await supabase
    .from("students")
    .select("id,nis,nisn,full_name,gender,status")
    .in("id", studentIds);

  if (studentError) throw studentError;

  return (students || [])
    .filter((student: any) => isAccountActive(student.status))
    .map((student: any) => ({
      id: txt(student.id),
      nis: txt(student.nis),
      nisn: txt(student.nisn) || null,
      name: txt(student.full_name),
      gender: txt(student.gender) || null,
    }))
    .sort((a: any, b: any) => a.name.localeCompare(b.name, "id"));
}

// ============================================================================
// TP / LEARNING OBJECTIVES
// ============================================================================

async function loadObjectives(
  supabase: any,
  academicYearId: string,
  semesterNo: number,
  assignment: any,
) {
  const { data, error } = await supabase
    .from("learning_objectives")
    .select(`
      id,
      code,
      objective_type,
      description,
      topic,
      sort_order,
      kktp,
      grade_level,
      subject_id,
      is_active
    `)
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo)
    .eq("subject_id", assignment.subject_id)
    .eq("grade_level", assignment.grade_level)
    .eq("is_active", true);

  if (error) throw error;

  // PENTING:
  // learning_objectives di CQlass adalah MASTER TP.
  // Versi sebelumnya salah karena hanya mengambil objective_type = "CP".
  // Akibatnya mapel seperti Bahasa Indonesia tampil "0 TP".
  //
  // Di V7.2 semua baris learning_objectives aktif untuk mapel/kelas/periode
  // diperlakukan sebagai TP. objective_type tetap dikirim sebagai metadata.
  const rows = (data || []).sort((a: any, b: any) =>
    (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0) ||
    txt(a.code).localeCompare(txt(b.code), "id", { numeric: true })
  );

  return rows.map((row: any, index: number) => ({
    id: txt(row.id),

    // Header leger selalu TP1, TP2, TP3, ...
    code: `TP${index + 1}`,

    // Kode asli tetap tersedia untuk tooltip/detail.
    source_code: txt(row.code),

    objective_type: txt(row.objective_type) || "TP",
    description: txt(row.description),
    topic: txt(row.topic) || null,
    sort_order: Number(row.sort_order) || index + 1,
    kktp:
      row.kktp === null || row.kktp === undefined || txt(row.kktp) === ""
        ? null
        : Number(row.kktp),
  }));
}

// ============================================================================
// NILAI
// ============================================================================

async function loadExistingScores(
  supabase: any,
  academicYearId: string,
  semesterNo: number,
  assignment: any,
  studentIds: string[],
) {
  if (!studentIds.length) return [];

  const { data, error } = await supabase
    .from("academic_scores")
    .select(`
      id,
      student_id,
      learning_objective_id,
      teacher_id,
      score,
      predicate,
      assessment_type,
      assessment_date,
      notes,
      updated_at
    `)
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo)
    .eq("class_id", assignment.class_id)
    .eq("subject_id", assignment.subject_id)
    .is("deleted_at", null)
    .in("student_id", studentIds);

  if (error) throw error;
  return data || [];
}

// WWP diisi walas di Input Rapor Semester: satu nilai per siswa untuk semua mapel.
async function loadWalasWwp(
  supabase: any,
  academicYearId: string,
  semesterNo: number,
  studentIds: string[],
) {
  const out = new Map<string, number>();
  if (!studentIds.length) return out;
  const { data, error } = await supabase
    .from("semester_report_entries")
    .select("student_id,data")
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo)
    .in("student_id", studentIds);
  if (error) throw error;
  for (const row of data || []) {
    const raw = row?.data?.wwp;
    if (raw === null || raw === undefined || txt(raw) === "") continue;
    const n = Number(raw);
    if (Number.isFinite(n)) out.set(txt(row.student_id), n);
  }
  return out;
}

// Sinkron berkala halaman guru: hanya WWP, tanpa memuat ulang seluruh tabel nilai.
async function loadWwpOnly(
  supabase: any,
  account: any,
  roles: string[],
  academicYearId: string,
  semesterNo: number,
  assignmentId: string,
) {
  if (!assignmentId) return json({ success: false, error: "assignment_required" }, 400);
  const { data: row, error } = await supabase
    .from("teacher_subject_assignments")
    .select("id,teacher_id,class_id,subject_id")
    .eq("id", assignmentId)
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo)
    .eq("is_active", true)
    .maybeSingle();
  if (error) throw error;
  const teacherId = txt(account.teacher_id);
  if (!row || (!canBrowseAll(roles) && (!teacherId || teacherId !== txt(row.teacher_id)))) {
    return json({ success: false, error: "assignment_forbidden" }, 403);
  }

  const [enrollments, legacy] = await Promise.all([
    supabase.from("student_enrollments").select("student_id")
      .eq("class_id", row.class_id).eq("academic_year_id", academicYearId).eq("semester_no", semesterNo),
    supabase.from("academic_scores").select("student_id,score")
      .eq("academic_year_id", academicYearId).eq("semester_no", semesterNo)
      .eq("class_id", row.class_id).eq("subject_id", row.subject_id)
      .eq("assessment_type", "WWP").is("deleted_at", null),
  ]);
  if (enrollments.error) throw enrollments.error;
  if (legacy.error) throw legacy.error;

  const ids = [...new Set<string>((enrollments.data || []).map((x: any) => txt(x.student_id)).filter(Boolean))];
  const walas = await loadWalasWwp(supabase, academicYearId, semesterNo, ids);
  const subject = new Map<string, any>((legacy.data || []).map((x: any) => [txt(x.student_id), x.score ?? null]));

  return json({
    success: true,
    students: ids.map((id) => {
      const subjectScore = subject.get(id) ?? null;
      const WWP = walas.has(id)
        ? { score: walas.get(id), source: "walas", subject_score: subjectScore }
        : { score: subjectScore, source: subjectScore === null ? null : "mapel", subject_score: subjectScore };
      return { id, components: { WWP } };
    }),
  });
}

function buildStudentMatrix(
  students: any[],
  objectives: any[],
  scores: any[],
  walasWwp: Map<string, number> = new Map(),
) {
  const scoreMap = new Map<string, any>();

  for (const score of scores) {
    const studentId = txt(score.student_id);
    const type = upper(score.assessment_type);
    const objectiveId = txt(score.learning_objective_id);

    if (type === "TP" && objectiveId) {
      scoreMap.set(`${studentId}|TP|${objectiveId}`, score);
    } else if (type) {
      scoreMap.set(`${studentId}|${type}`, score);
    }
  }

  return students.map((student: any) => {
    const components: Record<string, any> = {};

    for (const component of NON_TP_COMPONENTS) {
      const existing = scoreMap.get(`${student.id}|${component}`);
      components[component] = {
        score: existing?.score ?? null,
        notes: existing?.notes ?? null,
        assessment_date: existing?.assessment_date ?? null,
        updated_at: existing?.updated_at ?? null,
      };
    }

    // WWP: nilai walas dipakai untuk semua mapel; nilai WWP lama mapel hanya dipakai sampai walas mengisi.
    const subjectWwp = components.WWP?.score ?? null;
    if (walasWwp.has(student.id)) {
      components.WWP = { ...components.WWP, score: walasWwp.get(student.id), source: "walas", subject_score: subjectWwp };
    } else {
      components.WWP = { ...components.WWP, source: subjectWwp === null ? null : "mapel", subject_score: subjectWwp };
    }

    const tp = objectives.map((objective: any) => {
      const existing = scoreMap.get(`${student.id}|TP|${objective.id}`);
      return {
        learning_objective_id: objective.id,
        code: objective.code,
        source_code: objective.source_code,
        description: objective.description,
        topic: objective.topic,
        kktp: objective.kktp,
        score: existing?.score ?? null,
        notes: existing?.notes ?? null,
        assessment_date: existing?.assessment_date ?? null,
        updated_at: existing?.updated_at ?? null,
      };
    });

    return {
      ...student,
      components,
      tp,
    };
  });
}

async function findExistingComponentScore(
  supabase: any,
  academicYearId: string,
  semesterNo: number,
  studentId: string,
  classId: string,
  subjectId: string,
  assessmentType: string,
) {
  const { data, error } = await supabase
    .from("academic_scores")
    .select("id")
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo)
    .eq("student_id", studentId)
    .eq("class_id", classId)
    .eq("subject_id", subjectId)
    .eq("assessment_type", assessmentType)
    .is("learning_objective_id", null)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

async function findExistingTpScore(
  supabase: any,
  academicYearId: string,
  semesterNo: number,
  studentId: string,
  classId: string,
  subjectId: string,
  objectiveId: string,
) {
  const { data, error } = await supabase
    .from("academic_scores")
    .select("id")
    .eq("academic_year_id", academicYearId)
    .eq("semester_no", semesterNo)
    .eq("student_id", studentId)
    .eq("class_id", classId)
    .eq("subject_id", subjectId)
    .eq("learning_objective_id", objectiveId)
    .is("deleted_at", null)
    .maybeSingle();

  if (error) throw error;
  return data || null;
}

async function saveComponentScores(
  supabase: any,
  params: {
    academicYearId: string;
    semesterNo: number;
    assignment: any;
    teacherId: string;
    allowedStudentIds: Set<string>;
    assessmentType: string;
    scores: any[];
    assessmentDate: string | null;
  },
) {
  const type = upper(params.assessmentType);

  if (!NON_TP_COMPONENTS.includes(type as any)) {
    throw new Error("assessment_type_invalid");
  }

  let saved = 0;

  for (const item of params.scores) {
    const studentId = txt(item.student_id);
    if (!studentId || !params.allowedStudentIds.has(studentId)) continue;

    if (!isValidScore(item.score)) {
      throw new Error(`invalid_score:${studentId}`);
    }

    const score = parseScore(item.score);
    const notes = txt(item.notes) || null;
    const assessmentDate =
      txt(item.assessment_date) ||
      params.assessmentDate ||
      null;

    const existing = await findExistingComponentScore(
      supabase,
      params.academicYearId,
      params.semesterNo,
      studentId,
      params.assignment.class_id,
      params.assignment.subject_id,
      type,
    );

    const payload = {
      student_id: studentId,
      class_id: params.assignment.class_id,
      subject_id: params.assignment.subject_id,
      learning_objective_id: null,
      teacher_id: params.teacherId,
      academic_year_id: params.academicYearId,
      semester_no: params.semesterNo,
      score,
      predicate: null,
      assessment_type: type,
      assessment_date: assessmentDate,
      notes,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { error } = await supabase
        .from("academic_scores")
        .update(payload)
        .eq("id", existing.id);

      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("academic_scores")
        .insert(payload);

      if (error) throw error;
    }

    saved++;
  }

  return saved;
}

async function saveTpScores(
  supabase: any,
  params: {
    academicYearId: string;
    semesterNo: number;
    assignment: any;
    teacherId: string;
    allowedStudentIds: Set<string>;
    objectiveId: string;
    scores: any[];
    assessmentDate: string | null;
  },
) {
  let saved = 0;

  for (const item of params.scores) {
    const studentId = txt(item.student_id);
    if (!studentId || !params.allowedStudentIds.has(studentId)) continue;

    if (!isValidScore(item.score)) {
      throw new Error(`invalid_score:${studentId}`);
    }

    const score = parseScore(item.score);
    const notes = txt(item.notes) || null;
    const assessmentDate =
      txt(item.assessment_date) ||
      params.assessmentDate ||
      null;

    const existing = await findExistingTpScore(
      supabase,
      params.academicYearId,
      params.semesterNo,
      studentId,
      params.assignment.class_id,
      params.assignment.subject_id,
      params.objectiveId,
    );

    const payload = {
      student_id: studentId,
      class_id: params.assignment.class_id,
      subject_id: params.assignment.subject_id,
      learning_objective_id: params.objectiveId,
      teacher_id: params.teacherId,
      academic_year_id: params.academicYearId,
      semester_no: params.semesterNo,
      score,
      predicate: null,
      assessment_type: "TP",
      assessment_date: assessmentDate,
      notes,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      const { error } = await supabase
        .from("academic_scores")
        .update(payload)
        .eq("id", existing.id);

      if (error) throw error;
    } else {
      const { error } = await supabase
        .from("academic_scores")
        .insert(payload);

      if (error) throw error;
    }

    saved++;
  }

  return saved;
}

// ============================================================================
// MAIN
// ============================================================================

async function loadScoreHistory(sb:any,body:any) {
  const period=await resolvePeriod(sb,txt(body.academic_year),Number(body.semester_no));
  const offset=Number(body.offset || 0);
  if(!Number.isSafeInteger(offset)||offset<0) return json({success:false,error:"offset_invalid"},400);
  let maxId=body.max_id||null;
  if(!offset&&!maxId){
   const latest=await sb.from("academic_score_history").select("id").order("id",{ascending:false}).limit(1);
   if(latest.error) throw latest.error;
   maxId=latest.data?.[0]?.id||0;
  }
  let query=sb.from("academic_score_history_report").select("*")
    .eq("academic_year_id",period.year.id).eq("semester_no",period.semesterNo)
    .order("id",{ascending:true}).range(offset,offset+499);
  if(body.class_name) query=query.eq("class_name",txt(body.class_name));
  for(const field of ["start","end"]) {
   if(body[field] && (!/^\d{4}-\d{2}-\d{2}$/.test(body[field])||!Number.isFinite(Date.parse(body[field]))))
    return json({success:false,error:"date_invalid"},400);
  }
  if(body.start) query=query.gte("changed_at",body.start+"T00:00:00+07:00");
  if(body.end) {
   const end=new Date(body.end+"T00:00:00+07:00");end.setUTCDate(end.getUTCDate()+1);
   query=query.lt("changed_at",end.toISOString());
  }
  query=query.lte("id",maxId);
  const {data,error}=await query;
  if(error) throw error;
  const rows=data||[];
  return json({success:true,rows,max_id:maxId,has_more:rows.length===500,academic_year:period.year.name,semester_no:period.semesterNo});

}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return json({ success: false, error: "method_not_allowed" }, 405);
  }

  try {
    const body = await req.json().catch(() => ({}));
    const action = low(body.action);
    const supabase = getSupabase();

    const auth = await validateSession(supabase, req, body);
    if (!auth.ok) return auth.response;

    const account = auth.account;

    const roles = await getRoles(supabase, account);

    if (
      !roles.some((role) =>
        ["guru", "walas", "akademik", "pimpinan", "admin"].includes(role)
      )
    ) {
      return json({ success: false, error: "forbidden" }, 403);
    }

    if (action === "history") {
      if (!roles.includes("akademik")) return json({success:false,error:"forbidden"},403);
      return await loadScoreHistory(supabase,body);
    }

    const useActivePeriod = action === "bootstrap" &&
      !txt(body.academic_year) && body.semester_no == null && body.semester == null;
    const period = useActivePeriod
      ? await resolveBootstrapPeriod(supabase)
      : await resolvePeriod(supabase,
          txt(body.academic_year) || DEFAULT_ACADEMIC_YEAR,
          Number(body.semester_no ?? body.semester ?? DEFAULT_SEMESTER));
    const semesterNo = period.semesterNo;

    if (action === "wwp") {
      return await loadWwpOnly(supabase, account, roles, period.year.id, semesterNo, txt(body.assignment_id));
    }

    const periodEditable=await scorePeriodActive(supabase,period.year.id,semesterNo);

    // Leger Kelas menggunakan dua action baca khusus. Action input/ubah nilai
    // tetap menggunakan penugasan guru dan validasi periode semula.
    const homeroomAction = ["homeroom_bootstrap", "homeroom_load"].includes(action);
    const homeroomIds = homeroomAction
      ? await loadHomeroomClassIds(supabase, account, period.year.id, semesterNo)
      : null;
    // Walas dikenali login (auth-user) dari penetapan kelas, bukan dari tabel user_roles.
    // Maka izin Leger Kelas ditentukan oleh penetapan wali kelas pada periode ini.
    if (homeroomAction && !homeroomIds?.length) {
      return json({
        success: false,
        error: "not_homeroom",
        message: "Akun ini belum ditetapkan sebagai wali kelas pada tahun ajaran dan semester terpilih.",
      }, 403);
    }

    if (action === "homeroom_bootstrap") {
      const assignments = await loadAssignments(supabase, account, roles, period.year.id, semesterNo, "", homeroomIds);
      return json({
        success: true,
        academic_year: period.year.name,
        semester_no: semesterNo,
        homeroom_class_ids: homeroomIds,
        assignments,
      });
    }

    // ------------------------------------------------------------------------
    // BOOTSTRAP
    // ------------------------------------------------------------------------
    if (action === "bootstrap") {
      const assignments = await loadAssignments(
        supabase,
        account,
        roles,
        period.year.id,
        semesterNo,
      );

      const {data:years,error:yearsError}=await supabase.from("academic_years").select("id,name,is_active").eq("school_unit_id",period.unit.id).order("name",{ascending:false});
      if(yearsError)throw yearsError;
      if(!periodEditable)for(const a of assignments)a.can_edit=false;
      return json({
        success: true,
        years:years||[],
        academic_year: period.year.name,
        academic_year_id: period.year.id,
        semester_no: semesterNo,
        roles,
        can_browse_all: canBrowseAll(roles),
        assignments,
      });
    }

    const assignmentId = txt(body.assignment_id);
    if (!assignmentId) {
      return json({ success: false, error: "assignment_required" }, 400);
    }

    const assignment = await getAssignment(
      supabase,
      account,
      roles,
      period.year.id,
      semesterNo,
      assignmentId,
      homeroomIds,
    );

    if (!assignment) {
      return json({ success: false, error: "assignment_forbidden" }, 403);
    }
    if(!periodEditable){
      assignment.can_edit=false;
      if(["save_component","save_tp"].includes(action))return json({success:false,error:"archive_read_only"},409);
    }


    // ------------------------------------------------------------------------
    // LOAD
    // ------------------------------------------------------------------------
    if (action === "load" || action === "homeroom_load") {
      const [roster, objectives] = await Promise.all([
        loadRoster(
          supabase,
          period.year.id,
          semesterNo,
          assignment.class_id,
        ),
        loadObjectives(
          supabase,
          period.year.id,
          semesterNo,
          assignment,
        ),
      ]);

      const studentIds = roster.map((x: any) => x.id);

      const [existingScores, walasWwp] = await Promise.all([
        loadExistingScores(supabase, period.year.id, semesterNo, assignment, studentIds),
        loadWalasWwp(supabase, period.year.id, semesterNo, studentIds),
      ]);

      const students = buildStudentMatrix(
        roster,
        objectives,
        existingScores,
        walasWwp,
      );

      return json({
        success: true,
        academic_year: period.year.name,
        semester_no: semesterNo,
        assignment,
        can_edit: assignment.can_edit,

        components: {
          tugas: TASK_COMPONENTS.slice(0, Math.max(1, objectives.length)),
          tp: objectives,
          other: ["WWP", "ASAS"],
        },

        wwp_by_walas: true,
        total_students: students.length,
        total_tp: objectives.length,
        students,
      });
    }

    // ------------------------------------------------------------------------
    // SAVE COMPONENT: Tugas 1-10 / WWP / ASAS
    // ------------------------------------------------------------------------
    if (action === "save_component") {
      if (!assignment.can_edit) {
        return json({ success: false, error: "read_only" }, 403);
      }

      const teacherId = txt(account.teacher_id);
      if (!teacherId) {
        return json({ success: false, error: "teacher_required" }, 403);
      }

      const assessmentType = upper(body.assessment_type);
      if (assessmentType === "WWP") {
        return json(
          { success: false, error: "wwp_by_walas", message: "WWP diisi walas di Input Rapor Semester." },
          400,
        );
      }
      if (!NON_TP_COMPONENTS.includes(assessmentType as any)) {
        return json(
          { success: false, error: "assessment_type_invalid" },
          400,
        );
      }

      const scores = Array.isArray(body.scores) ? body.scores : [];
      if (!scores.length) {
        return json({ success: false, error: "scores_empty" }, 400);
      }

      const roster = await loadRoster(
        supabase,
        period.year.id,
        semesterNo,
        assignment.class_id,
      );

      const allowedStudentIds = new Set(
        roster.map((x: any) => x.id),
      );

      const saved = await saveComponentScores(supabase, {
        academicYearId: period.year.id,
        semesterNo,
        assignment,
        teacherId,
        allowedStudentIds,
        assessmentType,
        scores,
        assessmentDate: txt(body.assessment_date) || null,
      });

      return json({
        success: true,
        saved,
        assessment_type: assessmentType,
      });
    }

    // ------------------------------------------------------------------------
    // SAVE TP
    // ------------------------------------------------------------------------
    if (action === "save_tp") {
      if (!assignment.can_edit) {
        return json({ success: false, error: "read_only" }, 403);
      }

      const teacherId = txt(account.teacher_id);
      if (!teacherId) {
        return json({ success: false, error: "teacher_required" }, 403);
      }

      const objectiveId = txt(body.learning_objective_id);
      if (!objectiveId) {
        return json(
          { success: false, error: "learning_objective_required" },
          400,
        );
      }

      const objectives = await loadObjectives(
        supabase,
        period.year.id,
        semesterNo,
        assignment,
      );

      const objective = objectives.find(
        (x: any) => x.id === objectiveId,
      );

      if (!objective) {
        return json(
          { success: false, error: "learning_objective_forbidden" },
          403,
        );
      }

      const scores = Array.isArray(body.scores) ? body.scores : [];
      if (!scores.length) {
        return json({ success: false, error: "scores_empty" }, 400);
      }

      const roster = await loadRoster(
        supabase,
        period.year.id,
        semesterNo,
        assignment.class_id,
      );

      const allowedStudentIds = new Set(
        roster.map((x: any) => x.id),
      );

      const saved = await saveTpScores(supabase, {
        academicYearId: period.year.id,
        semesterNo,
        assignment,
        teacherId,
        allowedStudentIds,
        objectiveId,
        scores,
        assessmentDate: txt(body.assessment_date) || null,
      });

      return json({
        success: true,
        saved,
        assessment_type: "TP",
        learning_objective: objective,
      });
    }

    return json({ success: false, error: "unknown_action" }, 400);
  } catch (error) {
    console.error("academic-scores error:", error);

    return json(
      {
        success: false,
        error: "server_error",
        detail:
          error instanceof Error
            ? error.message
            : String(error),
      },
      500,
    );
  }
});
