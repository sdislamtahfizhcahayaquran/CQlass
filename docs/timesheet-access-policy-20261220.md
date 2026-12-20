# Timesheet access policy — 20 December 2026

- Admin: schedule, calendar and master management. Academic may read teaching schedule / import status, not save or upload. Saturday agenda and master move from HRD to Admin. HRD may read existing reporting periods and Saturday schedules. Report-period writes require Admin.
- Teacher: own manual records, own weekly patterns and training certificate only; cannot update another teacher's records or edit an automatic row using update_activity. HRD/Admin accounts cannot write personal timesheets even if linked to a teacher ID. Both legacy and v2 entry points enforce the boundary.
- HRD: existing monitoring/report routes plus CSV Timesheet export in Monthly Reports. Export includes activity rows, not a new calculation of productivity or attendance. Open old Saturday-management route redirects to monitoring. CSV formula-like values are escaped.
- No data migration, period activation, or changes to existing reports. Existing role grants are not rewritten.
- The work schedule and recurring readers no longer infer reviewer privileges from usernames or partial role names. Recurring updates and deletes are scoped to the active academic year and semester.

## Deployment gate
Do not merge/deploy until authenticated staging checks pass: Admin creates schedule/master and reads back; HRD bootstrap/read/download succeeds and direct save/delete/upload calls fail (including legacy endpoints); teachers save/update/delete only their own manual records, mixed Mapel/Tahfizh, Friday/Saturday and recurring pattern still work. Verify report count/hash and active period before and after. Run full npm test with dependencies installed.

Repo has no source for deployed admin-special-activity, teacher-timesheet-special-overlay, hrd-administration and other external handlers; audit their deployed code, grants and RLS before production. The current work-schedule template table is service-role-only in its committed migration; there is no general jam-kerja template editor in this change. The existing master and calendar UI remain Admin-only. Do not assume the code in GitHub matches the live Supabase deployment.

Local mock tests: timesheet-access-policy (6), role-boundaries, tahfizh-timesheet, tahfizh-hrd-timesheet, hrd-fetch-route; syntax checks for modified frontend JS. Full suite requires jsdom, exceljs and xlsx; staging is not available in this checkout.
