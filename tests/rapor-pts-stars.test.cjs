// Rapor PTS: Achievement Stars wajib tampil (dari report.achievement_stars server report-preview-v2).
const fs=require('node:fs'),assert=require('node:assert/strict'),{JSDOM}=require('jsdom');
const src=fs.readFileSync('app-core.js','utf8');
const grab=name=>{const m=src.match(new RegExp('function '+name+'\\([^\\n]*'));assert(m,name+' ada di app-core.js');return m[0]};
const dom=new JSDOM('<!doctype html><head></head><body></body>',{runScripts:'outside-only'}),w=dom.window;
w.eval('function escapeHtml(v){return String(v??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;"}[c]))}\n'+['rpEnsureStarsCss','rpAchievementStarList','rpAchievementStarsHtml'].map(grab).join('\n')+'\nwindow.T={rpEnsureStarsCss,rpAchievementStarsHtml};');
assert.equal(w.T.rpAchievementStarsHtml({}),'','tanpa bintang: tidak ada kotak');
assert.equal(w.T.rpAchievementStarsHtml({achievement_stars:{tahfizh:false}}),'');
const html=w.T.rpAchievementStarsHtml({achievement_stars:{tahfizh:true,academic:false,attendance:true,activity:true,character:true}});
w.document.body.innerHTML=html;
assert.deepEqual([...w.document.querySelectorAll('.rpv-star-row')].map(x=>x.dataset.star),['tahfizh','attendance','activity','character']);
assert(w.document.querySelector('.rpv-achievement-list.count-4'));
w.T.rpEnsureStarsCss();w.T.rpEnsureStarsCss();
assert.equal(w.document.querySelectorAll('#cq-rapor-stars-style').length,1,'CSS sekali saja');
// renderRaporPreview PTS memasang kotak bintang di halaman 1.
const body=src.slice(src.indexOf('function renderRaporPreview(){'));
assert(/rpEnsureStarsCss\(\);const starsHtml=rpAchievementStarsHtml\(r\)/.test(body),'renderRaporPreview menghitung bintang');
assert(/<section class="rpv-paper\$\{starsHtml\?' cq-has-achievement-stars':''\}"[^>]*>\$\{starsHtml\}/.test(body),'kotak bintang ada di halaman 1');
console.log('PASS rapor PTS achievement stars.');
