// CQlass — Absensi karyawan lewat HP.
// Karyawan absen masuk/pulang dari HP sendiri: swafoto kamera langsung + lokasi GPS dalam radius sekolah
// + satu HP terdaftar per akun. Jam server (WIB) jadi acuan. Admin, HRD, dan Pimpinan melihat rekap.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-session-token",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const TZ = "Asia/Jakarta";
const BUCKET = "staff-attendance";
const MAX_PHOTO = 1024 * 1024;
const MANAGE = new Set(["admin", "hrd", "pimpinan"]);
const SETTINGS = new Set(["admin", "hrd"]);
const LEAVE_KINDS = ["izin", "sakit", "cuti", "dinas"];
const DEFAULT_HOURS: Record<string, any> = {
  "1": { on: true, in: "07:00", out: "16:00" }, "2": { on: true, in: "07:00", out: "16:00" },
  "3": { on: true, in: "07:00", out: "16:00" }, "4": { on: true, in: "07:00", out: "16:00" },
  "5": { on: true, in: "07:00", out: "16:00" }, "6": { on: false, in: "07:30", out: "12:00" },
  "7": { on: false, in: "07:00", out: "12:00" },
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
class Fail extends Error { constructor(public code: string, public status = 400, public extra: any = {}) { super(code); } }
const txt = (v: unknown) => String(v ?? "").trim();
const low = (v: unknown) => txt(v).toLowerCase();
const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v + "T12:00:00Z").toISOString().slice(0, 10) === v;
const isHHMM = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const secs = (v: unknown) => { const a = txt(v).split(":").map(Number); return (a[0] || 0) * 3600 + (a[1] || 0) * 60 + (a[2] || 0); };
const hhmm = (v: unknown) => txt(v).slice(0, 5);
function normRole(v: unknown) {
  const s = low(v).replace(/[-\s]+/g, "_").replace(/[^a-z0-9_]/g, "");
  if (s === "admin" || s.includes("administrator")) return "admin";
  if (s.includes("pimpinan") || s.includes("kepala_sekolah") || s === "kepsek") return "pimpinan";
  return s;
}
function serviceKey() {
  const packed = Deno.env.get("SUPABASE_SECRET_KEYS");
  if (packed) { try { const p = JSON.parse(packed); if (p?.default) return String(p.default); } catch (_) { /* */ } }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY") || "";
}
const sb = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });
async function sha256(s: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function jakarta(d = new Date()) {
  const p: Record<string, string> = {};
  for (const x of new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(d)) if (x.type !== "literal") p[x.type] = x.value;
  const hour = Number(p.hour) % 24;
  const dow = ({ Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 } as any)[p.weekday] || 0;
  return { date: `${p.year}-${p.month}-${p.day}`, dow, seconds: hour * 3600 + Number(p.minute) * 60 + Number(p.second), time: `${String(hour).padStart(2, "0")}:${p.minute}`, iso: d.toISOString() };
}
const dowOf = (date: string) => new Date(date + "T12:00:00Z").getUTCDay() || 7;
function monthDates(month: string) {
  const [y, m] = month.split("-").map(Number), out: string[] = [];
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  for (let d = 1; d <= last; d++) out.push(`${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  return out;
}
function addDays(date: string, n: number) { const d = new Date(date + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
function distanceM(lat1: number, lng1: number, lat2: number, lng2: number) {
  const R = 6371000, r = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * r / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lng2 - lng1) * r / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// ---------- Akun, role, dan siapa yang wajib absen ----------
async function authenticate(req: Request, body: any) {
  const token = txt(req.headers.get("x-session-token") || body?.session_token);
  if (!token) return null;
  const { data: s } = await sb.from("user_sessions").select("user_account_id,expires_at,revoked_at").eq("token_hash", await sha256(token)).maybeSingle();
  if (!s || s.revoked_at || !s.expires_at || Date.parse(s.expires_at) <= Date.now()) return null;
  const { data: a } = await sb.from("user_accounts").select("id,teacher_id,username,status").eq("id", s.user_account_id).maybeSingle();
  if (!a || ["nonaktif", "inactive", "disabled", "blocked", "blokir"].includes(low(a.status))) return null;
  const { data: r } = await sb.from("user_account_roles").select("role_code").eq("user_account_id", a.id);
  const roles = [...new Set([...(r || []).map((x: any) => normRole(x.role_code)), ...(low(a.username) === "admin" ? ["admin"] : [])].filter(Boolean))];
  return { ...a, roles, canManage: roles.some((x) => MANAGE.has(x)), canSettings: roles.some((x) => SETTINGS.has(x)) };
}
async function loadSettings() {
  const { data, error } = await sb.from("staff_attendance_settings").select("*").eq("id", 1).maybeSingle();
  if (error) throw error;
  const s: any = data || {};
  const hours: Record<string, any> = {};
  for (const k of Object.keys(DEFAULT_HOURS)) {
    const h = s.work_hours?.[k] || {};
    hours[k] = { on: h.on === undefined ? DEFAULT_HOURS[k].on : !!h.on, in: isHHMM(txt(h.in)) ? txt(h.in) : DEFAULT_HOURS[k].in, out: isHHMM(txt(h.out)) ? txt(h.out) : DEFAULT_HOURS[k].out };
  }
  return {
    school_lat: s.school_lat ?? null, school_lng: s.school_lng ?? null, location_name: txt(s.location_name),
    radius_m: Number(s.radius_m || 75), max_accuracy_m: Number(s.max_accuracy_m || 100),
    rollout: s.rollout === "all" ? "all" : "admin", work_hours: hours,
    late_tolerance_min: Number(s.late_tolerance_min || 0), open_from: hhmm(s.open_from || "05:00"),
    excluded_account_ids: (s.excluded_account_ids || []) as string[], active_since: s.active_since || null,
  };
}
// Semua akun aktif + nama + role. 60 akun, cukup dibaca sekali per permintaan rekap.
async function loadStaff(settings: any) {
  const [{ data: accts, error: e1 }, { data: roles, error: e2 }] = await Promise.all([
    sb.from("user_accounts").select("id,teacher_id,username,status").not("teacher_id", "is", null),
    sb.from("user_account_roles").select("user_account_id,role_code"),
  ]);
  if (e1) throw e1; if (e2) throw e2;
  const tids = [...new Set((accts || []).map((a: any) => a.teacher_id))];
  const { data: teachers, error: e3 } = tids.length ? await sb.from("teachers").select("id,full_name,position,status").in("id", tids) : { data: [], error: null };
  if (e3) throw e3;
  const tmap = new Map((teachers || []).map((t: any) => [t.id, t]));
  const rmap = new Map<string, string[]>();
  for (const r of roles || []) { const k = (r as any).user_account_id; rmap.set(k, [...(rmap.get(k) || []), normRole((r as any).role_code)]); }
  const excluded = new Set(settings.excluded_account_ids);
  return (accts || []).filter((a: any) => !["nonaktif", "inactive", "disabled", "blocked", "blokir"].includes(low(a.status))).map((a: any) => {
    const t: any = tmap.get(a.teacher_id) || {};
    const r = [...(rmap.get(a.id) || []), ...(low(a.username) === "admin" ? ["admin"] : [])];
    const isYayasan = r.includes("yayasan");
    const pilot = r.some((x) => MANAGE.has(x));
    const required = !isYayasan && !excluded.has(a.id) && (settings.rollout === "all" || pilot);
    return { id: a.id, teacher_id: a.teacher_id, name: txt(t.full_name) || txt(a.username), position: txt(t.position), roles: r, excluded: excluded.has(a.id), yayasan: isYayasan, required };
  }).sort((x: any, y: any) => x.name.localeCompare(y.name, "id"));
}
function eligibility(me: any, settings: any) {
  if (me.roles.includes("yayasan")) return { ok: false, reason: "Akun Yayasan tidak wajib absen." };
  if (settings.excluded_account_ids.includes(me.id)) return { ok: false, reason: "Akun ini dibebaskan dari absensi oleh admin." };
  if (settings.rollout !== "all" && !me.canManage) return { ok: false, reason: "Absensi lewat HP masih uji coba untuk Admin, HRD, dan Pimpinan. Admin akan memberi tahu bila sudah berlaku untuk semua." };
  return { ok: true, reason: "" };
}

// ---------- Aturan hari kerja dan status harian ----------
async function calendarFor(start: string, end: string) {
  const [{ data: ov, error: e1 }, { data: kal, error: e2 }] = await Promise.all([
    sb.from("staff_attendance_day_overrides").select("work_date,is_workday,title").gte("work_date", start).lte("work_date", end),
    sb.from("school_calendar_days").select("calendar_date,day_type,title").gte("calendar_date", start).lte("calendar_date", end).eq("day_type", "holiday"),
  ]);
  if (e1) throw e1; if (e2) throw e2;
  return { overrides: new Map((ov || []).map((r: any) => [r.work_date, r])), holidays: new Map((kal || []).map((r: any) => [r.calendar_date, r])) };
}
function dayRule(date: string, settings: any, cal: any) {
  const dow = dowOf(date);
  const h = settings.work_hours[String(dow)] || DEFAULT_HOURS["1"];
  const base = h.on ? h : settings.work_hours["1"];
  const ov = cal.overrides.get(date);
  if (ov) return { work: !!ov.is_workday, title: txt(ov.title) || (ov.is_workday ? "Hari masuk khusus" : "Libur karyawan"), in: base.in, out: base.out };
  const hol = cal.holidays.get(date);
  if (hol) return { work: false, title: txt(hol.title) || "Libur (kalender akademik)", in: base.in, out: base.out };
  return { work: !!h.on, title: h.on ? "" : (dow === 7 ? "Ahad" : dow === 6 ? "Sabtu" : "Libur"), in: h.in, out: h.out };
}
function localOf(iso: string) { const j = jakarta(new Date(iso)); return { date: j.date, seconds: j.seconds, time: j.time }; }
function computeDay(date: string, rule: any, recs: any, leave: any, settings: any, now: any, startDate: string | null) {
  const masuk = recs?.masuk, pulang = recs?.pulang;
  const out: any = { date, work: rule.work, title: rule.title, in: rule.in, out: rule.out, masuk: masuk ? localOf(masuk.recorded_at).time : "", pulang: pulang ? localOf(pulang.recorded_at).time : "", late_min: 0, early_min: 0, no_pulang: false, manual: !!(masuk?.method === "manual" || pulang?.method === "manual"), leave: leave ? { id: leave.id, kind: leave.kind, note: txt(leave.note) } : null };
  if (masuk) {
    const t = localOf(masuk.recorded_at).seconds;
    if (rule.work && t > secs(rule.in) + settings.late_tolerance_min * 60) out.late_min = Math.ceil((t - secs(rule.in)) / 60);
    if (pulang) { const p = localOf(pulang.recorded_at).seconds; if (rule.work && p < secs(rule.out)) out.early_min = Math.ceil((secs(rule.out) - p) / 60); }
    else if (date < now.date || (date === now.date && now.seconds > secs(rule.out) + 3 * 3600)) out.no_pulang = true;
    out.code = !rule.work ? "hadir_libur" : out.late_min > 0 ? "terlambat" : "hadir";
    return out;
  }
  if (!rule.work) { out.code = "libur"; return out; }
  if (leave) { out.code = leave.kind; return out; }
  if (date > now.date) { out.code = "akan_datang"; return out; }
  if (!startDate || date < startDate) { out.code = "belum_berlaku"; return out; }
  if (date === now.date && now.seconds <= secs(rule.out)) { out.code = "belum_absen"; return out; }
  out.code = "alfa"; return out;
}
async function recordsFor(accountIds: string[], start: string, end: string) {
  if (!accountIds.length) return [];
  const { data, error } = await sb.from("staff_attendance_records").select("id,user_account_id,work_date,kind,recorded_at,method,distance_m,accuracy_m,photo_path,manual_reason,note").in("user_account_id", accountIds).gte("work_date", start).lte("work_date", end).order("recorded_at");
  if (error) throw error; return data || [];
}
async function leavesFor(accountIds: string[], start: string, end: string, statuses = ["approved"]) {
  if (!accountIds.length) return [];
  const { data, error } = await sb.from("staff_attendance_leaves").select("id,user_account_id,start_date,end_date,kind,note,status,attachment_path,decision_note,created_at,decided_at").in("user_account_id", accountIds).in("status", statuses).lte("start_date", end).gte("end_date", start).order("start_date");
  if (error) throw error; return data || [];
}
function indexRecords(rows: any[]) {
  const m = new Map<string, any>();
  for (const r of rows) { const k = `${r.user_account_id}|${r.work_date}`; const v = m.get(k) || {}; v[r.kind] = r; m.set(k, v); }
  return m;
}
function leaveOn(leaves: any[], accountId: string, date: string) { return leaves.find((l) => l.user_account_id === accountId && l.start_date <= date && l.end_date >= date) || null; }
async function firstRecordDates(accountIds: string[]) {
  const m = new Map<string, string>();
  if (!accountIds.length) return m;
  const { data } = await sb.from("staff_attendance_records").select("user_account_id,work_date").in("user_account_id", accountIds).order("work_date").limit(5000);
  for (const r of data || []) if (!m.has((r as any).user_account_id)) m.set((r as any).user_account_id, (r as any).work_date);
  return m;
}
// Hari alfa baru dihitung sejak absensi berlaku untuk semua (active_since); saat uji coba sejak absen pertama akun itu.
function startFor(settings: any, firsts: Map<string, string>, id: string) { return settings.active_since || firsts.get(id) || null; }
async function signMany(paths: string[]) {
  const list = [...new Set(paths.filter(Boolean))];
  const out = new Map<string, string>();
  if (!list.length) return out;
  const { data } = await sb.storage.from(BUCKET).createSignedUrls(list, 3600);
  for (const x of data || []) if ((x as any).path && (x as any).signedUrl) out.set((x as any).path, (x as any).signedUrl);
  return out;
}
function decodePhoto(b64: string) {
  const clean = b64.replace(/^data:image\/jpeg;base64,/, "");
  const raw = atob(clean); const bytes = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  if (bytes.byteLength > MAX_PHOTO) throw new Fail("photo_too_large", 413);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Fail("photo_type_invalid");
  return bytes;
}
async function upload(path: string, b64: string) {
  const { error } = await sb.storage.from(BUCKET).upload(path, decodePhoto(b64), { contentType: "image/jpeg", upsert: false });
  if (error) throw error;
}

// ---------- Aksi karyawan ----------
async function device(me: any, deviceId: string, userAgent: string, create: boolean) {
  if (deviceId.length < 16 || deviceId.length > 100) return { status: "missing", id: null };
  const hash = await sha256(`${me.id}:${deviceId}`);
  const { data: rows, error } = await sb.from("staff_attendance_devices").select("id,device_hash,status").eq("user_account_id", me.id);
  if (error) throw error;
  const mine = (rows || []).find((r: any) => r.device_hash === hash);
  if (mine) return { status: mine.status, id: mine.id };
  if (!create) return { status: (rows || []).some((r: any) => r.status === "approved") ? "new" : "first", id: null };
  const first = !(rows || []).some((r: any) => r.status === "approved");
  const { data, error: e2 } = await sb.from("staff_attendance_devices").insert({ user_account_id: me.id, device_hash: hash, user_agent: userAgent.slice(0, 300), status: first ? "approved" : "pending", decided_at: first ? new Date().toISOString() : null }).select("id,status").single();
  if (e2) throw e2;
  return { status: data.status, id: data.id };
}
async function today(me: any, settings: any, b: any) {
  const now = jakarta();
  const cal = await calendarFor(now.date, now.date);
  const rule = dayRule(now.date, settings, cal);
  const [recs, leaves, firsts] = await Promise.all([recordsFor([me.id], now.date, now.date), leavesFor([me.id], now.date, now.date), firstRecordDates([me.id])]);
  const idx = indexRecords(recs).get(`${me.id}|${now.date}`) || {};
  const urls = await signMany(recs.map((r: any) => r.photo_path));
  const day = computeDay(now.date, rule, idx, leaveOn(leaves, me.id, now.date), settings, now, startFor(settings, firsts, me.id) || now.date);
  const shots = recs.map((r: any) => ({ kind: r.kind, time: localOf(r.recorded_at).time, method: r.method, distance_m: r.distance_m === null ? null : Math.round(r.distance_m), photo_url: urls.get(r.photo_path) || "", note: txt(r.note || r.manual_reason) }));
  return { date: now.date, server_time: now.time, rule, day, records: shots, device: await device(me, txt(b.device_id), "", false) };
}
async function check(me: any, settings: any, b: any, req: Request) {
  const elig = eligibility(me, settings);
  if (!elig.ok) throw new Fail("not_eligible", 403, { message: elig.reason });
  if (settings.school_lat === null || settings.school_lng === null) throw new Fail("location_not_set", 409);
  const kind = txt(b.kind);
  if (!["masuk", "pulang"].includes(kind)) throw new Fail("invalid_kind");
  const now = jakarta();
  if (now.seconds < secs(settings.open_from)) throw new Fail("too_early", 409, { open_from: settings.open_from });
  const lat = Number(b.lat), lng = Number(b.lng), acc = Number(b.accuracy);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Fail("location_required");
  if (!Number.isFinite(acc) || acc > settings.max_accuracy_m) throw new Fail("accuracy_low", 409, { accuracy_m: Math.round(acc || 0), max_accuracy_m: settings.max_accuracy_m });
  const dist = distanceM(lat, lng, settings.school_lat, settings.school_lng);
  if (dist > settings.radius_m) throw new Fail("out_of_radius", 409, { distance_m: Math.round(dist), radius_m: settings.radius_m });
  const dev = await device(me, txt(b.device_id), txt(req.headers.get("user-agent")), true);
  if (dev.status !== "approved") throw new Fail(dev.status === "revoked" ? "device_revoked" : "device_pending", 403);
  const recs = await recordsFor([me.id], now.date, now.date);
  const has = (k: string) => recs.some((r: any) => r.kind === k);
  if (has(kind)) throw new Fail("already_checked", 409);
  let note = "";
  if (kind === "pulang") {
    if (!has("masuk")) throw new Fail("masuk_first", 409);
    const cal = await calendarFor(now.date, now.date);
    const rule = dayRule(now.date, settings, cal);
    note = txt(b.note).slice(0, 300);
    if (rule.work && now.seconds < secs(rule.out) && note.length < 3) throw new Fail("early_note_required", 409, { out: rule.out });
  }
  const b64 = txt(b.photo_base64);
  if (!b64) throw new Fail("photo_required");
  const path = `${me.id}/${now.date}/${kind}-${crypto.randomUUID()}.jpg`;
  await upload(path, b64);
  const { error } = await sb.from("staff_attendance_records").insert({ user_account_id: me.id, teacher_id: me.teacher_id, work_date: now.date, kind, recorded_at: now.iso, method: "selfie", lat, lng, accuracy_m: acc, distance_m: dist, device_id: dev.id, photo_path: path, note: note || null, created_by: me.id });
  if (error) { await sb.storage.from(BUCKET).remove([path]); if (String((error as any).code) === "23505") throw new Fail("already_checked", 409); throw error; }
  return { success: true, kind, time: now.time, distance_m: Math.round(dist) };
}
async function history(me: any, settings: any, accountId: string, month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Fail("invalid_month");
  const dates = monthDates(month), start = dates[0], end = dates[dates.length - 1], now = jakarta();
  const [cal, recs, leaves, firsts] = await Promise.all([calendarFor(start, end), recordsFor([accountId], start, end), leavesFor([accountId], start, end), firstRecordDates([accountId])]);
  const idx = indexRecords(recs);
  const days = dates.map((d) => computeDay(d, dayRule(d, settings, cal), idx.get(`${accountId}|${d}`), leaveOn(leaves, accountId, d), settings, now, startFor(settings, firsts, accountId)));
  return { month, days, summary: summarize(days) };
}
function summarize(days: any[]) {
  const s: any = { hari_kerja: 0, hadir: 0, terlambat: 0, menit_terlambat: 0, izin: 0, sakit: 0, cuti: 0, dinas: 0, alfa: 0, tidak_absen_pulang: 0, pulang_cepat: 0, hadir_libur: 0 };
  for (const d of days) {
    if (d.work && !["akan_datang", "belum_berlaku"].includes(d.code)) s.hari_kerja++;
    if (["hadir", "terlambat"].includes(d.code)) s.hadir++;
    if (d.code === "hadir_libur") s.hadir_libur++;
    if (d.code === "terlambat") { s.terlambat++; s.menit_terlambat += d.late_min; }
    if (LEAVE_KINDS.includes(d.code)) s[d.code]++;
    if (d.code === "alfa") s.alfa++;
    if (d.no_pulang) s.tidak_absen_pulang++;
    if (d.early_min > 0) s.pulang_cepat++;
  }
  return s;
}
async function leaveSubmit(me: any, settings: any, b: any) {
  const elig = eligibility(me, settings);
  if (!elig.ok) throw new Fail("not_eligible", 403, { message: elig.reason });
  const kind = txt(b.kind), start = txt(b.start_date), end = txt(b.end_date) || start, note = txt(b.note).slice(0, 500);
  if (!LEAVE_KINDS.includes(kind) || !isDate(start) || !isDate(end) || end < start) throw new Fail("invalid_leave");
  const now = jakarta();
  if (start < addDays(now.date, -30) || end > addDays(now.date, 120)) throw new Fail("leave_date_range");
  if (note.length < 3) throw new Fail("leave_note_required");
  const clash = await leavesFor([me.id], start, end, ["pending", "approved"]);
  if (clash.length) throw new Fail("leave_overlap", 409);
  let path: string | null = null;
  if (txt(b.attachment_base64)) { path = `leaves/${me.id}/${crypto.randomUUID()}.jpg`; await upload(path, txt(b.attachment_base64)); }
  const { error } = await sb.from("staff_attendance_leaves").insert({ user_account_id: me.id, start_date: start, end_date: end, kind, note, attachment_path: path, created_by: me.id });
  if (error) { if (path) await sb.storage.from(BUCKET).remove([path]); throw error; }
  return { success: true };
}
async function myLeaves(me: any) {
  const { data, error } = await sb.from("staff_attendance_leaves").select("id,start_date,end_date,kind,note,status,decision_note,created_at").eq("user_account_id", me.id).order("created_at", { ascending: false }).limit(30);
  if (error) throw error; return data || [];
}

// ---------- Aksi Admin, HRD, Pimpinan ----------
async function dayBoard(settings: any, date: string) {
  if (!isDate(date)) throw new Fail("invalid_date");
  const now = jakarta();
  const staff = (await loadStaff(settings)).filter((x: any) => x.required);
  const ids = staff.map((x: any) => x.id);
  const [cal, recs, leaves, firsts] = await Promise.all([calendarFor(date, date), recordsFor(ids, date, date), leavesFor(ids, date, date), firstRecordDates(ids)]);
  const rule = dayRule(date, settings, cal), idx = indexRecords(recs), urls = await signMany(recs.map((r: any) => r.photo_path));
  const rows = staff.map((p: any) => {
    const rr = idx.get(`${p.id}|${date}`) || {};
    const d = computeDay(date, rule, rr, leaveOn(leaves, p.id, date), settings, now, startFor(settings, firsts, p.id));
    const shot = (r: any) => r ? { time: localOf(r.recorded_at).time, method: r.method, distance_m: r.distance_m === null ? null : Math.round(r.distance_m), photo_url: urls.get(r.photo_path) || "", note: txt(r.note || r.manual_reason) } : null;
    return { id: p.id, name: p.name, position: p.position, ...d, masuk_detail: shot(rr.masuk), pulang_detail: shot(rr.pulang) };
  });
  return { date, rule, rows };
}
async function monthBoard(settings: any, month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Fail("invalid_month");
  const dates = monthDates(month), start = dates[0], end = dates[dates.length - 1], now = jakarta();
  const staff = (await loadStaff(settings)).filter((x: any) => x.required);
  const ids = staff.map((x: any) => x.id);
  const [cal, recs, leaves, firsts] = await Promise.all([calendarFor(start, end), recordsFor(ids, start, end), leavesFor(ids, start, end), firstRecordDates(ids)]);
  const idx = indexRecords(recs), rules = new Map(dates.map((d) => [d, dayRule(d, settings, cal)]));
  const rows = staff.map((p: any) => {
    const days = dates.map((d) => computeDay(d, rules.get(d), idx.get(`${p.id}|${d}`), leaveOn(leaves, p.id, d), settings, now, startFor(settings, firsts, p.id)));
    return { id: p.id, name: p.name, position: p.position, summary: summarize(days), days: days.map((d) => ({ date: d.date, code: d.code, masuk: d.masuk, pulang: d.pulang, late_min: d.late_min, early_min: d.early_min, no_pulang: d.no_pulang, manual: d.manual })) };
  });
  return { month, dates: dates.map((d) => ({ date: d, ...rules.get(d) })), rows };
}
async function approvals(settings: any) {
  const staff = await loadStaff(settings);
  const name = new Map(staff.map((x: any) => [x.id, x.name]));
  const [{ data: lv, error: e1 }, { data: dv, error: e2 }, { data: recent, error: e3 }] = await Promise.all([
    sb.from("staff_attendance_leaves").select("id,user_account_id,start_date,end_date,kind,note,attachment_path,status,created_at").eq("status", "pending").order("created_at"),
    sb.from("staff_attendance_devices").select("id,user_account_id,user_agent,status,created_at").eq("status", "pending").order("created_at"),
    sb.from("staff_attendance_leaves").select("id,user_account_id,start_date,end_date,kind,note,status,decision_note,decided_at").in("status", ["approved", "rejected"]).order("decided_at", { ascending: false }).limit(20),
  ]);
  if (e1) throw e1; if (e2) throw e2; if (e3) throw e3;
  const urls = await signMany((lv || []).map((x: any) => x.attachment_path));
  return {
    leaves: (lv || []).map((x: any) => ({ ...x, name: name.get(x.user_account_id) || "Karyawan", attachment_url: urls.get(x.attachment_path) || "", attachment_path: undefined })),
    devices: (dv || []).map((x: any) => ({ ...x, name: name.get(x.user_account_id) || "Karyawan" })),
    recent: (recent || []).map((x: any) => ({ ...x, name: name.get(x.user_account_id) || "Karyawan" })),
  };
}
async function leaveDecide(me: any, b: any) {
  const id = txt(b.id), decision = txt(b.decision);
  if (!["approved", "rejected"].includes(decision)) throw new Fail("invalid_decision");
  const { data, error } = await sb.from("staff_attendance_leaves").update({ status: decision, decided_by: me.id, decided_at: new Date().toISOString(), decision_note: txt(b.note).slice(0, 300) || null }).eq("id", id).eq("status", "pending").select("id");
  if (error) throw error; if (!data?.length) throw new Fail("not_found", 404);
  return { success: true };
}
async function deviceDecide(me: any, b: any) {
  const id = txt(b.id), decision = txt(b.decision);
  if (!["approved", "revoked"].includes(decision)) throw new Fail("invalid_decision");
  const { data: row, error } = await sb.from("staff_attendance_devices").select("id,user_account_id").eq("id", id).maybeSingle();
  if (error) throw error; if (!row) throw new Fail("not_found", 404);
  const stamp = { decided_by: me.id, decided_at: new Date().toISOString() };
  if (decision === "approved") {
    const { error: e1 } = await sb.from("staff_attendance_devices").update({ status: "revoked", ...stamp }).eq("user_account_id", row.user_account_id).eq("status", "approved").neq("id", id);
    if (e1) throw e1;
  }
  const { error: e2 } = await sb.from("staff_attendance_devices").update({ status: decision, ...stamp }).eq("id", id);
  if (e2) throw e2;
  return { success: true };
}
async function manualEntry(me: any, settings: any, b: any) {
  const target = txt(b.user_account_id), date = txt(b.date), kind = txt(b.kind), time = txt(b.time), reason = txt(b.reason).slice(0, 300);
  if (!isDate(date) || !["masuk", "pulang"].includes(kind) || !isHHMM(time)) throw new Fail("invalid_manual");
  if (reason.length < 3) throw new Fail("manual_reason_required");
  if (date > jakarta().date) throw new Fail("future_date");
  const staff = await loadStaff(settings);
  const p: any = staff.find((x: any) => x.id === target);
  if (!p) throw new Fail("not_found", 404);
  const recordedAt = new Date(`${date}T${time}:00+07:00`).toISOString();
  const { data: old } = await sb.from("staff_attendance_records").select("id,photo_path,lat").eq("user_account_id", target).eq("work_date", date).eq("kind", kind).maybeSingle();
  if (old) {
    const { error } = await sb.from("staff_attendance_records").update({ method: "manual", recorded_at: recordedAt, manual_reason: reason, created_by: me.id }).eq("id", old.id);
    if (error) throw error;
  } else {
    const { error } = await sb.from("staff_attendance_records").insert({ user_account_id: target, teacher_id: p.teacher_id, work_date: date, kind, recorded_at: recordedAt, method: "manual", manual_reason: reason, created_by: me.id });
    if (error) throw error;
  }
  return { success: true };
}
async function settingsGet(settings: any) {
  const now = jakarta();
  const [{ data: ov, error }, staff] = await Promise.all([
    sb.from("staff_attendance_day_overrides").select("work_date,is_workday,title").gte("work_date", addDays(now.date, -60)).order("work_date"),
    loadStaff(settings),
  ]);
  if (error) throw error;
  return { settings, overrides: ov || [], staff: staff.map((x: any) => ({ id: x.id, name: x.name, position: x.position, excluded: x.excluded, yayasan: x.yayasan })) };
}
async function settingsSave(me: any, current: any, b: any) {
  const patch: any = { updated_by: me.id, updated_at: new Date().toISOString() };
  if (b.school_lat !== undefined || b.school_lng !== undefined) {
    const lat = Number(b.school_lat), lng = Number(b.school_lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new Fail("invalid_location");
    patch.school_lat = lat; patch.school_lng = lng;
  }
  if (b.location_name !== undefined) patch.location_name = txt(b.location_name).slice(0, 120) || null;
  if (b.radius_m !== undefined) { const v = Math.round(Number(b.radius_m)); if (!(v >= 10 && v <= 1000)) throw new Fail("invalid_radius"); patch.radius_m = v; }
  if (b.max_accuracy_m !== undefined) { const v = Math.round(Number(b.max_accuracy_m)); if (!(v >= 10 && v <= 1000)) throw new Fail("invalid_accuracy"); patch.max_accuracy_m = v; }
  if (b.late_tolerance_min !== undefined) { const v = Math.round(Number(b.late_tolerance_min)); if (!(v >= 0 && v <= 120)) throw new Fail("invalid_tolerance"); patch.late_tolerance_min = v; }
  if (b.open_from !== undefined) { if (!isHHMM(txt(b.open_from))) throw new Fail("invalid_time"); patch.open_from = txt(b.open_from); }
  if (b.work_hours !== undefined) {
    const wh: any = {};
    for (const k of Object.keys(DEFAULT_HOURS)) {
      const h = b.work_hours?.[k];
      if (!h || !isHHMM(txt(h.in)) || !isHHMM(txt(h.out)) || secs(h.in) >= secs(h.out)) throw new Fail("invalid_work_hours", 400, { day: k });
      wh[k] = { on: !!h.on, in: txt(h.in), out: txt(h.out) };
    }
    patch.work_hours = wh;
  }
  if (b.excluded_account_ids !== undefined) {
    if (!Array.isArray(b.excluded_account_ids)) throw new Fail("invalid_excluded");
    patch.excluded_account_ids = [...new Set(b.excluded_account_ids.map(txt).filter((x: string) => /^[0-9a-f-]{36}$/i.test(x)))];
  }
  if (b.rollout !== undefined) {
    if (!["admin", "all"].includes(txt(b.rollout))) throw new Fail("invalid_rollout");
    if (b.rollout === "all" && (current.school_lat === null && patch.school_lat === undefined)) throw new Fail("location_not_set", 409);
    patch.rollout = b.rollout;
    if (b.rollout === "all" && !current.active_since) patch.active_since = jakarta().date;
  }
  if (b.active_since !== undefined) { const v = txt(b.active_since); if (v && !isDate(v)) throw new Fail("invalid_date"); patch.active_since = v || null; }
  const { error } = await sb.from("staff_attendance_settings").update(patch).eq("id", 1);
  if (error) throw error;
  return { success: true };
}
async function overrideSave(me: any, b: any) {
  const date = txt(b.date);
  if (!isDate(date)) throw new Fail("invalid_date");
  if (b.remove) { const { error } = await sb.from("staff_attendance_day_overrides").delete().eq("work_date", date); if (error) throw error; return { success: true }; }
  const { error } = await sb.from("staff_attendance_day_overrides").upsert({ work_date: date, is_workday: !!b.is_workday, title: txt(b.title).slice(0, 120) || null, updated_by: me.id, updated_at: new Date().toISOString() });
  if (error) throw error; return { success: true };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ success: false, error: "method_not_allowed" }, 405);
  let b: any = {};
  try { b = await req.json(); } catch { return json({ success: false, error: "invalid_json" }, 400); }
  try {
    const me = await authenticate(req, b);
    if (!me) return json({ success: false, error: "session_expired" }, 401);
    const settings = await loadSettings();
    const action = txt(b.action || "bootstrap");
    const { data: t } = await sb.from("teachers").select("full_name,position").eq("id", me.teacher_id).maybeSingle();

    if (action === "bootstrap") {
      const elig = eligibility(me, settings);
      return json({ success: true,
        me: { id: me.id, name: txt(t?.full_name) || txt(me.username), position: txt(t?.position), can_manage: me.canManage, can_settings: me.canSettings },
        eligible: elig.ok, eligible_reason: elig.reason,
        settings: { location_set: settings.school_lat !== null, location_name: settings.location_name, radius_m: settings.radius_m, max_accuracy_m: settings.max_accuracy_m, rollout: settings.rollout, open_from: settings.open_from, late_tolerance_min: settings.late_tolerance_min, school_lat: settings.school_lat, school_lng: settings.school_lng },
        today: await today(me, settings, b) });
    }
    if (action === "check") return json(await check(me, settings, b, req));
    if (action === "history") return json({ success: true, ...(await history(me, settings, me.id, txt(b.month))) });
    if (action === "leave_submit") return json(await leaveSubmit(me, settings, b));
    if (action === "my_leaves") return json({ success: true, leaves: await myLeaves(me) });
    if (action === "leave_cancel") {
      const { data, error } = await sb.from("staff_attendance_leaves").update({ status: "cancelled" }).eq("id", txt(b.id)).eq("user_account_id", me.id).eq("status", "pending").select("id");
      if (error) throw error; if (!data?.length) throw new Fail("not_found", 404);
      return json({ success: true });
    }

    if (!me.canManage) return json({ success: false, error: "forbidden" }, 403);
    if (action === "day") return json({ success: true, ...(await dayBoard(settings, txt(b.date) || jakarta().date)) });
    if (action === "month") return json({ success: true, ...(await monthBoard(settings, txt(b.month))) });
    if (action === "person_month") return json({ success: true, ...(await history(me, settings, txt(b.user_account_id), txt(b.month))) });
    if (action === "approvals") return json({ success: true, ...(await approvals(settings)) });
    if (action === "leave_decide") return json(await leaveDecide(me, b));
    if (action === "device_decide") return json(await deviceDecide(me, b));
    if (action === "settings_get") return json({ success: true, can_edit: me.canSettings, ...(await settingsGet(settings)) });

    if (!me.canSettings) return json({ success: false, error: "forbidden" }, 403);
    if (action === "manual") return json(await manualEntry(me, settings, b));
    if (action === "settings_save") return json(await settingsSave(me, settings, b));
    if (action === "override_save") return json(await overrideSave(me, b));
    return json({ success: false, error: "unknown_action" }, 400);
  } catch (e) {
    if (e instanceof Fail) return json({ success: false, error: e.code, ...e.extra }, e.status);
    console.error("staff-attendance", e);
    return json({ success: false, error: "server_error", message: e instanceof Error ? e.message : String(e) }, 500);
  }
});
