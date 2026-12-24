(function(){
'use strict';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg=(d,s=26)=>'<svg width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
// Ikon bot: buku terbuka dan kilau, tanpa wajah.
const BOT='M12 8c-2-1.500-5-2-9-1.500v12c4-.5 7 0 9 1.500 2-1.500 5-2 9-1.500v-12c-4-.5-7 0-9 1.500zM12 8v12M18 1v4M16 3h4';
const CARDS=[['rpm','RPM','Rencana pembelajaran','M6 3h12v18H6zM9 8h6M9 12h6M9 16h4'],['assessment','Asesmen','Kisi-kisi dan soal','M4 6l2 2 3-3M12 6h8M4 13l2 2 3-3M12 13h8M12 19h8'],['proposal','Proposal','Proposal kegiatan','M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6'],['slides','Media pembelajaran','Slide, game, LKPD','M3 4h18v12H3zM12 16v4M8 20h8']];
const lab=window.renderAdminRpmAiLab;
window.renderAdminRpmAiLab=function(root){
 if(!root||typeof currentUser==='undefined'||String(currentUser?.role).toLowerCase()!=='admin')return;
 const u=typeof currentUser!=='undefined'&&currentUser||{};
 const name=u.nama_lengkap||u.full_name||u.nama||u.name||'Ustadz/Ustadzah';
 root.innerHTML='<style>.cqh{max-width:640px;margin:auto;padding:24px 16px;text-align:center}.cqh .bot{width:64px;height:64px;margin:0 auto 12px;border-radius:18px;background:#e3f1ea;color:#1e7a55;display:flex;align-items:center;justify-content:center}.cqh .grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:18px 0}.cqh .card{text-align:left;padding:14px;border:1px solid #cbd8d0;border-radius:14px;background:#fff;color:#173a2b;cursor:pointer;font:inherit}.cqh .card b,.cqh .card span{display:block}.cqh .card span{font-size:13px;opacity:.75}.cqh form{display:flex;gap:8px}.cqh input{flex:1;min-width:0;padding:12px;border-radius:12px;border:1px solid #cbd8d0;font:inherit}.cqh form button{padding:0 16px;border-radius:12px;cursor:pointer}</style><div class="cqh"><div class="bot">'+svg(BOT,34)+'</div><h2>Assalamu’alaikum, '+esc(name)+'</h2><p>Mau CQ AI bantu apa hari ini?</p><div class="grid">'+CARDS.map(c=>'<button type="button" class="card" data-go="'+c[0]+'">'+svg(c[3])+'<b>'+c[1]+'</b><span>'+c[2]+'</span></button>').join('')+'</div><form><input aria-label="Pesan untuk CQ AI" maxlength="3000" placeholder="Atau ketik di sini…"><button>Kirim</button></form></div>';
 const open=(view,text)=>{

  if(view==='assessment'&&window.renderCqBankSoal)return window.renderCqBankSoal(root);
  lab(root);
  const home=document.createElement('button');home.type='button';home.textContent='Beranda CQ AI';home.onclick=()=>window.renderAdminRpmAiLab(root);root.prepend(home);
  root.querySelector('[data-view="'+view+'"]')?.click();
  const input=root.querySelector('#rl-chat-input');
  if(text&&input){input.value=text;root.querySelector('#rl-chat-send').click();input.scrollIntoView({block:'center'})}
 };
 root.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>b.dataset.go==='rpm'&&window.renderCqRpm?window.renderCqRpm(root):open(b.dataset.go));
 root.querySelector('form').onsubmit=e=>{e.preventDefault();const t=e.target.querySelector('input').value.trim();if(t)open('rpm',t)};
};
})();
