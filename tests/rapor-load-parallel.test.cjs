// Rapor: data rapor, tanda tangan, dan data Rapor Akhir Semester diambil bersamaan (bukan berurutan),
// dan server menyimpan peringkat akademik sementara. Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');

// 1) semester-report-print.js: attach() memakai data yang sudah diambil lebih dulu, tanpa fetch kedua.
{
 const dom=new JSDOM('<div></div>',{runScripts:'outside-only',url:'https://x.invalid/'}),w=dom.window;
 w.eval(fs.readFileSync('semester-report-print.js','utf8'));
 let fetches=0;w.fetch=async()=>{fetches++;return{ok:true,json:async()=>({success:true,academic_year:'2026/2027',semester_no:1,class:{id:'c1'},subjects:[],students:[{id:'st1',tahfizh_month:{top10:true}}]})}};
 w.eval("getAuthToken=()=>'t';SUPABASE_URL='https://x.invalid';SUPABASE_PUBLISHABLE_KEY='k'");
 (async()=>{
  const pre=w.cqSemesterFetch({academicYear:'2026/2027',semester:1,classId:'c1'});assert.equal(fetches,1);
  const reps=[{student:{id:'st1'}}];await w.cqSemesterAttach(reps,{academicYear:'2026/2027',semester:1,classId:'c1'},pre);
  assert.equal(fetches,1,'no second request');assert.equal(reps[0].semester_print.student.tahfizh_month.top10,true);
  const reps2=[{student:{id:'st1'}}];await w.cqSemesterAttach(reps2,{academicYear:'2026/2027',semester:1,classId:'c1'});assert.equal(fetches,2,'still works without prefetch');
  dom.window.close();
 })().catch(e=>{console.error(e);process.exit(1)});
}

// 2) app-core.js: tanda tangan dan data semester dimulai sebelum menunggu data rapor.
const core=fs.readFileSync('app-core.js','utf8');
for(const a of ["const semP=rpPrefetchSemester(classId),sigP=rpFetchReportSignatures(classId);\n    const d=await reportPreviewRequest('preview',",
 "try{const semP=rpPrefetchSemester(classId),sigP=rpFetchReportSignatures(classId);const d=await reportPreviewRequest('class_reports',",
 "const sig=await sigP;if(!current())return false;await rpAttachSemester([d.report],classId,semP);",
 "const sig=await sigP;if(!current())return;reports.forEach(x=>rpApplySignatureBundle(x,sig));await rpAttachSemester(reports,classId,semP);"])
 assert(core.replace(/\r\n/g,'\n').includes(a),a.slice(0,60));
assert.equal((core.match(/await rpFetchReportSignatures\(/g)||[]).length,0,'signatures never awaited serially');

// 3) report-preview-v2: peringkat dimulai bersamaan dengan report-preview dan disimpan 5 menit.
const v2=fs.readFileSync('supabase/functions/report-preview-v2/index.ts','utf8');
assert(v2.includes('const RANK_TTL=5*60*1000;'));
assert(v2.indexOf('rankingData(s):null')<v2.indexOf('const upstream=await fetch('),'ranking starts before upstream call');
assert(v2.includes('from("report_ranking_cache")')&&fs.existsSync('supabase/migrations/20261215090000_report_ranking_cache.sql'));
console.log('PASS rapor load parallel: signatures + semester data fetched alongside the rapor, ranking cached and started early.');
