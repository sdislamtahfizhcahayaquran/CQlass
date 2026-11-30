// Penugasan Guru: filter Kelompok (Umum / Diniyyah / Tahfizh) dan Kelas. Pilihan yang disaring hanya disembunyikan,
// centang lama tetap tersimpan. Tanpa request ke produksi.
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const dom=new JSDOM('<div id="content"></div>',{runScripts:'outside-only'}),w=dom.window,d=w.document;w.CSS={escape:x=>x};w.showToast=()=>{};w.confirm=()=>true;w.SUPABASE_PUBLISHABLE_KEY='key';
const classes=[{id:'c4a',name:'4A Banin',grade_level:4},{id:'c4b',name:'4B Banat',grade_level:4},{id:'c5a',name:'5A Banin',grade_level:5}];
const subjects=[{id:'mtk4',name:'Matematika',grade_level:4},{id:'fik4',name:'Fikih',grade_level:4},{id:'taj5',name:'Tajwid',grade_level:5},{id:'mtk5',name:'Matematika',grade_level:5}];
const assignments=[{id:'a1',teacher_id:'t1',assignment_type:'guru_mapel',class_id:'c4a',subject_id:'mtk4',is_active:true},{id:'a2',teacher_id:'t2',assignment_type:'guru_mapel',class_id:'c4a',subject_id:'fik4',is_active:true},
 {id:'a3',teacher_id:'t3',assignment_type:'guru_tahfizh',class_id:'c5a',is_active:true},{id:'a4',teacher_id:'t1',assignment_type:'guru_mapel',class_id:'c5a',subject_id:'mtk5',is_active:true}];
const boot={success:true,academic_year_id:'y',academic_year:'2026/2027',semester_no:1,teachers:[{id:'t1',full_name:'Guru Umum'},{id:'t2',full_name:'Guru Diniyyah'},{id:'t3',full_name:'Guru Tahfizh'}],classes,subjects,assignments,operational:{mapel:[{teacher_id:'t1',class_id:'c4a',subject_id:'mtk4'}]}};
let saved;w.fetch=async(url,o)=>{const b=JSON.parse(o.body);if(b.action==='assignment_save_many')saved=b;return{ok:true,json:async()=>boot}};
w.eval(fs.readFileSync('admin-assignments.js','utf8'));
(async()=>{
 await w.renderAdminAssignments();
 const vis=sel=>[...d.querySelectorAll(sel)].filter(x=>!x.hidden);
 const subjectsShown=()=>vis('#p-mapel details[data-sid]').map(x=>x.dataset.sid);
 const listText=()=>d.getElementById('cqaa2-list').textContent;
 // Tanpa filter: semua mapel; kelas di tiap mapel hanya kelas jenjang yang sama.
 assert.deepEqual(subjectsShown(),['mtk4','fik4','taj5','mtk5']);
 assert.deepEqual(vis('#p-mapel details[data-sid="mtk4"] label[data-cid]').map(x=>x.dataset.cid),['c4a','c4b'],'grade-4 subject shows only grade-4 classes');
 assert.equal(d.querySelectorAll('[data-fgroup]').length,4);
 // Diniyyah.
 w.adminAssignmentFilterV2('diniyyah',null);assert.deepEqual(subjectsShown(),['fik4','taj5']);
 assert(listText().includes('Guru Diniyyah')&&!listText().includes('Guru Umum')&&!listText().includes('Guru Tahfizh'),'list shows only Diniyyah mapel assignments');
 // Umum + kelas 4A.
 w.adminAssignmentFilterV2('umum','c4a');assert.deepEqual(subjectsShown(),['mtk4']);
 assert.deepEqual(vis('#p-mapel details[data-sid="mtk4"] label[data-cid]').map(x=>x.dataset.cid),['c4a'],'only the chosen class');
 assert(d.querySelector('#p-mapel details[data-sid="mtk4"]').open,'subject opened when a class is chosen');
 assert.deepEqual(vis('#p-wali label[data-cid]').map(x=>x.dataset.cid),['c4a'],'other panels follow the class filter');
 assert(listText().includes('Matematika')&&!listText().includes('5A Banin'));
 // Tahfizh: bukan mapel -> petunjuk, daftar hanya Guru Tahfizh.
 w.adminAssignmentFilterV2('tahfizh','');assert.deepEqual(subjectsShown(),[]);assert.equal(d.getElementById('cqaa2-tahfizh-hint').hidden,false);
 assert(listText().includes('Guru Tahfizh')&&!listText().includes('Guru Umum'));
 // Centang lama tetap tersimpan walau tersembunyi oleh filter.
 w.adminAssignmentFilterV2('','');const ts=d.getElementById('cqaa2-teacher');ts.value='t1';ts.dispatchEvent(new w.Event('change'));
 assert.equal(d.querySelector('[data-mapel-class][data-subject="mtk4"][value="c4a"]').checked,true);
 w.adminAssignmentFilterV2('diniyyah',null);assert.equal(d.querySelector('[data-mapel-class][data-subject="mtk4"][value="c4a"]').checked,true,'hidden checkbox keeps its state');
 d.querySelector('[data-mapel-class][data-subject="fik4"][value="c4b"]').checked=true;await w.adminAssignmentSaveV2();
 const pairs=saved.items.filter(x=>x.assignment_type==='guru_mapel').map(x=>x.subject_id+'@'+x.class_id).sort();assert.deepEqual(pairs,['fik4@c4b','mtk4@c4a'],'save includes hidden checked mapel');
 dom.window.close();
 console.log('PASS Penugasan Guru filter: Umum/Diniyyah/Tahfizh + Kelas for mapel choices and list; same-grade classes per subject; hidden choices keep their state.');
})().catch(e=>{console.error(e);process.exit(1)});
