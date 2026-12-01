/* CQlass — Academic menu projection.
   One ordered view for the active Academic role; never mutate the shared registry.
   app-core owns sidebar rendering, lookup and navigation. */
(function(){
  'use strict';
  if(window.__CQ_ACADEMIC_SIDEBAR_CLEAN_V1__)return;
  const roles=['akademik','kabid_akademik','academic'];
  function isAcademic(){
    const u=typeof currentUser!=='undefined'?currentUser:null;
    const role=String(u?.role||u?.role_code||u?.primary_role||'').trim().toLowerCase().replace(/[\s-]+/g,'_');
    return roles.includes(role);
  }
  function groups(){
    if(!isAcademic()||typeof MODULE_GROUPS==='undefined'||!Array.isArray(MODULE_GROUPS))return null;
    const registry=new Map();
    for(const group of MODULE_GROUPS)for(const item of group.items||[]){
      if(!item?.id)continue;
      const prior=registry.get(item.id);
      if(!prior||(!prior.render&&typeof item.render==='function'))registry.set(item.id,item);
    }
    function item(id,label,renderer){
      const source=registry.get(id);
      const render=renderer||source?.render;
      if(typeof render!=='function'||source?.built===false)return null;
      return {...source,id,label:label||source?.label||id,roles:roles.slice(),built:true,render};
    }
    const rpp=registry.has('rpp-lp-akademik')?'rpp-lp-akademik':'rpp-lp';
    // Disederhanakan per alur kerja: Rapor (pantau → cetak), Pembelajaran, Guru, Laporan.
    const progress=c=>typeof window.renderAcademicRaporProgress==='function'?window.renderAcademicRaporProgress(c):(c.innerHTML='<div class="card">Progres Rapor sedang dimuat. Silakan buka kembali menu ini.</div>');
    return [
      {id:'academic-rapor',label:'Rapor',roles:roles.slice(),items:[
        item('rapor-progress','Progres Rapor (Live)',progress),
        item('legger-live','Monitoring Nilai'),
        item('academic-ranking-report','Ranking',window.renderAcademicRankingReport),
        item('rapor','Cetak Rapor')
      ].filter(Boolean)},
      {id:'akademik',label:'Pembelajaran',roles:roles.slice(),items:[
        item('leger','Nilai'),item('master-tp-akademik','Master TP'),item(rpp,'RPP & LP'),
        item('pjbl'),item('bilingual'),item('jadwal-mengajar')
      ].filter(Boolean)},
      {id:'academic-teachers',label:'Guru',roles:roles.slice(),items:[
        item('laporan-akademik-guru','Progres Guru'),item('akd-badal','Badal Guru Mapel'),item('akd-badal-recap','Rekapan Badal')
      ].filter(Boolean)},
      {id:'laporan',label:'Laporan',roles:roles.slice(),items:[
        item('academic-pjbl-report','Laporan PjBL'),
        item('laporan-promosi','Promo Socmed',window.renderPromotionReport),
        item('academic-download-data','Download Data',window.renderAcademicDownloadData)
      ].filter(Boolean)}
    ];
  }
  window.cqAcademicMenuGroups=groups;
  window.__CQ_ACADEMIC_SIDEBAR_CLEAN_V1__=true;
  if(isAcademic()&&typeof renderSidebar==='function')renderSidebar();
})();
