# Release gate: Semester 1 TA 2026/2027 (SD)
Audit 21 December 2026, WIB. **Do not activate Semester 2 or deploy this draft until all gates pass.**
No production data was changed during this audit. Supabase SQL checks were SELECT-only.
 
## Observations
- Semester 1 is active (13 July–26 December 2026); Semester 2 is inactive (4 January–19 June 2027).
- Supabase daily physical database backup is listed at 20 December 2026 22:58:46 UTC. Restore has not been tested. Storage object contents are not included in this database backup.
- Storage inventory: 11 private buckets, 2,275 objects, 588,672,828 reported bytes. This is an inventory, **not** proof of backup.
- No `cq_archive_read_only` trigger was installed in production as of this audit.
- 59 relations (tables/views) expose both academic_year_id and semester_no. The draft covers operational datasets, not every configuration, lookup, or view. Reconcile the remaining relations and unscoped tables before release.
 
## Required backup and validation (private, outside GitHub)
1. Obtain an authorized, encrypted school-controlled backup destination, separate from production. Do not put student/teacher files, DB dump, credentials, or manifest object names in Git, Actions artifacts, public buckets, or chat.
2. Capture a fresh verified database backup immediately before installation. Restore to an isolated test instance with no production writes; verify schema, row counts and referential integrity. Keep the original backup immutable.
3. Copy all 11 private Storage buckets, including all pages of nested objects; do not delete originals or use sync --delete. Record object key, size and SHA-256 in a private manifest, verify copied object count and total bytes against a fresh inventory, then restore/read sample files in an isolated bucket. Record timestamp and verify again if uploads occur after capture. Inventory query:
```sql
select b.id, b.public, count(o.id) as objects,
 coalesce(sum(case when (o.metadata->>'size') ~ '^[0-9]+$'
   then (o.metadata->>'size')::bigint else 0 end),0) as bytes
from storage.buckets b left join storage.objects o on o.bucket_id=b.id
group by b.id,b.public order by b.id;
```
4. Keep data and attachments as separate backups; private access limited to authorized school admins. Verify restores, not just existence. 
   
## Isolated regression before merge/deployment
- Run GitHub Actions regression; no production credentials.
- Apply migrations on isolated PostgreSQL/Supabase with synthetic or authorized restored data, never activate production S2. Test INSERT, UPDATE, DELETE, relabel to another semester, service-role writes, cascades, concurrent period change; verify active semester operations and preparation for S2 continue functioning.
- The draft guard determines historical periods relative to the active period. Before release, verify immutability even on semester reactivation/calendar edits and when the active period is missing; assess permanent closure marker. Reconcile Storage object mutation paths and late RPP uploads linked to a historical LP target; downloads must include actual authorized file contents, not only paths.
- Test every dataset export as Admin/Pimpinan, unauthorized roles denied, only selected semester/school, empty results and pagination, attachment access and failures; verify counts against source dataset. Verify no mutation even via direct API.
- Confirm each operational table in schema has correct scope, including attachments, parent-child relations, date-only imports, and all modules not yet catalogued.
- Only after backups and staging evidence pass, deploy backend migration/functions and frontend in a coordinated release. Confirm production S1 remains active and S2 inactive. After deployment run only read-only production smoke checks.
 
**Release status: NO GO** — separate Storage backup, restore rehearsal, full backend isolation tests and production rollout are not yet verified. Keep this PR draft.
