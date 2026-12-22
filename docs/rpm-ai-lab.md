# RPM AI Lab — draft sandbox, not deployed

## Audit
- Existing CQlass frontend is plain JS, with Admin sidebar guarded by currentUser.role. Backend uses hashed custom session tokens and user_account_roles. The lab independently verifies actual account status, unexpired/unrevoked session and explicit active admin role server-side. No username bypass.
- Master TP uses learning_objectives, subjects, academic_years, school_units. Lab only SELECTs these and uses explicit semester reference (never changes active period).
- Existing LP monitoring invokes rpp-lp-manager, whose function source is absent from this repository snapshot; an authoritative ATP table was not established. LP/ATP are manual simulated inputs pending schema verification.
- Existing Pages workflow deploys main on push, so do not merge this draft before tests and deployment readiness.

## Contents
Mock is a fixed diagram-batang IV example (no upstream call). Live generates RPM, LKPD, assessments, 15 slide outlines and 5 quiz questions. Slide export is HTML 16:9 rather than PPTX; visual descriptions are text, no image generator. Quiz HTML uses data, not model-generated executable code. TXT export, no Word template yet. Session counters reflect responses reported to the app, not actual remaining quota or durable accounting; check provider dashboard for authoritative quota. No student records should be sent. No existing data is written, no migration required.

## Safe staged deployment
1. Run node --test tests/rpm-ai-lab.test.mjs and node --check admin-rpm-ai-lab.js. Run all existing CQlass tests. Test frontend in a staging browser with fake sessions and mock service.
2. Set OLAGON_API_KEY using Supabase Edge Functions Secrets (do not enter it in public GitHub or source, do not share it). Leave RPM_AI_LAB_LIVE_ENABLED unset/false by default. Deploy only rpm-ai-lab Edge Function with the same gateway JWT configuration as existing custom-session functions; internal auth must remain enabled. Verify with actual Admin session, expired/revoked session, non-Admin role and missing session. Never expose the service key.
3. Verify read-only TP catalog, mock export and game offline. Review results. Only then set RPM_AI_LAB_LIVE_ENABLED=true in staging or authorized sandbox and try one confirmed simulated request. Validate provider usage, timeouts, invalid output, and all UI controls. Add persistent budget enforcement before general rollout.
4. Merge after successful checks; GitHub Pages main workflow will publish UI. Keep Guru Mapel disabled. Rollback by setting RPM_AI_LAB_LIVE_ENABLED=false, reverting frontend commit, and disabling/removing only this new Edge Function if necessary.

No live Supabase tests or credential configuration were performed by this branch. Do not treat the unit tests as deployment acceptance.
