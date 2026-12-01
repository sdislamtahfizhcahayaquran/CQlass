import { createClient } from "https://esm.sh/@supabase/supabase-js@2.55.0";

const URL = Deno.env.get("SUPABASE_URL")!;
const KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SECRET_KEY")!;
const sb = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
const BUCKET = "profile-photos";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, apikey, authorization, x-session-token",
  "Access-Control-Allow-Methods": "GET,POST,DELETE,OPTIONS",
  "Content-Type": "application/json; charset=utf-8",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const text = (v: unknown) => String(v ?? "").trim();
const low = (v: unknown) => text(v).toLowerCase();
const active = (v: unknown) => !["nonaktif", "inactive", "disabled", "blocked", "blokir"].includes(low(v));

async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function authenticate(req: Request) {
  const raw = text(req.headers.get("x-session-token"));
  if (!raw) return null;
  const hash = await sha256(raw);
  const { data: session } = await sb
    .from("user_sessions")
    .select("user_account_id,expires_at,revoked_at")
    .eq("token_hash", hash)
    .maybeSingle();
  if (!session || session.revoked_at || !session.expires_at || new Date(session.expires_at).getTime() <= Date.now()) return null;
  const { data: account } = await sb
    .from("user_accounts")
    .select("id,username,status,teacher_id")
    .eq("id", session.user_account_id)
    .maybeSingle();
  if (!account || !active(account.status)) return null;
  return account;
}

async function signedUrl(userAccountId: string) {
  const { data: row } = await sb
    .from("user_profile_photos")
    .select("storage_path,updated_at")
    .eq("user_account_id", userAccountId)
    .maybeSingle();
  if (!row?.storage_path) return { exists: false, url: "", updated_at: null };
  const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(row.storage_path, 86400);
  if (error) throw error;
  return { exists: true, url: data?.signedUrl || "", updated_at: row.updated_at };
}

// Progres Rapor (Akademik): foto profil walas & guru partner, dicari dari nama guru.
// Hanya Admin, Pimpinan, dan Akademik. Maksimal 80 nama per permintaan.
const PHOTO_VIEWERS = ["admin", "pimpinan", "akademik", "kepala_sekolah", "kepsek"];
async function mayViewTeacherPhotos(account: any) {
  if (low(account.username) === "admin") return true;
  if (!account.teacher_id) return false;
  const { data } = await sb.from("user_roles").select("role_code").eq("teacher_id", account.teacher_id).eq("is_active", true);
  return (data || []).some((r: any) => PHOTO_VIEWERS.some((x) => low(r.role_code).includes(x)));
}
async function teacherPhotos(names: string[]) {
  const out: Record<string, string> = {};
  if (!names.length) return out;
  const { data: teachers } = await sb.from("teachers").select("id,full_name").in("full_name", names);
  const byTeacher = new Map((teachers || []).map((t: any) => [text(t.id), text(t.full_name)]));
  if (!byTeacher.size) return out;
  const { data: accounts } = await sb.from("user_accounts").select("id,teacher_id,status").in("teacher_id", [...byTeacher.keys()]);
  const byAccount = new Map((accounts || []).filter((a: any) => active(a.status)).map((a: any) => [text(a.id), byTeacher.get(text(a.teacher_id))!]));
  if (!byAccount.size) return out;
  const { data: rows } = await sb.from("user_profile_photos").select("user_account_id,storage_path").in("user_account_id", [...byAccount.keys()]);
  const list = (rows || []).filter((r: any) => text(r.storage_path));
  if (!list.length) return out;
  const { data: signed } = await sb.storage.from(BUCKET).createSignedUrls(list.map((r: any) => text(r.storage_path)), 86400);
  list.forEach((r: any, i: number) => {
    const url = text(signed?.[i]?.signedUrl);
    const name = byAccount.get(text(r.user_account_id));
    if (url && name) out[name] = url;
  });
  return out;
}

function decodeBase64(input: string) {
  const clean = input.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const account = await authenticate(req);
    if (!account) return json({ success: false, error: "session_invalid" }, 401);

    if (req.method === "GET") {
      const photo = await signedUrl(account.id);
      return json({ success: true, ...photo });
    }

    if (req.method === "DELETE") {
      const { data: row } = await sb
        .from("user_profile_photos")
        .select("storage_path")
        .eq("user_account_id", account.id)
        .maybeSingle();
      if (row?.storage_path) await sb.storage.from(BUCKET).remove([row.storage_path]);
      const { error } = await sb.from("user_profile_photos").delete().eq("user_account_id", account.id);
      if (error) throw error;
      return json({ success: true });
    }

    if (req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      if (low((body as any)?.action) === "teacher_photos") {
        if (!(await mayViewTeacherPhotos(account))) return json({ success: false, error: "forbidden" }, 403);
        const raw = Array.isArray((body as any)?.teacher_names) ? (body as any).teacher_names : [];
        const names = [...new Set(raw.map(text).filter(Boolean))].slice(0, 80) as string[];
        return json({ success: true, photos_by_name: await teacherPhotos(names) });
      }
      const mime = low((body as any)?.mime_type || (body as any)?.mimeType || "image/jpeg");
      if (!["image/jpeg", "image/png", "image/webp"].includes(mime)) {
        return json({ success: false, error: "invalid_image_type" }, 400);
      }
      const encoded = text((body as any)?.base64 || (body as any)?.image_base64);
      if (!encoded) return json({ success: false, error: "image_empty" }, 400);
      const bytes = decodeBase64(encoded);
      if (bytes.byteLength > 1048576) return json({ success: false, error: "image_too_large" }, 400);

      const ext = mime === "image/png" ? "png" : mime === "image/webp" ? "webp" : "jpg";
      const path = `${account.id}/profile.${ext}`;
      const { data: old } = await sb
        .from("user_profile_photos")
        .select("storage_path")
        .eq("user_account_id", account.id)
        .maybeSingle();
      if (old?.storage_path && old.storage_path !== path) await sb.storage.from(BUCKET).remove([old.storage_path]);

      const { error: uploadError } = await sb.storage.from(BUCKET).upload(path, bytes, {
        contentType: mime,
        upsert: true,
        cacheControl: "0",
      });
      if (uploadError) throw uploadError;

      const { error: dbError } = await sb.from("user_profile_photos").upsert({
        user_account_id: account.id,
        storage_path: path,
        mime_type: mime,
        file_size: bytes.byteLength,
        updated_at: new Date().toISOString(),
      });
      if (dbError) throw dbError;

      const photo = await signedUrl(account.id);
      return json({ success: true, ...photo });
    }

    return json({ success: false, error: "method_not_allowed" }, 405);
  } catch (error) {
    console.error(error);
    return json({ success: false, error: text((error as any)?.message) || "internal_error" }, 500);
  }
});
