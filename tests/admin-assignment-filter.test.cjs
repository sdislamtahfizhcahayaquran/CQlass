// Penugasan Guru (mode Per Guru): filter Kelompok (Umum / Diniyyah / Tahfizh) dan Kelas.
// Sejak 2026-12-01 mapel tampil per nama (satu "Matematika" untuk semua jenjang) dan dipasangkan ke baris mapel
// yang jenjangnya sama dengan kelas. Pilihan yang disaring hanya disembunyikan; centang lama tetap tersimpan. Tanpa request ke produksi.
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
 const namesShown=()=>vis('#p-mapel label[data-mname]').map(x=>x.dataset.mname);
 const listText=()=>d.getElementById('cqaa2-list').textContent;
 const tick=(sel,on=true)=>{const i=d.querySelector(sel);i.checked=on;i.dispatchEvent(new w.Event('change',{bubbles:true}))};
 // Mapel tampil per nama: Matematika sekali walau ada di jenjang 4 dan 5. Awal: kelompok Umum.
 assert.deepEqual([...d.querySelectorAll('#p-mapel label[data-mname]')].map(x=>x.dataset.mname).sort(),['Fikih','Matematika','Tajwid']);
 assert.deepEqual(namesShown(),['Matematika'],'default group Umum');
 assert.equal(d.querySelectorAll('[data-fgroup]').length,4);
 // Diniyyah.
 w.adminAssignmentFilterV2('diniyyah',null);assert.deepEqual(namesShown().sort(),['Fikih','Tajwid']);
 assert(listText().includes('Guru Diniyyah')&&!listText().includes('Guru Umum')&&!listText().includes('Guru Tahfizh'),'list shows only Diniyyah mapel assignments');
 // Mapel mengikuti jenjang kelas yang dicentang: kelas 5 -> Tajwid saja (Fikih hanya kelas 4).
 tick('[data-mapelc-class][value="c5a"]');assert.deepEqual(namesShown(),['Tajwid'],'subjects follow the grade of the ticked class');tick('[data-mapelc-class][value="c5a"]',false);
 // Umum + kelas 4A: kelas lain tersembunyi di semua panel, daftar ikut tersaring.
 w.adminAssignmentFilterV2('umum','c4a');assert.deepEqual(namesShown(),['Matematika']);
 assert.deepEqual(vis('#p-mapel label[data-cid]').map(x=>x.dataset.cid),['c4a'],'only the chosen class');
 assert.deepEqual(vis('#p-wali label[data-cid]').map(x=>x.dataset.cid),['c4a'],'other panels follow the class filter');
 assert(listText().includes('Matematika')&&!listText().includes('5A Banin'));
 // Tahfizh: bukan mapel -> petunjuk, daftar hanya Guru Tahfizh.
 w.adminAssignmentFilterV2('tahfizh','');assert.equal(d.getElementById('cqaa2-tahfizh-hint').hidden,false);
 assert(listText().includes('Guru Tahfizh')&&!listText().includes('Guru Umum'));
 // Pilih guru: mapel yang sudah diampu ditampilkan.
 w.adminAssignmentFilterV2('','');const ts=d.getElementById('cqaa2-teacher');ts.value='t1';ts.dispatchEvent(new w.Event('change'));
 assert(d.getElementById('cqaa2-mapel-existing').textContent.includes('Matematika (4A Banin)'));
 // Centang Matematika untuk 4A dan 5A, lalu filter Diniyyah menyembunyikannya: tetap tercentang dan tetap tersimpan,
 // dipasangkan ke baris mapel jenjang masing-masing (mtk4 untuk 4A, mtk5 untuk 5A).
 tick('[data-mapelc-class][value="c4a"]');tick('[data-mapelc-class][value="c5a"]');tick('[data-mapel-subject][value="Matematika"]');
 w.adminAssignmentFilterV2('diniyyah',null);
 assert.equal(d.querySelector('label[data-mname="Matematika"]').hidden,true);assert.equal(d.querySelector('[data-mapel-subject][value="Matematika"]').checked,true,'hidden checkbox keeps its state');
 await w.adminAssignmentSaveV2();
 const pairs=saved.items.filter(x=>x.assignment_type==='guru_mapel').map(x=>x.subject_id+'@'+x.class_id).sort();assert.deepEqual(pairs,['mtk4@c4a','mtk5@c5a'],'save includes hidden checked mapel, paired by grade');
 dom.window.close();
 console.log('PASS Penugasan Guru filter: Umum/Diniyyah/Tahfizh + Kelas for mapel choices and list; subjects per name follow class grade; hidden choices keep their state and save per grade.');
})().catch(e=>{console.error(e);process.exit(1)});
