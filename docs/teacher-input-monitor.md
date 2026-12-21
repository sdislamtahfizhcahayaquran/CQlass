# Monitoring Input Guru

Frontend: `teacher-input-monitor.js`; SQL RPC: `public.cq_input_monitor_v1(p_token text,p_from date,p_to date,p_source text default null)`.

Scope: principal/admin all enumerated module sources, Kabid/HRD only their assigned domains (verified server-side with hashed CQlass session and active user_account_roles). Browser exposes aggregate date/class/related teacher/source, not individual student records. The page is intentionally read-only. The SQL function was installed on the CQlass Supabase project on 2026-12-22. To retrieve canonical database DDL for migration tracking, an authorized database administrator can query `SELECT pg_get_functiondef('public.cq_input_monitor_v1(text,date,date,text)'::regprocedure);`.

Semantics: date filter is most recent stored modification (updated_at with fallback to created_at where available) rather than event date or a complete immutable change journal. Newly created records are a subset of current rows. No timestamp, unavailable source, query error, and zero rows are separate statuses. Imported data can carry migration timestamps. An actor labeled teacher_id is a related teacher, not necessarily the person who saved a row. No automatic noncompliance or failed-save inference. No raw pupil data returned. CSV is limited to authorized aggregate rows; detail query caps groups at 10,001 (UI flags truncation and exports up to 10,000).

Rollback (frontend): revert the deployment commit. Database function is independent/read-only; if it is no longer needed, database administrator may remove it explicitly. Existing input tables and records were not changed.
