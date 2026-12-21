const {test}=require("node:test");
const assert=require("node:assert/strict");
const {readFileSync}=require("node:fs");
const archive=require("../supabase/functions/admin-academic-period/archive-data.ts");
const admin={roles:["admin"]};
const principal={roles:["pimpinan"]};
function mock(){
 const data={
  school_units:[{id:"sd",code:"SD"},{id:"other",code:"SMP"}],
  academic_years:[{id:"y",name:"2026/2027",school_unit_id:"sd",is_active:true},{id:"future",name:"2027/2028",school_unit_id:"sd",is_active:false},{id:"other-y",name:"2026/2027",school_unit_id:"other",is_active:true}],
  semesters:[{academic_year_id:"y",semester_no:1,is_active:false,start_date:"2026-07-01",end_date:"2026-12-31"},{academic_year_id:"y",semester_no:2,is_active:true,start_date:"2027-01-01",end_date:"2027-06-30"},{academic_year_id:"future",semester_no:1,start_date:"2027-07-01",end_date:"2027-12-31"}],
  student_enrollments:[{student_id:"s",class_id:"c",is_active:false,academic_year_id:"y",semester_no:1},{student_id:"s2",class_id:"c",is_active:true,academic_year_id:"y",semester_no:2}],
  students:[{id:"s",full_name:"Student One"},{id:"s2",full_name:"Student Two"}],
  classes:[{id:"c",name:"1A",academic_year_id:"y",school_unit_id:"sd"},{id:"other-c",name:"Other School",academic_year_id:"other-y",school_unit_id:"other"}],
  discipline_incidents:[{id:1,student_id:"s",class_id:"c",incident_date:"2026-10-01",category:"Keterlambatan"},{id:2,student_id:"s2",class_id:"c",incident_date:"2027-01-01"},{id:3,student_id:"s",class_id:"other-c",incident_date:"2026-10-01"}],
  academic_scores:Array.from({length:251},(_,i)=>({id:i+1,student_id:"s",class_id:"c",academic_year_id:"y",semester_no:1,score:i%100})).concat([{id:252,student_id:"s2",class_id:"c",academic_year_id:"y",semester_no:2,score:99}])
 };
 const calls=[];
 return {calls,from(table){calls.push(table);let arr=[...(data[table]||[])];const q={
 select(){return q},eq(k,v){arr=arr.filter(x=>x[k]===v);return q},in(k,v){arr=arr.filter(x=>v.includes(x[k]));return q},gte(k,v){arr=arr.filter(x=>x[k]>=v);return q},lte(k,v){arr=arr.filter(x=>x[k]<=v);return q},lt(k,v){arr=arr.filter(x=>x[k]<v);return q},order(k){arr.sort((a,b)=>a[k]<b[k]?-1:a[k]>b[k]?1:0);return q},limit(n){arr=arr.slice(0,n);return q},range(a,b){arr=arr.slice(a,b+1);return q},then(resolve){resolve({data:arr,error:null})}
 };return q}}
}
const request=(category,dataset,page=0)=>({academic_year_id:"y",semester_no:1,category,dataset,page});
test("archive list excludes future and other school, keeps inactive semester 1",async()=>{const x=await archive.archivePeriods(mock());assert.deepEqual(x.map(p=>[p.semester_no,p.archived,p.active]),[[1,true,false],[2,false,true]])});
test("unauthorized role cannot query data; unknown table not selectable",async()=>{const db=mock();assert.equal((await archive.archivePage(db,request("akademik",0),{roles:["walas"]})).status,403);assert.equal(db.calls.length,0);assert.equal((await archive.archivePage(db,request("user_accounts",0),admin)).status,400);assert.equal(db.calls.length,0)});
test("historical roster includes students who are no longer active; never picks S2 roster",async()=>{const x=await archive.archivePage(mock(),request("akademik",0),principal);assert.equal(x.success,true);assert.equal(x.rows.length,1);assert.equal(x.rows[0][0],"s");assert.ok(x.rows[0].includes("Student One"));assert.equal(x.period.archived,true)});
test("paginated grades include all archive records only",async()=>{const db=mock(),a=await archive.archivePage(db,request("akademik",2,0),admin),b=await archive.archivePage(db,request("akademik",2,1),admin);assert.equal(a.rows.length,250);assert.equal(a.has_more,true);assert.equal(b.rows.length,1);assert.equal(b.has_more,false);assert.equal(b.rows[0][0],251)});
test("date-based incidents are limited to the chosen semester AND school classes",async()=>{const catalog=archive.CATALOG.kesiswaan;const i=catalog.findIndex(x=>x.table==="discipline_incidents");const x=await archive.archivePage(mock(),request("kesiswaan",i),admin);assert.equal(x.rows.length,1);assert.equal(x.rows[0][0],1)});
test("archive source only performs reads and DB guard checks both row versions",()=>{const source=readFileSync("supabase/functions/admin-academic-period/archive-data.ts","utf8"),sql=readFileSync("supabase/migrations/20261221160000_archive_read_only.sql","utf8");assert.doesNotMatch(source,/\.(insert|upsert|update|delete|rpc)\(/);assert.match(sql,/to_jsonb\(old\)/);assert.match(sql,/to_jsonb\(new\)/);assert.match(sql,/before insert or update or delete/);assert.match(sql,/p_sem<asem.semester_no/);});

test("every newly audited operational module has a period guard and an export dataset",()=>{const sql=readFileSync("supabase/migrations/20261221160000_archive_read_only.sql","utf8");const tables=Object.values(archive.CATALOG).flat().map(x=>x.table);for(const table of ["attendance_report_finalization","attendance_report_source_selection","market_day_reports","pjbl_timeline","pramuka_assessments","tahfizh_monthly_progress","tahfizh_pts_reports","tahfizh_student_followups","tahfizh_student_progress","tahfizh_ukj_requests","extracurricular_invoices","extracurricular_nonparticipants","extracurricular_raw_entries","extracurricular_status_overrides","school_activity_sessions","school_lp_targets","school_calendar_events"]){assert.ok(tables.includes(table),table+" missing export");assert.ok(sql.includes("'"+table+"'"),table+" missing guard")}});
