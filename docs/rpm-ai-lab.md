# RPM AI Lab Beta — Admin CQlass, simulation only

## Scope and safety
- The UI and its sidebar entry are guarded by the CQlass Admin role. The deployed Edge Function independently verifies the hashed custom session, expiration, revocation, active account, and explicit active Admin role. Missing and invalid tokens are rejected.
- The UI is explicitly locked to simulation even if a server advertises live access. For the backend, keep RPM_AI_LAB_LIVE_ENABLED unset or false; keep OLAGON_API_KEY in Supabase Secrets only. Do not expose any credential.
- Master TP reads learning_objectives, subjects, academic_years and school_units. Semester selection is a reference filter only; it never changes the active semester. No database changes or role grants.
- Live LP/ATP integration is not confirmed. LP and ATP inputs are manual/simulated. Use no student identities.

## Beta UI
Admin → Data → RPM AI Lab Beta → Jalankan simulasi contoh. The mock returns a fixed Grade IV bar-chart example: RPM 60 minutes, LKPD, assessment/rubric, 15 slide outlines and 5 game questions. Mock does not call Olagon. Editing inputs does not change the fixed mock output. Download outputs in TXT and HTML; PPTX, generated visuals, and Word-template export are not yet implemented. Usage counters show reported requests/tokens in the current page session, not provider quota; the Olagon dashboard is authoritative.

## Verification and release gates
- Supabase rpm-ai-lab v1 is active and its two source files match the PR. The school reported a successful Admin status and mock, read-only TP totals in both reference semesters, and HTTP 403 admin_only for missing/fake sessions. Status reported live:false.
- Read-only database verification on 22 Dec 2026 recorded SD 2026/2027 Semester 1 active and Semester 2 inactive.
- Node backend tests cover Admin, Guru, expired/revoked sessions, inactive accounts, error cases, fixed mock and provider-call prevention. They use fixtures (including simulated provider responses). Run: node --test tests/rpm-ai-lab.test.mjs tests/rpm-ai-lab-endpoint.test.mjs.
- GitHub Actions "RPM AI Lab Beta checks" runs syntax, backend and Chromium browser checks using only simulated data. Browser checks cover the actual Admin sidebar and Lab scripts with a mock CQlass/API fixture, read-only TP selection, result/game/downloads, denied session, Guru Mapel and live lock. The full logged-in production browser is not a fixture. Release Beta only after CI passes.
- Before live activation: test an actual non-Admin CQlass session and verify denied access; check production Admin UI and review output. Implement quota/budget control before broader availability. Then explicitly approve live testing with fictitious inputs only, on the fixed provider endpoint. Do not grant Guru Mapel access or change semester configuration.

Rollback: keep RPM_AI_LAB_LIVE_ENABLED=false, revert the Beta frontend commit if needed, and disable only this new function if necessary. No semester changes.
