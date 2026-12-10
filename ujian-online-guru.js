/* CQlass — Ujian Online untuk Guru Mapel & Walas.
   Bank soal (PG, Benar-Salah, Isian, Uraian), jadwal & token, pantau peserta langsung,
   buka kunci / tambah waktu, koreksi uraian, rekap nilai + unduh Excel.
   Server (admin-academic-period/online-exam) memeriksa sesi, penugasan mapel, dan kepemilikan ujian. */
(function(){
'use strict';
if(window.renderOnlineExamGuru)return;
const ROLES=['guru','walas'];
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const KIND={pg:'Pilihan Ganda',bs:'Benar / Salah',isian:'Isian Singkat',uraian:'Uraian'};
const LETTER='ABCDEF';
const LEVELS=['C1','C2','C3','C4','C5','C6'];
const LEVEL_NAME={C1:'Mengingat',C2:'Memahami',C3:'Menerapkan',C4:'Menganalisis',C5:'Mengevaluasi',C6:'Mencipta'};
const isHots=l=>['C4','C5','C6'].includes(l);
// Notasi soal: [3/4] pecahan bertumpuk, 2[1/3] campuran, 5^2 / x^(n+1) pangkat, H_2O / x_(n) indeks bawah, √(…) akar.
function fmtMath(raw){let s=esc(raw);
 s=s.replace(/√\(([^()]{1,60})\)/g,'<span class="m-sqrt">√<span>$1</span></span>');
 s=s.replace(/\[([^\[\]\/]{1,40})\/([^\[\]\/]{1,40})\]/g,'<span class="m-frac"><span>$1</span><span>$2</span></span>');
 s=s.replace(/\^\(([^()]{1,30})\)/g,'<sup>$1</sup>').replace(/\^(-?[0-9]+)/g,'<sup>$1</sup>');
 s=s.replace(/_\(([^()]{1,30})\)/g,'<sub>$1</sub>').replace(/_([0-9]+)/g,'<sub>$1</sub>');
 return s}
const hasMath=v=>/\[[^\]]*\/[^\]]*\]|\^|_\(|_[0-9]|√\(/.test(String(v||''));
const SYMBOLS=[['frac','Pecahan','[□/□]'],['mixed','Pecahan campuran','1[□/□]'],['pow','Pangkat','x²'],['sub','Indeks bawah','x₂'],['sqrt','Akar','√'],['×','Kali'],['÷','Bagi'],['±','Plus minus'],['≤','Kurang dari sama dengan'],['≥','Lebih dari sama dengan'],['≠','Tidak sama dengan'],['≈','Kira-kira'],['π','Pi'],['°','Derajat'],['∠','Sudut'],['→','Panah'],['…','Titik-titik']];
const P={
 plus:'<path d="M12 5v14M5 12h14"/>',edit:'<path d="m4 20 4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z"/><path d="m14.5 7.5 3 3"/>',
 eye:'<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
 copy:'<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',trash:'<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
 up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',back:'<path d="M15 18 9 12l6-6"/>',lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
 unlock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 send:'<path d="M4 12 20 4l-6 16-3-7-7-1Z"/>',refresh:'<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',stop:'<rect x="6" y="6" width="12" height="12" rx="2"/>',
 file:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/>',download:'<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>',
 upload:'<path d="M12 21V9"/><path d="m7 14 5-5 5 5"/><path d="M5 3h14"/>',list:'<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
 shield:'<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/><path d="m9 12 2 2 4-4"/>',key:'<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M16 7l3 3"/>',
 link:'<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',history:'<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
 star:'<path d="m12 3 2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9L12 3Z"/>',warn:'<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>'
};
const ic=(n,s=18)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]||''}</svg>`;
const toast=(m,e)=>{if(typeof showToast==='function')showToast(m,!!e);else console.log(m)};

async function api(action,payload={}){
 const ctl=new AbortController(),t=setTimeout(()=>ctl.abort(),30000);
 try{const r=await fetch(`${SUPABASE_URL}/functions/v1/admin-academic-period/online-exam`,{method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+SUPABASE_PUBLISHABLE_KEY,'x-session-token':getAuthToken()},body:JSON.stringify({action,...payload}),signal:ctl.signal});
  const j=await r.json().catch(()=>({}));if(!r.ok||!j.success){const e=new Error(j.error||'Gagal memproses permintaan.');e.status=r.status;throw e}return j}
 catch(e){if(e.name==='AbortError')throw new Error('Koneksi lambat. Coba lagi.');throw e}finally{clearTimeout(t)}
}
let xlsxLoad=null;
function loadXlsx(){if(window.XLSX)return Promise.resolve();if(!xlsxLoad)xlsxLoad=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js';s.onload=()=>window.XLSX?ok():no(Error('Pustaka Excel gagal dimuat.'));s.onerror=()=>{xlsxLoad=null;s.remove();no(Error('Pustaka Excel gagal dimuat. Periksa koneksi.'))};document.head.appendChild(s)});return xlsxLoad}

const fmtDate=v=>{if(!v)return'—';const d=new Date(v);return d.toLocaleString('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})};
const toLocalInput=v=>{if(!v)return'';const d=new Date(v),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`};
const fromLocalInput=v=>v?new Date(v).toISOString():null;
const num=v=>{const n=Number(v);return Number.isFinite(n)?n:0};
const fmtScore=v=>v===null||v===undefined?'—':Number(v).toLocaleString('id-ID',{maximumFractionDigits:2});
const studentUrl=()=>new URL('ujian.html',location.href.split('#')[0]).href;

const CSS=`
#cq-ujian{--u-ink:#17363a;--u-teal:#0d7377;--u-teal2:#14a098;--u-soft:#eef8f6;--u-line:#dcebe8;--u-muted:#5e7a7d;--u-red:#c0392b;--u-amber:#b9770e;--u-blue:#2563a8;color:var(--u-ink);max-width:1180px;margin:0 auto}
#cq-ujian *{box-sizing:border-box}
#cq-ujian .u-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:18px}
#cq-ujian h2{margin:0;color:var(--u-teal);font-size:24px}#cq-ujian .u-sub{color:var(--u-muted);font-size:14px;margin-top:4px}
#cq-ujian .u-card{background:#fff;border:1px solid var(--u-line);border-radius:16px;padding:20px;box-shadow:0 4px 18px #163d3910;margin-bottom:16px}
#cq-ujian .u-card h3{margin:0 0 14px;font-size:17px;color:var(--u-ink);display:flex;align-items:center;gap:8px}
#cq-ujian .u-btn{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--u-line);background:#fff;color:var(--u-ink);border-radius:10px;padding:9px 14px;font:inherit;font-size:14px;font-weight:600;cursor:pointer;transition:background .15s,transform .1s,box-shadow .15s;white-space:nowrap}
#cq-ujian .u-btn:hover{background:var(--u-soft)}#cq-ujian .u-btn:active{transform:scale(.97)}#cq-ujian .u-btn:disabled{opacity:.5;cursor:not-allowed}
#cq-ujian .u-btn.pri{background:var(--u-teal);border-color:var(--u-teal);color:#fff}#cq-ujian .u-btn.pri:hover{background:#0a5f62;box-shadow:0 4px 12px #0d737740}
#cq-ujian .u-btn.danger{color:var(--u-red);border-color:#f0c9c4}#cq-ujian .u-btn.danger:hover{background:#fdf0ee}
#cq-ujian .u-btn.sm{padding:6px 10px;font-size:13px;border-radius:8px}#cq-ujian .u-btn.ghost{border-color:transparent;background:transparent}
#cq-ujian .u-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:16px}
#cq-ujian .u-exam{display:flex;flex-direction:column;gap:12px;margin:0}
#cq-ujian .u-exam-top{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
#cq-ujian .u-exam h4{margin:0;font-size:17px;line-height:1.35}
#cq-ujian .u-meta{display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--u-muted);font-size:13px}
#cq-ujian .u-meta span{display:inline-flex;align-items:center;gap:5px}
#cq-ujian .u-badge{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;white-space:nowrap}
#cq-ujian .b-draft{background:#f1f3f4;color:#55666a}#cq-ujian .b-live{background:#dff5ee;color:#08745f}#cq-ujian .b-closed{background:#e8eefb;color:var(--u-blue)}
#cq-ujian .b-lock{background:#fdecea;color:var(--u-red)}#cq-ujian .b-work{background:#fff4dc;color:var(--u-amber)}#cq-ujian .b-none{background:#f1f3f4;color:#6b7c80}#cq-ujian .b-done{background:#dff5ee;color:#08745f}
#cq-ujian .u-token{font-family:ui-monospace,Consolas,monospace;font-weight:800;letter-spacing:.18em;color:var(--u-teal);background:var(--u-soft);padding:3px 10px;border-radius:8px}
#cq-ujian .u-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:auto;padding-top:4px}
#cq-ujian .u-empty{text-align:center;padding:44px 20px;color:var(--u-muted)}#cq-ujian .u-empty svg{color:var(--u-teal2);margin-bottom:8px}
#cq-ujian .u-f{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:700;color:var(--u-muted)}
#cq-ujian input[type=text],#cq-ujian input[type=number],#cq-ujian input[type=url],#cq-ujian input[type=datetime-local],#cq-ujian select,#cq-ujian textarea{font:inherit;font-size:15px;color:var(--u-ink);border:1.5px solid var(--u-line);border-radius:10px;padding:9px 12px;background:#fff;width:100%;transition:border-color .15s,box-shadow .15s}
#cq-ujian input:focus,#cq-ujian select:focus,#cq-ujian textarea:focus{outline:none;border-color:var(--u-teal2);box-shadow:0 0 0 3px #14a09822}
#cq-ujian textarea{min-height:76px;resize:vertical}
#cq-ujian .u-form{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}#cq-ujian .s2{grid-column:span 2}#cq-ujian .s4{grid-column:1/-1}
#cq-ujian .u-chips{display:flex;flex-wrap:wrap;gap:8px}
#cq-ujian .u-chip{display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--u-line);border-radius:999px;padding:7px 14px;cursor:pointer;font-weight:600;font-size:14px;color:var(--u-ink);user-select:none}
#cq-ujian .u-chip input{accent-color:var(--u-teal);margin:0}#cq-ujian .u-chip:has(input:checked){border-color:var(--u-teal);background:var(--u-soft);color:var(--u-teal)}
#cq-ujian .u-switch{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:600;cursor:pointer}#cq-ujian .u-switch input{width:18px;height:18px;accent-color:var(--u-teal)}
#cq-ujian .u-q{border:1.5px solid var(--u-line);border-radius:14px;padding:16px;margin-bottom:12px;background:#fcfefe;position:relative}
#cq-ujian .u-q.err{border-color:#e8a59c;background:#fffafa}
#cq-ujian .u-q-head{display:flex;align-items:center;gap:10px;margin-bottom:12px;flex-wrap:wrap}
#cq-ujian .u-qno{width:32px;height:32px;border-radius:10px;background:var(--u-teal);color:#fff;display:grid;place-items:center;font-weight:800;flex:none}
#cq-ujian .u-q-head select{width:auto;padding:6px 10px;font-size:14px}#cq-ujian .u-q-head .u-pts{width:92px}
#cq-ujian .u-q-tools{margin-left:auto;display:flex;gap:4px}
#cq-ujian .u-opt{display:flex;align-items:center;gap:8px;margin-top:8px}
#cq-ujian .u-opt .u-let{width:34px;height:34px;flex:none;border-radius:50%;border:2px solid var(--u-line);display:grid;place-items:center;font-weight:800;cursor:pointer;color:var(--u-muted);background:#fff;transition:all .15s}
#cq-ujian .u-opt.key .u-let{background:var(--u-teal);border-color:var(--u-teal);color:#fff}
#cq-ujian .u-opt.key input{border-color:var(--u-teal2);background:#f5fcfb}
#cq-ujian .u-hint{font-size:12.5px;color:var(--u-muted);margin-top:6px}
#cq-ujian .u-bs{display:flex;gap:10px;margin-top:8px}
#cq-ujian .u-add{display:flex;flex-wrap:wrap;gap:8px;padding:14px;border:2px dashed var(--u-line);border-radius:14px;justify-content:center;align-items:center}
#cq-ujian .u-bar{position:sticky;bottom:0;z-index:5;background:#ffffffee;backdrop-filter:blur(6px);border:1px solid var(--u-line);border-radius:14px;padding:12px 16px;display:flex;gap:10px;align-items:center;flex-wrap:wrap;box-shadow:0 -4px 20px #163d3914}
#cq-ujian .u-bar .u-sum{margin-right:auto;font-size:14px;color:var(--u-muted)}#cq-ujian .u-bar b{color:var(--u-ink)}
#cq-ujian .u-tabs{display:flex;gap:4px;border-bottom:2px solid var(--u-line);margin-bottom:16px;overflow-x:auto}
#cq-ujian .u-tab{border:0;background:none;font:inherit;font-weight:700;font-size:15px;color:var(--u-muted);padding:10px 16px;cursor:pointer;border-bottom:3px solid transparent;margin-bottom:-2px;display:inline-flex;gap:7px;align-items:center;white-space:nowrap}
#cq-ujian .u-tab.on{color:var(--u-teal);border-bottom-color:var(--u-teal)}
#cq-ujian .u-tokenbox{display:flex;align-items:center;gap:22px;flex-wrap:wrap;background:linear-gradient(135deg,#0d7377,#14a098);color:#fff;border-radius:18px;padding:20px 24px;margin-bottom:16px}
#cq-ujian .u-tokenbox .big{font-family:ui-monospace,Consolas,monospace;font-size:46px;font-weight:800;letter-spacing:.22em;line-height:1}
#cq-ujian .u-tokenbox small{display:block;opacity:.85;font-size:13px;margin-bottom:6px;letter-spacing:.04em}
#cq-ujian .u-tokenbox .u-btn{background:#ffffff1f;border-color:#ffffff55;color:#fff}#cq-ujian .u-tokenbox .u-btn:hover{background:#ffffff33}
#cq-ujian .u-tokenbox .u-link{font-size:14px;word-break:break-all;opacity:.95}
#cq-ujian .u-stats{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-bottom:16px}
#cq-ujian .u-stat{background:#fff;border:1px solid var(--u-line);border-radius:14px;padding:12px 14px}#cq-ujian .u-stat b{display:block;font-size:26px}#cq-ujian .u-stat span{font-size:13px;color:var(--u-muted);font-weight:600}
#cq-ujian .u-tablewrap{overflow-x:auto;border:1px solid var(--u-line);border-radius:14px;background:#fff}
#cq-ujian table.u-t{border-collapse:collapse;width:100%;font-size:14px}
#cq-ujian .u-t th{background:var(--u-soft);text-align:left;padding:10px 12px;font-size:12.5px;text-transform:uppercase;letter-spacing:.03em;color:var(--u-muted);position:sticky;top:0}
#cq-ujian .u-t td{padding:10px 12px;border-top:1px solid #eef3f2;vertical-align:middle}
#cq-ujian .u-t tr.lock td{background:#fff7f6}
#cq-ujian .u-t .u-act{display:flex;gap:4px;flex-wrap:wrap}
#cq-ujian .u-viol{display:inline-flex;align-items:center;gap:4px;font-weight:700}#cq-ujian .u-viol.hot{color:var(--u-red)}
#cq-ujian .u-grade{display:grid;grid-template-columns:270px 1fr;gap:16px;align-items:start}
#cq-ujian .u-plist{max-height:70vh;overflow:auto;padding:6px}
#cq-ujian .u-pitem{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;text-align:left;border:0;background:none;padding:10px 12px;border-radius:10px;font:inherit;font-size:14px;cursor:pointer;color:var(--u-ink)}
#cq-ujian .u-pitem:hover{background:var(--u-soft)}#cq-ujian .u-pitem.on{background:var(--u-teal);color:#fff}#cq-ujian .u-pitem.on .u-badge{background:#ffffff30;color:#fff}
#cq-ujian .u-ans{border:1px solid var(--u-line);border-radius:12px;padding:14px;margin-bottom:10px}
#cq-ujian .u-ans .u-prompt{font-weight:600;white-space:pre-wrap;margin-bottom:8px}
#cq-ujian .u-ans .u-given{background:#f7faf9;border-radius:10px;padding:10px 12px;white-space:pre-wrap;min-height:20px}
#cq-ujian .u-ans .u-key{font-size:13px;color:var(--u-muted);margin-top:8px;white-space:pre-wrap}
#cq-ujian .u-ans .u-row{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:10px;flex-wrap:wrap}
#cq-ujian .ok{color:#08745f;font-weight:700}#cq-ujian .no{color:var(--u-red);font-weight:700}
#cq-ujian .u-scorein{width:90px!important;text-align:center;font-weight:700}
#cq-ujian .u-modal{position:fixed;inset:0;background:#0b2a2d66;display:grid;place-items:center;z-index:9999;padding:16px}
#cq-ujian .u-modal>div{background:#fff;border-radius:18px;max-width:520px;width:100%;padding:22px;max-height:85vh;overflow:auto;box-shadow:0 20px 60px #0004}
#cq-ujian .u-ev{display:flex;gap:10px;padding:8px 0;border-bottom:1px solid #eef3f2;font-size:14px}#cq-ujian .u-ev time{color:var(--u-muted);min-width:70px}
#cq-ujian .u-note{display:flex;gap:10px;background:#fff8e6;border:1px solid #f3dfa8;color:#7a5600;border-radius:12px;padding:12px 14px;font-size:14px;margin-bottom:14px;align-items:flex-start}
#cq-ujian .u-note.info{background:var(--u-soft);border-color:#cde6e1;color:#245458}
#cq-ujian .m-frac,.cqm .m-frac{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;font-size:.92em;line-height:1.15;margin:0 .12em}
#cq-ujian .m-frac>span,.cqm .m-frac>span{padding:0 .22em}#cq-ujian .m-frac>span:first-child,.cqm .m-frac>span:first-child{border-bottom:1.6px solid currentColor}
#cq-ujian .m-sqrt>span{border-top:1.6px solid currentColor;padding:0 .12em;margin-left:1px}
#cq-ujian .u-tools{display:flex;flex-wrap:wrap;gap:4px;margin:0 0 8px;padding:6px;background:#f4faf9;border:1px solid var(--u-line);border-radius:10px}
#cq-ujian .u-tools button{min-width:34px;height:32px;border:1px solid var(--u-line);background:#fff;border-radius:8px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;color:var(--u-ink);padding:0 8px}
#cq-ujian .u-tools button:hover{background:var(--u-soft);border-color:var(--u-teal2)}
#cq-ujian .u-prev{margin-top:10px;border:1px dashed #b9dcd6;background:#fbfefd;border-radius:12px;padding:10px 14px;font-size:16px;line-height:1.7}
#cq-ujian .u-prev small{display:block;font-size:11.5px;color:var(--u-muted);font-weight:700;letter-spacing:.03em;margin-bottom:2px}
#cq-ujian .u-prev .o{display:block}
#cq-ujian .u-lv{display:inline-flex;align-items:center;gap:4px}#cq-ujian .u-lv select{padding:6px 8px!important;font-size:13.5px!important}
#cq-ujian .u-hots{font-size:11.5px;font-weight:800;border-radius:6px;padding:2px 6px}#cq-ujian .u-hots.h{background:#fde9d9;color:#a24b07}#cq-ujian .u-hots.l{background:#e8f1ff;color:#2563a8}
#cq-ujian .u-lvbars{display:grid;gap:8px}#cq-ujian .u-lvrow{display:grid;grid-template-columns:150px 1fr 70px;gap:10px;align-items:center;font-size:14px}
#cq-ujian .u-lvtrack{height:14px;background:#edf3f2;border-radius:7px;overflow:hidden}#cq-ujian .u-lvtrack i{display:block;height:100%;background:var(--u-teal2);border-radius:7px}#cq-ujian .u-lvtrack i.h{background:#e07b24}
#cq-ujian .u-ai textarea[data-paste],#cq-ujian .u-ai textarea[data-ptext]{min-height:180px;font-family:ui-monospace,Consolas,monospace;font-size:13px}#cq-ujian .u-ai textarea[data-a=materi]{min-height:90px}
#cq-ujian .u-lvgrid{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}#cq-ujian .u-lvgrid label{font-size:12px}
@media(max-width:600px){#cq-ujian .u-lvgrid{grid-template-columns:repeat(3,1fr)}#cq-ujian .u-lvrow{grid-template-columns:110px 1fr 56px}}
@media(max-width:820px){#cq-ujian .u-form{grid-template-columns:1fr 1fr}#cq-ujian .s2{grid-column:1/-1}#cq-ujian .u-stats{grid-template-columns:repeat(3,1fr)}#cq-ujian .u-grade{grid-template-columns:1fr}#cq-ujian .u-plist{max-height:none;display:flex;overflow-x:auto}#cq-ujian .u-pitem{white-space:nowrap}#cq-ujian .u-tokenbox .big{font-size:36px}}
@media(max-width:520px){#cq-ujian .u-form{grid-template-columns:1fr}#cq-ujian .u-stats{grid-template-columns:repeat(2,1fr)}#cq-ujian .u-grid{grid-template-columns:1fr}}
`;

function statusBadge(s){return s==='published'?`<span class="u-badge b-live">${ic('send',13)} Dibuka</span>`:s==='closed'?`<span class="u-badge b-closed">${ic('check',13)} Ditutup</span>`:`<span class="u-badge b-draft">${ic('edit',13)} Draf</span>`}
function attemptBadge(a){if(!a)return`<span class="u-badge b-none">Belum mulai</span>`;if(a.status==='locked')return`<span class="u-badge b-lock">${ic('lock',13)} Terkunci</span>`;if(a.status==='in_progress')return`<span class="u-badge b-work">${ic('clock',13)} Mengerjakan</span>`;return`<span class="u-badge b-done">${ic('check',13)} Selesai</span>`}
function blankQuestion(kind){const b={cognitive_level:null,settings:{},image_url:''};return kind==='pg'?{...b,kind,prompt:'',options:['','','',''],answer_key:null,points:1}:kind==='bs'?{...b,kind,prompt:'',answer_key:null,points:1}:kind==='isian'?{...b,kind,prompt:'',answer_key:[],points:1}:{...b,kind,prompt:'',answer_key:'',points:5}}

window.renderOnlineExamGuru=async function(content){
 if(typeof currentUser==='undefined'||!ROLES.includes(currentUser?.role)){content.textContent='Menu Ujian Online khusus guru.';return}
 const mount=String(Date.now())+Math.random();content.dataset.ujianMount=mount;const who=currentUser.username,moduleId=typeof activeModule!=='undefined'?activeModule:'';
 const alive=()=>content.isConnected&&content.dataset.ujianMount===mount&&currentUser?.username===who&&(typeof activeModule==='undefined'||activeModule===moduleId);
 const S={view:'list',boot:null,exams:[],exam:null,questions:[],attemptCount:0,tab:'pantau',monitor:null,classFilter:'',gradeId:'',detail:null,dirty:false,errors:new Set(),timer:null};
 const root=()=>content.querySelector('#cq-ujian');
 function frame(inner){content.innerHTML=`<div id="cq-ujian"><style>${CSS}</style>${inner}</div>`}
 function stopTimer(){if(S.timer){clearInterval(S.timer);S.timer=null}}
 frame('<div class="u-card"><span class="spinner"></span> Memuat Ujian Online…</div>');
 try{S.boot=await api('bootstrap');if(!alive())return;await loadList()}catch(e){if(alive())frame(`<div class="u-card">${esc(e.message)}</div>`);return}

 async function loadList(){stopTimer();const r=await api('list');if(!alive())return;S.exams=r.exams;S.view='list';drawList()}
 function subjects(){const m=new Map();for(const a of S.boot.assignments)if(!m.has(a.subject_id))m.set(a.subject_id,a.subject_name);return[...m]}

 // ---------- Daftar ujian ----------
 function drawList(){
  const p=S.boot.period;
  const cards=S.exams.map(e=>{const live=e.status==='published';return`<article class="u-card u-exam">
   <div class="u-exam-top"><h4>${esc(e.title)}</h4>${statusBadge(e.status)}</div>
   <div class="u-meta"><span>${ic('file',14)} ${esc(e.subject_name)}</span><span>${ic('list',14)} ${e.question_count} soal</span><span>${ic('clock',14)} ${e.duration_minutes} menit</span></div>
   <div class="u-meta"><span>Kelas: <b>${esc(e.class_names.join(', ')||'—')}</b></span></div>
   ${live?`<div class="u-meta"><span>${ic('key',14)} Token <span class="u-token">${esc(e.token)}</span></span></div>`:''}
   <div class="u-meta"><span>${e.submitted} selesai dari ${e.attempts} peserta yang masuk</span>${e.need_grading?`<span class="u-badge b-work">${e.need_grading} perlu dikoreksi</span>`:''}</div>
   <div class="u-actions">
    <button class="u-btn sm" data-edit="${e.id}">${ic('edit',15)} Soal & Pengaturan</button>
    <button class="u-btn sm pri" data-open="${e.id}">${ic('eye',15)} Pantau & Nilai</button>
    <button class="u-btn sm ghost" data-dup="${e.id}" title="Salin ujian">${ic('copy',15)}</button>
    <button class="u-btn sm ghost danger" data-del="${e.id}" title="Hapus ujian">${ic('trash',15)}</button>
   </div></article>`}).join('');
  frame(`<div class="u-head"><div><h2>Ujian Online</h2><div class="u-sub">Tahun ajaran ${esc(p.academic_year)} · Semester ${p.semester_no} · Siswa mengerjakan di halaman ujian khusus dengan NIS dan token.</div></div>
   <button class="u-btn pri" data-new>${ic('plus')} Buat Ujian Baru</button></div>
   ${S.boot.assignments.length?'':`<div class="u-note">${ic('warn')}<div>Belum ada penugasan mapel untuk akun Anda di semester aktif, jadi ujian baru belum bisa dibuat. Hubungi Admin untuk mengatur penugasan mapel.</div></div>`}
   ${S.exams.length?`<div class="u-grid">${cards}</div>`:`<div class="u-card u-empty">${ic('file',40)}<h3 style="justify-content:center">Belum ada ujian</h3><p>Klik <b>Buat Ujian Baru</b> untuk menyusun soal pertama Anda.</p></div>`}`);
  const r=root();
  r.querySelector('[data-new]').onclick=()=>{if(!S.boot.assignments.length)return toast('Belum ada penugasan mapel di semester aktif.',true);openEditor(null)};
  r.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openEditor(b.dataset.edit));
  r.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>openDetail(b.dataset.open));
  r.querySelectorAll('[data-dup]').forEach(b=>b.onclick=async()=>{b.disabled=true;try{await api('duplicate',{id:b.dataset.dup});toast('Ujian disalin sebagai draf.');await loadList()}catch(e){toast(e.message,true);b.disabled=false}});
  r.querySelectorAll('[data-del]').forEach(b=>b.onclick=async()=>{const e=S.exams.find(x=>x.id===b.dataset.del);if(!confirm(`Hapus ujian "${e.title}"?`))return;try{await api('delete',{id:e.id})}catch(err){if(err.status!==409)return toast(err.message,true);if(!confirm(`Ujian ini sudah dikerjakan ${e.attempts} siswa. Semua jawaban dan nilainya ikut terhapus dan tidak bisa dikembalikan. Tetap hapus?`))return;try{await api('delete',{id:e.id,confirm_with_results:true})}catch(x){return toast(x.message,true)}}toast('Ujian dihapus.');await loadList()});
 }

 // ---------- Editor ----------
 async function openEditor(id){
  stopTimer();
  if(id){frame('<div class="u-card"><span class="spinner"></span> Memuat soal…</div>');try{const r=await api('get',{id});if(!alive())return;S.exam=r.exam;S.questions=r.questions.map(q=>({...q,image_url:q.image_url||''}));S.attemptCount=r.attempt_count}catch(e){toast(e.message,true);return loadList()}}
  else{const subj=subjects()[0]?.[0]||'';S.exam={title:'',subject_id:subj,class_ids:[],duration_minutes:60,starts_at:null,ends_at:null,instructions:'Bacalah setiap soal dengan teliti. Kerjakan sendiri dan jangan keluar dari halaman ujian.',shuffle_questions:true,shuffle_options:true,max_violations:3,violation_action:'lock',show_score:false,status:'draft'};S.questions=[blankQuestion('pg')];S.attemptCount=0}
  S.view='edit';S.dirty=false;S.errors=new Set();drawEditor();
 }
 function classOptions(subjectId){const own=S.boot.assignments.filter(a=>a.subject_id===subjectId);const ids=new Set(own.map(a=>a.class_id));const extra=(S.exam.id&&S.exam.subject_id===subjectId?(S.exam.class_ids||[]):[]).filter(c=>!ids.has(c));return[...own.map(a=>[a.class_id,a.class_name]),...extra.map(c=>[c,'Kelas lama'])]}
 function qHtml(q,i){
  const err=S.errors.has(i)?' err':'';
  let body='';
  if(q.kind==='pg')body=q.options.map((o,j)=>`<div class="u-opt${q.answer_key===j?' key':''}"><button type="button" class="u-let" data-key="${i}:${j}" title="Jadikan kunci jawaban">${LETTER[j]}</button><input type="text" data-opt="${i}:${j}" data-mf="${i}" value="${esc(o)}" placeholder="Pilihan ${LETTER[j]}">${q.options.length>2?`<button type="button" class="u-btn sm ghost" data-optdel="${i}:${j}" title="Hapus pilihan">${ic('trash',14)}</button>`:''}</div>`).join('')+`<div class="u-row" style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;flex-wrap:wrap;gap:8px"><span class="u-hint">Klik huruf untuk menandai kunci jawaban${q.answer_key===null||q.answer_key===undefined?' — <b style="color:#c0392b">kunci belum dipilih</b>':''}.</span>${q.options.length<6?`<button type="button" class="u-btn sm" data-optadd="${i}">${ic('plus',14)} Tambah pilihan</button>`:''}</div>`;
  else if(q.kind==='bs')body=`<div class="u-bs"><label class="u-chip"><input type="radio" name="bs${i}" data-bs="${i}" value="true" ${q.answer_key===true?'checked':''}> Benar</label><label class="u-chip"><input type="radio" name="bs${i}" data-bs="${i}" value="false" ${q.answer_key===false?'checked':''}> Salah</label></div><div class="u-hint">Pilih kunci jawaban.</div>`;
  else if(q.kind==='isian')body=`<label class="u-f" style="margin-top:4px">Kunci jawaban<input type="text" data-isian="${i}" data-mf="${i}" value="${esc((q.answer_key||[]).join(' | '))}" placeholder="contoh: Jakarta | DKI Jakarta  ·  pecahan: 3/4"></label><div class="u-hint">Jika ada beberapa jawaban yang benar, pisahkan dengan tanda | . Huruf besar/kecil, spasi berlebih, dan titik di akhir diabaikan. Guru tetap bisa mengubah skornya saat koreksi.</div><label class="u-switch" style="margin-top:8px;font-size:13.5px"><input type="checkbox" data-equiv="${i}" ${q.settings?.equivalent?'checked':''}> Terima bentuk setara untuk angka/pecahan (3/4 = 6/8 = 0,75). Matikan untuk soal menyederhanakan pecahan.</label>`;
  else body=`<label class="u-f" style="margin-top:4px">Pedoman / contoh jawaban (hanya dilihat guru)<textarea data-rubric="${i}" placeholder="Tulis poin-poin jawaban yang diharapkan">${esc(q.answer_key||'')}</textarea></label><div class="u-hint">Soal uraian dikoreksi manual oleh guru di tab Koreksi.</div>`;
  return`<div class="u-q${err}" data-q="${i}"><div class="u-q-head"><span class="u-qno">${i+1}</span><select data-kind="${i}" aria-label="Jenis soal">${Object.entries(KIND).map(([k,v])=>`<option value="${k}" ${q.kind===k?'selected':''}>${v}</option>`).join('')}</select>
   <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--u-muted)">Skor <input class="u-pts" type="number" min="0.5" max="100" step="0.5" data-pts="${i}" value="${esc(q.points)}"></label>
   <label class="u-lv" title="Level kognitif (Taksonomi Bloom)"><select data-lv="${i}" aria-label="Level kognitif"><option value="">Level —</option>${LEVELS.map(l=>`<option value="${l}" ${q.cognitive_level===l?'selected':''}>${l} ${LEVEL_NAME[l]}</option>`).join('')}</select>${q.cognitive_level?`<span class="u-hots ${isHots(q.cognitive_level)?'h':'l'}">${isHots(q.cognitive_level)?'HOTS':'LOTS'}</span>`:''}</label>
   <div class="u-q-tools"><button type="button" class="u-btn sm ghost" data-mv="${i}:-1" title="Naikkan" ${i===0?'disabled':''}>${ic('up',15)}</button><button type="button" class="u-btn sm ghost" data-mv="${i}:1" title="Turunkan" ${i===S.questions.length-1?'disabled':''}>${ic('down',15)}</button><button type="button" class="u-btn sm ghost" data-qdup="${i}" title="Gandakan soal">${ic('copy',15)}</button><button type="button" class="u-btn sm ghost danger" data-qdel="${i}" title="Hapus soal">${ic('trash',15)}</button></div></div>
   <div class="u-tools" data-tools="${i}">${SYMBOLS.map(([k,t,lbl])=>`<button type="button" data-sym="${k}" title="${t}">${lbl||k}</button>`).join('')}</div>
   <textarea data-prompt="${i}" data-mf="${i}" placeholder="Tulis pertanyaan…">${esc(q.prompt)}</textarea>
   <details ${q.image_url?'open':''} style="margin-top:8px"><summary class="u-hint" style="cursor:pointer">${ic('link',13)} Tambah gambar (link)</summary><input type="url" data-img="${i}" value="${esc(q.image_url)}" placeholder="https://… (link gambar yang bisa dibuka publik)" style="margin-top:6px">${q.image_url?`<img src="${esc(q.image_url)}" alt="" style="max-width:240px;max-height:160px;border-radius:10px;margin-top:8px;display:block" onerror="this.style.display='none'">`:''}</details>
   ${body}<div class="u-prev" data-prev="${i}" ${previewHtml(q)?'':'hidden'}>${previewHtml(q)}</div></div>`;
 }
 function previewHtml(q){const parts=[q.prompt,...(q.kind==='pg'?q.options:[]),...(q.kind==='isian'?(q.answer_key||[]):[])];if(!parts.some(hasMath))return'';
  return`<small>TAMPILAN DI HP SISWA</small><div>${fmtMath(q.prompt)}</div>${q.kind==='pg'?q.options.map((o,j)=>`<span class="o">${LETTER[j]}. ${fmtMath(o)}</span>`).join(''):''}${q.kind==='isian'&&(q.answer_key||[]).length?`<span class="o" style="color:var(--u-muted);font-size:14px">Kunci: ${(q.answer_key||[]).map(fmtMath).join(' / ')}</span>`:''}`}
 function refreshPreview(i){const box=root()?.querySelector(`[data-prev="${i}"]`);if(!box)return;const h=previewHtml(S.questions[i]);box.innerHTML=h;box.hidden=!h}
 function drawEditor(){
  const e=S.exam,subj=subjects(),cls=classOptions(e.subject_id),total=S.questions.reduce((n,q)=>n+num(q.points),0);
  const counts=Object.keys(KIND).map(k=>[k,S.questions.filter(q=>q.kind===k).length]).filter(x=>x[1]);const hots=S.questions.filter(q=>isHots(q.cognitive_level)).length,lots=S.questions.filter(q=>q.cognitive_level&&!isHots(q.cognitive_level)).length,nolv=S.questions.length-hots-lots;
  frame(`<div class="u-head"><div><button class="u-btn sm ghost" data-back>${ic('back',15)} Kembali</button><h2 style="margin-top:6px">${e.id?'Edit Ujian':'Ujian Baru'}</h2><div class="u-sub">${e.id?statusBadge(e.status):''}</div></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="u-btn pri" data-ai>${ic('star',16)} Buat Soal dengan AI</button><button class="u-btn" data-tpl>${ic('download',16)} Template Excel</button><label class="u-btn" style="cursor:pointer">${ic('upload',16)} Impor Soal dari Excel<input type="file" accept=".xlsx,.xls,.csv" data-import hidden></label></div></div>
   ${S.attemptCount?`<div class="u-note">${ic('warn')}<div>Ujian ini sudah dikerjakan <b>${S.attemptCount} siswa</b>. Jika kunci jawaban atau skor diubah, nilai semua siswa dihitung ulang otomatis. Menghapus soal juga menghapus jawabannya.</div></div>`:''}
   <section class="u-card"><h3>${ic('edit')} Pengaturan Ujian</h3><div class="u-form">
    <label class="u-f s2">Judul ujian<input type="text" data-f="title" maxlength="200" value="${esc(e.title)}" placeholder="contoh: PTS IPAS Bab 1–3"></label>
    <label class="u-f">Mata pelajaran<select data-f="subject_id">${subj.map(([id,n])=>`<option value="${id}" ${id===e.subject_id?'selected':''}>${esc(n)}</option>`).join('')}${e.subject_id&&!subj.some(s=>s[0]===e.subject_id)?`<option value="${e.subject_id}" selected>(mapel lama)</option>`:''}</select></label>
    <label class="u-f">Durasi (menit)<input type="number" min="5" max="300" data-f="duration_minutes" value="${esc(e.duration_minutes)}"></label>
    <div class="u-f s4">Kelas peserta<div class="u-chips">${cls.length?cls.map(([id,n])=>`<label class="u-chip"><input type="checkbox" data-cls value="${id}" ${(e.class_ids||[]).includes(id)?'checked':''}> ${esc(n)}</label>`).join(''):'<span class="u-hint">Tidak ada kelas untuk mapel ini.</span>'}</div></div>
    <label class="u-f s2">Mulai bisa dikerjakan (opsional)<input type="datetime-local" data-f="starts_at" value="${toLocalInput(e.starts_at)}"></label>
    <label class="u-f s2">Batas akhir mengerjakan (opsional)<input type="datetime-local" data-f="ends_at" value="${toLocalInput(e.ends_at)}"></label>
    <label class="u-f s4">Petunjuk untuk siswa<textarea data-f="instructions" maxlength="5000">${esc(e.instructions)}</textarea></label>
   </div></section>
   <section class="u-card"><h3>${ic('shield')} Keamanan Ujian</h3><div class="u-form">
    <label class="u-f">Batas pelanggaran<input type="number" min="1" max="20" data-f="max_violations" value="${esc(e.max_violations)}"></label>
    <label class="u-f s2">Jika batas tercapai<select data-f="violation_action"><option value="lock" ${e.violation_action!=='submit'?'selected':''}>Kunci ujian — siswa memanggil guru untuk dibuka</option><option value="submit" ${e.violation_action==='submit'?'selected':''}>Langsung kumpulkan jawaban</option></select></label>
    <div class="u-f"><span>&nbsp;</span><label class="u-switch"><input type="checkbox" data-f="show_score" ${e.show_score?'checked':''}> Tampilkan nilai ke siswa</label></div>
    <label class="u-switch s2"><input type="checkbox" data-f="shuffle_questions" ${e.shuffle_questions?'checked':''}> Acak urutan soal tiap siswa</label>
    <label class="u-switch s2"><input type="checkbox" data-f="shuffle_options" ${e.shuffle_options?'checked':''}> Acak urutan pilihan jawaban</label>
   </div><div class="u-hint" style="margin-top:12px">Dihitung pelanggaran: pindah tab/aplikasi, keluar dari layar penuh, menutup atau memuat ulang halaman, dan menekan tombol kembali. Untuk HP Android, sarankan siswa menyalakan <b>Sematkan aplikasi</b> agar tidak bisa keluar sama sekali.</div></section>
   <section class="u-card"><h3>${ic('list')} Soal <span class="u-sub" style="margin:0;font-weight:400">— ${S.questions.length} soal</span></h3>
    <div data-qs>${S.questions.map(qHtml).join('')}</div>
    <div class="u-add"><span class="u-hint" style="margin:0 6px 0 0">Tambah soal:</span>${Object.entries(KIND).map(([k,v])=>`<button type="button" class="u-btn sm" data-addq="${k}">${ic('plus',14)} ${v}</button>`).join('')}</div>
   </section>
   <div class="u-bar"><div class="u-sum"><b>${S.questions.length}</b> soal · total skor <b>${fmtScore(total)}</b>${counts.length?' · '+counts.map(([k,n])=>`${n} ${KIND[k]}`).join(', '):''} · <span class="u-hots l">${lots} LOTS</span> <span class="u-hots h">${hots} HOTS</span>${nolv?` <span style="font-size:12.5px">(${nolv} tanpa level)</span>`:''}${S.dirty?' · <span style="color:#b9770e;font-weight:700">belum disimpan</span>':''}</div>
    <button class="u-btn" data-save>${ic('check',16)} Simpan Draf</button><button class="u-btn pri" data-savepub>${ic('send',16)} ${e.status==='published'?'Simpan Perubahan':'Simpan & Buka Ujian'}</button></div>`);
  bindEditor();
 }
 function mark(){if(!S.dirty){S.dirty=true;const s=root()?.querySelector('.u-bar .u-sum');if(s&&!s.innerHTML.includes('belum disimpan'))s.insertAdjacentHTML('beforeend',' · <span style="color:#b9770e;font-weight:700">belum disimpan</span>')}}
 function readSettings(){const r=root(),e=S.exam,v=k=>r.querySelector(`[data-f="${k}"]`);
  e.title=v('title').value;e.subject_id=v('subject_id').value;e.duration_minutes=Number(v('duration_minutes').value);e.starts_at=fromLocalInput(v('starts_at').value);e.ends_at=fromLocalInput(v('ends_at').value);e.instructions=v('instructions').value;
  e.max_violations=Number(v('max_violations').value);e.violation_action=v('violation_action').value;e.show_score=v('show_score').checked;e.shuffle_questions=v('shuffle_questions').checked;e.shuffle_options=v('shuffle_options').checked;
  e.class_ids=[...r.querySelectorAll('[data-cls]:checked')].map(x=>x.value)}
 function redraw(){readSettings();const y=window.scrollY;drawEditor();window.scrollTo(0,y)}
 function bindEditor(){
  const r=root(),idx=s=>s.split(':').map(Number);
  r.querySelector('[data-back]').onclick=()=>{if(S.dirty&&!confirm('Perubahan belum disimpan. Tetap kembali?'))return;loadList()};
  r.querySelectorAll('[data-f]').forEach(el=>el.addEventListener('input',mark));
  r.querySelector('[data-f="subject_id"]').onchange=()=>{readSettings();S.exam.class_ids=[];mark();redraw()};
  r.querySelectorAll('[data-cls]').forEach(el=>el.onchange=mark);
  r.querySelectorAll('[data-prompt]').forEach(el=>el.oninput=()=>{S.questions[+el.dataset.prompt].prompt=el.value;mark();refreshPreview(+el.dataset.prompt)});
  r.querySelectorAll('[data-img]').forEach(el=>el.onchange=()=>{S.questions[+el.dataset.img].image_url=el.value.trim();mark();redraw()});
  r.querySelectorAll('[data-pts]').forEach(el=>el.oninput=()=>{S.questions[+el.dataset.pts].points=el.value;mark()});
  r.querySelectorAll('[data-pts]').forEach(el=>el.onchange=()=>redraw());
  r.querySelectorAll('[data-opt]').forEach(el=>el.oninput=()=>{const[i,j]=idx(el.dataset.opt);S.questions[i].options[j]=el.value;mark();refreshPreview(i)});
  r.querySelectorAll('[data-key]').forEach(el=>el.onclick=()=>{const[i,j]=idx(el.dataset.key);S.questions[i].answer_key=j;S.errors.delete(i);mark();redraw()});
  r.querySelectorAll('[data-optadd]').forEach(el=>el.onclick=()=>{S.questions[+el.dataset.optadd].options.push('');mark();redraw()});
  r.querySelectorAll('[data-optdel]').forEach(el=>el.onclick=()=>{const[i,j]=idx(el.dataset.optdel),q=S.questions[i];q.options.splice(j,1);if(q.answer_key===j)q.answer_key=null;else if(q.answer_key>j)q.answer_key--;mark();redraw()});
  r.querySelectorAll('[data-bs]').forEach(el=>el.onchange=()=>{S.questions[+el.dataset.bs].answer_key=el.value==='true';S.errors.delete(+el.dataset.bs);mark()});
  r.querySelectorAll('[data-isian]').forEach(el=>el.oninput=()=>{S.questions[+el.dataset.isian].answer_key=el.value.split('|').map(s=>s.trim()).filter(Boolean);mark();refreshPreview(+el.dataset.isian)});
  r.querySelectorAll('[data-equiv]').forEach(el=>el.onchange=()=>{S.questions[+el.dataset.equiv].settings={...(S.questions[+el.dataset.equiv].settings||{}),equivalent:el.checked};mark()});
  r.querySelectorAll('[data-lv]').forEach(el=>el.onchange=()=>{S.questions[+el.dataset.lv].cognitive_level=el.value||null;mark();redraw()});
  // Toolbar simbol: menyisip ke kotak terakhir yang difokus pada kartu soal yang sama.
  const lastField={};r.querySelectorAll('[data-mf]').forEach(el=>el.addEventListener('focus',()=>{lastField[el.dataset.mf]=el}));
  r.querySelectorAll('[data-tools] button').forEach(b=>{b.addEventListener('mousedown',e=>e.preventDefault());b.onclick=()=>{
   const i=b.closest('[data-tools]').dataset.tools,el=lastField[i]&&lastField[i].isConnected?lastField[i]:r.querySelector(`[data-prompt="${i}"]`);
   const k=b.dataset.sym,st=el.selectionStart??el.value.length,en=el.selectionEnd??st,sel=el.value.slice(st,en);
   const T={frac:['[',sel||'','/',']'],mixed:['1[','','/',']'],pow:['^(',sel||'',')',''],sub:['_(',sel||'',')',''],sqrt:['√(',sel||'',')','']}[k];
   let ins,caret;if(T){ins=T.join('');caret=st+T[0].length+T[1].length}else{ins=k;caret=st+k.length}
   el.focus();el.setRangeText(ins,st,en,'end');el.setSelectionRange(caret,caret);el.dispatchEvent(new Event('input',{bubbles:true}))}});
  r.querySelectorAll('[data-rubric]').forEach(el=>el.oninput=()=>{S.questions[+el.dataset.rubric].answer_key=el.value;mark()});
  r.querySelectorAll('[data-kind]').forEach(el=>el.onchange=()=>{const i=+el.dataset.kind,old=S.questions[i],q=blankQuestion(el.value);q.prompt=old.prompt;q.image_url=old.image_url;q.points=old.points;q.cognitive_level=old.cognitive_level;if(old.id)q.id=old.id;S.questions[i]=q;mark();redraw()});
  r.querySelectorAll('[data-mv]').forEach(el=>el.onclick=()=>{const[i,d]=idx(el.dataset.mv),j=i+d;if(j<0||j>=S.questions.length)return;[S.questions[i],S.questions[j]]=[S.questions[j],S.questions[i]];S.errors.clear();mark();redraw()});
  r.querySelectorAll('[data-qdup]').forEach(el=>el.onclick=()=>{const i=+el.dataset.qdup,{id,...c}=JSON.parse(JSON.stringify(S.questions[i]));S.questions.splice(i+1,0,c);S.errors.clear();mark();redraw()});
  r.querySelectorAll('[data-qdel]').forEach(el=>el.onclick=()=>{const i=+el.dataset.qdel;if(S.questions[i].prompt&&!confirm(`Hapus soal nomor ${i+1}?`))return;S.questions.splice(i,1);S.errors.clear();mark();redraw()});
  r.querySelectorAll('[data-addq]').forEach(el=>el.onclick=()=>{S.questions.push(blankQuestion(el.dataset.addq));mark();redraw();setTimeout(()=>{const last=root()?.querySelector(`[data-prompt="${S.questions.length-1}"]`);last?.scrollIntoView({behavior:'smooth',block:'center'});last?.focus()},50)});
  r.querySelector('[data-tpl]').onclick=downloadTemplate;
  r.querySelector('[data-ai]').onclick=openAiHelper;
  r.querySelector('[data-import]').onchange=ev=>importExcel(ev.target);
  r.querySelector('[data-save]').onclick=()=>save(false);
  r.querySelector('[data-savepub]').onclick=()=>save(true);
 }
 function localCheck(){
  const e=S.exam,errs=[];S.errors=new Set();
  if(!e.title.trim())errs.push('Judul ujian belum diisi.');if(!e.class_ids.length)errs.push('Pilih minimal satu kelas peserta.');
  S.questions.forEach((q,i)=>{const bad=!q.prompt.trim()||(q.kind==='pg'&&(q.answer_key===null||q.answer_key===undefined||q.options.some(o=>!String(o).trim())))||(q.kind==='bs'&&typeof q.answer_key!=='boolean')||(q.kind==='isian'&&!(q.answer_key||[]).length)||!(num(q.points)>0);if(bad)S.errors.add(i)});
  if(S.errors.size)errs.push(`Lengkapi soal nomor ${[...S.errors].map(i=>i+1).join(', ')} (pertanyaan, pilihan, kunci, atau skor).`);
  return errs;
 }
 async function save(publish){
  readSettings();const errs=localCheck();
  if(publish&&!S.questions.length)errs.push('Tambahkan minimal satu soal.');
  if(errs.length){drawEditor();toast(errs[0],true);const first=root()?.querySelector('.u-q.err');first?.scrollIntoView({behavior:'smooth',block:'center'});return}
  const btns=root().querySelectorAll('.u-bar .u-btn');btns.forEach(b=>b.disabled=true);
  try{
   const payload=S.questions.map(q=>({id:q.id,kind:q.kind,prompt:q.prompt,image_url:q.image_url,options:q.kind==='pg'?q.options:[],answer_key:q.answer_key,points:num(q.points),cognitive_level:q.cognitive_level||null,settings:q.settings||{}}));
   const r=await api('save',{exam:S.exam,questions:payload});if(!alive())return;
   S.exam=r.exam;S.questions=r.questions.map(q=>({...q,image_url:q.image_url||''}));S.dirty=false;
   if(publish&&S.exam.status!=='published'){const p=await api('publish',{id:S.exam.id});if(!alive())return;S.exam=p.exam;toast('Ujian dibuka. Bagikan token kepada siswa.');return openDetail(S.exam.id)}
   toast('Ujian tersimpan.');drawEditor();
  }catch(e){toast(e.message,true);btns.forEach(b=>b.disabled=false)}
 }
 // Satu pemetaan untuk Excel dan hasil AI: jenis/pertanyaan/pilihan/kunci/skor/level/gambar -> soal editor.
 function toQuestion(r){
  const jenis=String(r.jenis||'').trim().toLowerCase(),prompt=String(r.pertanyaan||'').trim();
  const kind=jenis.startsWith('pg')||jenis.includes('pilihan')?'pg':jenis.startsWith('bs')||jenis.includes('benar')?'bs':jenis.startsWith('isi')?'isian':jenis.startsWith('ura')||jenis.includes('esai')||jenis.includes('essay')?'uraian':'';
  if(!kind||!prompt)return null;
  const lv=String(r.level||'').trim().toUpperCase().replace(/^([1-6])$/,'C$1');
  const q={...blankQuestion(kind),prompt,points:num(r.skor)||(kind==='uraian'?4:kind==='isian'?2:1),image_url:String(r.gambar||'').trim(),cognitive_level:LEVELS.includes(lv)?lv:null};
  const kunci=Array.isArray(r.kunci)?r.kunci.join(' | '):String(r.kunci??'').trim();
  if(kind==='pg'){q.options=(r.pilihan||[]).map(x=>String(x??'').trim().replace(/^[A-Fa-f][.)]\s+/,'')).filter(Boolean).slice(0,6);let k=LETTER.indexOf(kunci.toUpperCase().charAt(0));if(kunci.length>2||k<0){const t=q.options.findIndex(o=>o.toLowerCase()===kunci.toLowerCase());if(t>=0)k=t}q.answer_key=k>=0&&k<q.options.length?k:null}
  else if(kind==='bs'){const k=kunci.toLowerCase();q.answer_key=['benar','b','true','ya'].includes(k)?true:['salah','s','false','tidak'].includes(k)?false:null}
  else if(kind==='isian'){q.answer_key=kunci.split('|').map(x=>x.trim()).filter(Boolean);if(q.answer_key.some(k=>/^-?\d+([.,]\d+)?$|\//.test(k.replace(/[\[\]\s]/g,''))))q.settings={equivalent:!/sederhana/i.test(prompt)}}
  else q.answer_key=kunci;
  return q;
 }
 function addQuestions(out,replace,source,bad){
  readSettings();const empty=S.questions.length===1&&!S.questions[0].prompt.trim();
  S.questions=empty||replace?out:[...S.questions,...out];S.dirty=true;drawEditor();localCheck();if(S.errors.size)drawEditor();
  toast(`${out.length} soal dari ${source} masuk${bad.length?`; ${bad.length} baris dilewati`:''}.${S.errors.size?' Periksa soal yang ditandai merah.':' Periksa lalu simpan.'}`,!!(bad.length||S.errors.size));
 }
 // ---------- Asisten Prompt AI (tanpa biaya API: guru menyalin prompt ke Claude/ChatGPT lalu menempel hasilnya) ----------
 function spread(n){const w=[.2,.2,.2,.2,.15,.05],c=w.map(x=>Math.floor(x*n));let left=n-c.reduce((a,b)=>a+b,0);const order=[2,1,3,0,4,5];for(let i=0;left>0;i=(i+1)%6,left--)c[order[i]]++;return c}
 function buildPrompt(f){
  const lv=LEVELS.map((l,i)=>`${l} ${LEVEL_NAME[l]}: ${f.levels[i]} soal`).filter((_,i)=>f.levels[i]>0).join(', ');
  const kinds=[[f.pg,'pilihan ganda (4 pilihan A–D)'],[f.bs,'benar-salah'],[f.isian,'isian singkat'],[f.uraian,'uraian']].filter(x=>x[0]>0).map(x=>`${x[0]} ${x[1]}`).join(', ');
  return `Kamu adalah guru SD berpengalaman yang ahli menyusun soal Kurikulum Merdeka dan soal HOTS.

Buatkan ${f.total} soal ${f.subject} untuk siswa ${f.grade} SD.
Materi / tujuan pembelajaran:
${f.materi}

Jenis soal: ${kinds}.
Sebaran level kognitif (Taksonomi Bloom revisi): ${lv}.
C1–C3 = LOTS, C4–C6 = HOTS. Soal HOTS wajib memakai stimulus atau konteks nyata (cerita pendek, tabel, data, gambar yang dideskripsikan, atau kasus sehari-hari) dan menuntut siswa menganalisis, menilai, atau mencipta, bukan sekadar mengingat.
${f.catatan?`Catatan guru: ${f.catatan}\n`:''}
Aturan penulisan:
- Bahasa Indonesia baku yang mudah dipahami anak SD, kalimat singkat dan tidak ambigu, konteks islami/sekolah boleh dipakai.
- Pilihan ganda: tepat satu jawaban benar, pengecoh masuk akal, panjang pilihan seimbang, hindari "semua benar".
- Tulis pecahan dengan format [pembilang/penyebut], contoh [3/4]; pecahan campuran 2[1/3]; pangkat 5^2 atau x^(n+1); indeks bawah H_2O; akar √(16); gunakan simbol × dan ÷.
- Isian: kunci jawaban singkat; jika ada beberapa jawaban benar, pisahkan dengan |.
- Uraian: kunci berisi pedoman penskoran singkat (poin-poin jawaban yang diharapkan).
- Skor: pilihan ganda dan benar-salah 1, isian 2, uraian 4.
- Jangan mengulang soal yang mirip.

Keluarkan HANYA JSON yang valid tanpa penjelasan apa pun, berupa array dengan format:
[
 {"jenis":"PG","level":"C2","pertanyaan":"...","pilihan":["...","...","...","..."],"kunci":"B","skor":1},
 {"jenis":"BS","level":"C1","pertanyaan":"...","kunci":"Benar","skor":1},
 {"jenis":"Isian","level":"C3","pertanyaan":"...","kunci":"...","skor":2},
 {"jenis":"Uraian","level":"C5","pertanyaan":"...","kunci":"pedoman penskoran","skor":4}
]`;
 }
 function parseAi(text){
  let t=String(text||'').replace(/```(?:json)?/gi,'').trim();const tries=[t,t.slice(t.indexOf('[{')),t.slice(t.indexOf('['),t.lastIndexOf(']')+1)];
  for(const c of tries){if(!c)continue;let x=c;const end=x.lastIndexOf(']');if(end>0)x=x.slice(0,end+1);
   try{const v=JSON.parse(x.replace(/,\s*([\]}])/g,'$1'));const arr=Array.isArray(v)?v:Array.isArray(v?.soal)?v.soal:null;if(arr)return arr}catch{}}
  throw Error('Hasil AI tidak terbaca. Pastikan menyalin seluruh jawaban AI (dimulai dari tanda [ sampai ]).');
 }
 function openAiHelper(){
  readSettings();const e=S.exam,subj=(subjects().find(x=>x[0]===e.subject_id)||[])[1]||'';
  const grades=[...new Set(S.boot.assignments.filter(a=>(e.class_ids||[]).includes(a.class_id)).map(a=>a.grade_level))].sort();
  const f=S.ai||{materi:'',grade:grades.length?'kelas '+grades.join(' dan '):'',pg:10,bs:3,isian:4,uraian:3,catatan:''};f.subject=subj;if(!f.grade&&grades.length)f.grade='kelas '+grades.join(' dan ');
  const total=()=>num(f.pg)+num(f.bs)+num(f.isian)+num(f.uraian);if(!f.levels)f.levels=spread(total());S.ai=f;
  const box=document.createElement('div');box.className='u-modal u-ai';
  const draw=()=>{const t=total(),ls=f.levels.reduce((a,b)=>a+num(b),0),lots=f.levels.slice(0,3).reduce((a,b)=>a+num(b),0),hots=ls-lots;
   box.innerHTML=`<div style="max-width:760px"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h3 style="margin:0;display:flex;gap:8px;align-items:center">${ic('star')} Buat Soal dengan AI</h3><button class="u-btn sm ghost" data-x>Tutup</button></div>
    <p class="u-hint" style="font-size:14px">Langkah 1: isi data di bawah lalu <b>Salin Prompt</b>. Langkah 2: tempel di Claude atau ChatGPT. Langkah 3: salin seluruh jawabannya dan tempel di kotak paling bawah. Tanpa biaya tambahan.</p>
    <div class="u-form" style="margin-top:12px">
     <label class="u-f s4">Materi / tujuan pembelajaran<textarea data-a="materi" placeholder="contoh: Pecahan senilai dan penjumlahan pecahan berpenyebut sama; siswa dapat menyelesaikan masalah sehari-hari tentang pecahan">${esc(f.materi)}</textarea></label>
     <label class="u-f s2">Mapel<input type="text" value="${esc(subj)}" disabled></label>
     <label class="u-f s2">Kelas<input type="text" data-a="grade" value="${esc(f.grade)}" placeholder="contoh: kelas 4"></label>
     ${[['pg','Pilihan ganda'],['bs','Benar-salah'],['isian','Isian'],['uraian','Uraian']].map(([k,l])=>`<label class="u-f">${l}<input type="number" min="0" max="60" data-a="${k}" value="${num(f[k])}"></label>`).join('')}
     <div class="u-f s4"><span style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">Sebaran level kognitif (jumlah soal) <button type="button" class="u-btn sm" data-spread>Isi otomatis: 60% LOTS · 40% HOTS</button></span>
      <div class="u-lvgrid">${LEVELS.map((l,i)=>`<label class="u-f">${l} ${LEVEL_NAME[l]}<input type="number" min="0" max="60" data-lvn="${i}" value="${num(f.levels[i])}"></label>`).join('')}</div>
      <span style="font-weight:600">Total ${t} soal · level ${ls} soal (<span class="u-hots l">${lots} LOTS</span> <span class="u-hots h">${hots} HOTS</span>)${ls!==t?` <b style="color:#c0392b">— jumlah level belum sama dengan total soal</b>`:''}</span></div>
     <label class="u-f s4">Catatan tambahan (opsional)<input type="text" data-a="catatan" value="${esc(f.catatan)}" placeholder="contoh: gunakan konteks kantin sekolah dan kegiatan pesantren kilat"></label>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0"><button class="u-btn pri" data-copyp>${ic('copy',16)} Salin Prompt</button><span class="u-hint" data-copied style="align-self:center"></span></div>
    <details data-show><summary class="u-hint" style="cursor:pointer">Lihat isi prompt</summary><textarea readonly data-ptext style="margin-top:8px;min-height:160px">${esc(t?buildPrompt({...f,total:t}):'')}</textarea></details>
    <label class="u-f" style="margin-top:16px">Tempel jawaban AI di sini<textarea data-paste placeholder='[{"jenis":"PG","level":"C2", ...}]'>${esc(f.pasted||'')}</textarea></label>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;justify-content:flex-end"><button class="u-btn" data-apply="add">${ic('plus',16)} Tambahkan ke soal</button><button class="u-btn pri" data-apply="replace">${ic('check',16)} Ganti semua soal</button></div></div>`;
   box.querySelector('[data-x]').onclick=()=>box.remove();
   box.querySelectorAll('[data-a]').forEach(el=>el.oninput=()=>{const k=el.dataset.a;f[k]=el.type==='number'?num(el.value):el.value;if(el.type==='number'){draw();const n=box.querySelector(`[data-a="${k}"]`);n.focus();n.setSelectionRange?.(9,9)}else{const pt=box.querySelector('[data-ptext]');if(pt)pt.value=buildPrompt({...f,total:total()})}});
   box.querySelectorAll('[data-lvn]').forEach(el=>el.oninput=()=>{f.levels[+el.dataset.lvn]=num(el.value);draw();const n=box.querySelector(`[data-lvn="${el.dataset.lvn}"]`);n.focus()});
   box.querySelector('[data-spread]').onclick=()=>{f.levels=spread(total());draw()};
   box.querySelector('[data-paste]').oninput=ev=>{f.pasted=ev.target.value};
   box.querySelector('[data-copyp]').onclick=async()=>{if(!f.materi.trim())return toast('Isi materi / tujuan pembelajaran dulu.',true);if(!total())return toast('Isi jumlah soal.',true);
    const text=buildPrompt({...f,total:total()});const msg=box.querySelector('[data-copied]');
    try{await navigator.clipboard.writeText(text);msg.textContent='Prompt tersalin. Tempel di Claude atau ChatGPT.'}catch{box.querySelector('[data-show]').open=true;const ta=box.querySelector('[data-ptext]');ta.focus();ta.select();msg.textContent='Salin manual dari kotak di bawah (sudah diblok).'}};
   box.querySelectorAll('[data-apply]').forEach(b=>b.onclick=()=>{try{const arr=parseAi(box.querySelector('[data-paste]').value);const out=[],bad=[];arr.forEach((r,i)=>{const q=toQuestion(r||{});q?out.push(q):bad.push(i+1)});if(!out.length)throw Error('Tidak ada soal yang bisa dibaca dari jawaban AI.');f.pasted='';box.remove();addQuestions(out,b.dataset.apply==='replace','AI',bad)}catch(err){toast(err.message,true)}});
  };
  draw();root().appendChild(box);
 }
 async function downloadTemplate(){
  try{await loadXlsx();const rows=[['No','Jenis','Level','Pertanyaan','A','B','C','D','E','Kunci','Skor','Link Gambar'],
   [1,'PG','C1','Hewan pemakan tumbuhan disebut …','Karnivora','Herbivora','Omnivora','Insektivora','','B',1,''],
   [2,'BS','C2','Matahari terbit dari timur.','','','','','','Benar',1,''],
   [3,'Isian','C3','[1/2] + [1/4] = …','','','','','','3/4',2,''],
   [4,'Uraian','C5','Rani memotong kue menjadi 8 bagian dan memakan 3 bagian. Dina berkata sisa kuenya [3/8]. Apakah Dina benar? Jelaskan!','','','','','','Tidak benar; sisa 5 bagian = [5/8]. Skor penuh jika menunjukkan 8 − 3 = 5.',4,'']];
   const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:5},{wch:8},{wch:7},{wch:55},{wch:16},{wch:16},{wch:16},{wch:16},{wch:16},{wch:30},{wch:6},{wch:30}];
   const help=XLSX.utils.aoa_to_sheet([['Petunjuk pengisian'],['Jenis: PG (pilihan ganda), BS (benar-salah), Isian, Uraian'],['Level: C1 Mengingat, C2 Memahami, C3 Menerapkan (LOTS) · C4 Menganalisis, C5 Mengevaluasi, C6 Mencipta (HOTS)'],['PG: isi pilihan di kolom A–E (minimal 2), Kunci diisi huruf pilihan yang benar (A/B/C/D/E)'],['BS: Kunci diisi Benar atau Salah'],['Isian: Kunci boleh lebih dari satu, pisahkan dengan |'],['Uraian: Kunci diisi pedoman jawaban (boleh dikosongkan); dikoreksi manual'],['Skor: bobot soal, kosong = 1'],['Simbol: pecahan [3/4], pecahan campuran 2[1/3], pangkat 5^2 atau x^(n+1), indeks H_2O, akar √(16)']]);help['!cols']=[{wch:100}];
   const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Soal');XLSX.utils.book_append_sheet(wb,help,'Petunjuk');XLSX.writeFile(wb,'Template Soal Ujian CQlass.xlsx')}catch(e){toast(e.message,true)}
 }
 async function importExcel(input){
  const file=input.files?.[0];input.value='';if(!file)return;
  try{await loadXlsx();const wb=XLSX.read(await file.arrayBuffer(),{type:'array'});const ws=wb.Sheets['Soal']||wb.Sheets[wb.SheetNames[0]];const rows=XLSX.utils.sheet_to_json(ws,{header:1,defval:''});
   const head=(rows[0]||[]).map(h=>String(h).trim().toLowerCase());const col=n=>head.indexOf(n);
   if(col('jenis')<0||col('pertanyaan')<0)throw Error('Format tidak dikenali. Gunakan Template Excel dari tombol di atas.');
   const out=[],bad=[];
   rows.slice(1).forEach((row,ri)=>{const g=n=>col(n)<0?'':String(row[col(n)]??'').trim();if(!g('jenis')&&!g('pertanyaan'))return;
    const q=toQuestion({jenis:g('jenis'),pertanyaan:g('pertanyaan'),pilihan:['a','b','c','d','e'].map(g),kunci:g('kunci'),skor:g('skor'),level:g('level'),gambar:g('link gambar')});
    if(!q)bad.push(ri+2);else out.push(q)});
   if(!out.length)throw Error('Tidak ada soal yang terbaca dari file.');
   const empty=S.questions.length===1&&!S.questions[0].prompt.trim();
   const replace=!empty&&S.questions.length&&confirm(`${out.length} soal terbaca. Klik OK untuk MENGGANTI semua soal yang ada, atau Batal untuk MENAMBAHKAN di bagian akhir.`);
   readSettings();S.questions=empty||replace?out:[...S.questions,...out];S.dirty=true;drawEditor();localCheck();if(S.errors.size)drawEditor();
   toast(`${out.length} soal diimpor${bad.length?`; baris ${bad.join(', ')} dilewati`:''}.${S.errors.size?' Periksa soal yang ditandai merah.':''}`,!!(bad.length||S.errors.size));
  }catch(e){toast(e.message||'File tidak bisa dibaca.',true)}
 }

 // ---------- Detail: Pantau / Koreksi / Rekap ----------
 async function openDetail(id,tab){S.view='detail';S.tab=tab||'pantau';S.gradeId='';S.detail=null;frame('<div class="u-card"><span class="spinner"></span> Memuat data peserta…</div>');await refreshMonitor(id);if(!alive())return;stopTimer();S.timer=setInterval(()=>{if(!alive()){stopTimer();return}if(S.view==='detail'&&S.tab==='pantau'&&!document.hidden)refreshMonitor(S.monitor.exam.id,true)},8000)}
 async function refreshMonitor(id,quiet){try{const r=await api('monitor',{id});if(!alive()||S.view!=='detail')return;S.monitor=r;if(quiet&&S.tab!=='pantau')return;drawDetail()}catch(e){if(!quiet){toast(e.message,true);loadList()}}}
 function drawDetail(){
  const m=S.monitor,e=m.exam,list=m.students.filter(s=>!S.classFilter||s.class_name===S.classFilter),classes=[...new Set(m.students.map(s=>s.class_name))];
  const st={none:0,in_progress:0,locked:0,submitted:0};for(const s of list)st[s.attempt?.status||'none']++;
  const need=m.students.filter(s=>s.attempt?.status==='submitted'&&!s.attempt.graded_complete).length;
  const y=window.scrollY;
  frame(`<div class="u-head"><div><button class="u-btn sm ghost" data-back>${ic('back',15)} Semua ujian</button><h2 style="margin-top:6px">${esc(e.title)}</h2><div class="u-sub">${statusBadge(e.status)} · ${m.question_count} soal · ${e.duration_minutes} menit${e.ends_at?' · batas '+fmtDate(e.ends_at):''}</div></div>
   <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="u-btn" data-editx>${ic('edit',16)} Soal & Pengaturan</button>${e.status==='published'?`<button class="u-btn danger" data-close>${ic('stop',16)} Tutup Ujian</button>`:`<button class="u-btn pri" data-pub>${ic('send',16)} ${e.status==='closed'?'Buka Lagi':'Buka Ujian'}</button>`}</div></div>
   ${e.status==='published'?`<div class="u-tokenbox"><div><small>TOKEN UJIAN</small><div class="big">${esc(e.token)}</div></div><div style="flex:1;min-width:220px"><small>LINK UNTUK SISWA</small><div class="u-link">${esc(studentUrl())}</div><div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="u-btn sm" data-copy>${ic('copy',14)} Salin link + token</button><button class="u-btn sm" data-newtok>${ic('refresh',14)} Ganti token</button></div></div></div>`:e.status==='draft'?`<div class="u-note info">${ic('key')}<div>Ujian masih draf. Klik <b>Buka Ujian</b> untuk mendapatkan token yang dibagikan ke siswa.</div></div>`:`<div class="u-note info">${ic('check')}<div>Ujian sudah ditutup. Siswa tidak bisa masuk lagi; jawaban yang belum dikumpulkan sudah dikumpulkan otomatis.</div></div>`}
   <div class="u-tabs"><button class="u-tab ${S.tab==='pantau'?'on':''}" data-tab="pantau">${ic('eye',16)} Pantau Peserta</button><button class="u-tab ${S.tab==='koreksi'?'on':''}" data-tab="koreksi">${ic('edit',16)} Koreksi ${need?`<span class="u-badge b-work">${need}</span>`:''}</button><button class="u-tab ${S.tab==='rekap'?'on':''}" data-tab="rekap">${ic('star',16)} Rekap Nilai</button></div>
   ${classes.length>1&&S.tab!=='koreksi'?`<div class="u-chips" style="margin-bottom:12px"><label class="u-chip"><input type="radio" name="ucf" value="" ${!S.classFilter?'checked':''}> Semua kelas</label>${classes.map(c=>`<label class="u-chip"><input type="radio" name="ucf" value="${esc(c)}" ${S.classFilter===c?'checked':''}> ${esc(c)}</label>`).join('')}</div>`:''}
   <div data-tabbody></div>`);
  const body=root().querySelector('[data-tabbody]');
  if(S.tab==='pantau')body.innerHTML=`<div class="u-stats"><div class="u-stat"><b>${list.length}</b><span>Peserta</span></div><div class="u-stat"><b>${st.none}</b><span>Belum mulai</span></div><div class="u-stat"><b style="color:#b9770e">${st.in_progress}</b><span>Mengerjakan</span></div><div class="u-stat"><b style="color:#c0392b">${st.locked}</b><span>Terkunci</span></div><div class="u-stat"><b style="color:#08745f">${st.submitted}</b><span>Selesai</span></div></div>
   <div class="u-tablewrap"><table class="u-t"><thead><tr><th>No</th><th>Nama</th><th>Kelas</th><th>Status</th><th>Dijawab</th><th>Pelanggaran</th><th>Waktu / Nilai</th><th>Aksi</th></tr></thead><tbody>${list.map((s,i)=>{const a=s.attempt;let time='—';if(a?.status==='submitted')time=a.graded_complete?`<b>${fmtScore(a.score)}</b>`:'<span class="u-badge b-work">Perlu koreksi</span>';else if(a){const left=Math.max(0,Date.parse(a.deadline_at)-Date.parse(m.server_now));time=`${Math.floor(left/60000)} mnt lagi`}
     return`<tr class="${a?.status==='locked'?'lock':''}"><td>${i+1}</td><td><b>${esc(s.name)}</b><div class="u-hint" style="margin:0">${esc(s.nis)}</div></td><td>${esc(s.class_name)}</td><td>${attemptBadge(a)}${a?.status==='submitted'&&a.submit_reason&&a.submit_reason!=='Dikumpulkan siswa'?`<div class="u-hint" style="margin:2px 0 0">${esc(a.submit_reason)}</div>`:''}</td><td>${a?`${a.answered}/${m.question_count}`:'—'}</td><td>${a?`<span class="u-viol ${a.violation_count?'hot':''}">${ic('warn',14)} ${a.violation_count}/${a.violation_limit}</span>`:'—'}</td><td>${time}</td>
      <td><div class="u-act">${a?.status==='locked'?`<button class="u-btn sm pri" data-unlock="${a.id}">${ic('unlock',14)} Buka kunci</button>`:''}${a&&a.status!=='submitted'?`<button class="u-btn sm" data-extend="${a.id}" title="Tambah waktu">${ic('clock',14)}</button><button class="u-btn sm" data-force="${a.id}" title="Kumpulkan sekarang">${ic('check',14)}</button>`:''}${a?`<button class="u-btn sm ghost" data-ev="${a.id}" data-name="${esc(s.name)}" title="Riwayat">${ic('history',14)}</button><button class="u-btn sm ghost danger" data-reset="${a.id}" data-name="${esc(s.name)}" title="Ulang dari awal">${ic('refresh',14)}</button>`:''}</div></td></tr>`}).join('')||'<tr><td colspan="8" class="u-empty">Belum ada siswa di kelas peserta.</td></tr>'}</tbody></table></div>
   <div class="u-hint">Diperbarui otomatis setiap 8 detik. Siswa yang terkunci menunggu di layar ujian; setelah kunci dibuka mereka bisa langsung melanjutkan.</div>`;
  else if(S.tab==='rekap')drawRekap(body,list);
  else drawGrading(body);
  bindDetail();window.scrollTo(0,y);
 }
 function bindDetail(){
  const r=root(),e=S.monitor.exam;
  r.querySelector('[data-back]').onclick=()=>loadList();
  r.querySelector('[data-editx]').onclick=()=>openEditor(e.id);
  r.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{S.tab=b.dataset.tab;drawDetail();if(S.tab==='pantau')refreshMonitor(e.id,true)});
  r.querySelectorAll('input[name=ucf]').forEach(x=>x.onchange=()=>{S.classFilter=x.value;drawDetail()});
  const act=async(fn,ok)=>{try{await fn();if(ok)toast(ok);await refreshMonitor(e.id,true);drawDetail()}catch(x){toast(x.message,true)}};
  r.querySelector('[data-close]')?.addEventListener('click',()=>{const working=S.monitor.students.filter(s=>s.attempt&&s.attempt.status!=='submitted').length;if(!confirm(`Tutup ujian sekarang?${working?` ${working} siswa yang masih mengerjakan akan dikumpulkan otomatis.`:''}`))return;act(async()=>{const x=await api('close',{id:e.id});S.monitor.exam=x.exam},'Ujian ditutup.')});
  r.querySelector('[data-pub]')?.addEventListener('click',()=>act(async()=>{const x=await api('publish',{id:e.id});S.monitor.exam=x.exam},'Ujian dibuka.'));
  r.querySelector('[data-newtok]')?.addEventListener('click',()=>{if(!confirm('Ganti token? Token lama tidak bisa dipakai lagi untuk masuk (siswa yang sedang mengerjakan tidak terganggu).'))return;act(async()=>{const x=await api('new_token',{id:e.id});S.monitor.exam=x.exam},'Token baru dibuat.')});
  r.querySelector('[data-copy]')?.addEventListener('click',async()=>{const t=`${e.title}\nBuka: ${studentUrl()}\nToken: ${e.token}\nMasuk dengan NIS masing-masing.`;try{await navigator.clipboard.writeText(t);toast('Link dan token disalin.')}catch{prompt('Salin teks berikut:',t)}});
  r.querySelectorAll('[data-unlock]').forEach(b=>b.onclick=()=>act(()=>api('unlock',{attempt_id:b.dataset.unlock}),'Kunci dibuka. Siswa diberi 1 kesempatan lagi.'));
  r.querySelectorAll('[data-force]').forEach(b=>b.onclick=()=>{if(confirm('Kumpulkan jawaban siswa ini sekarang?'))act(()=>api('force_submit',{attempt_id:b.dataset.force}),'Jawaban dikumpulkan.')});
  r.querySelectorAll('[data-extend]').forEach(b=>b.onclick=()=>{const m=prompt('Tambah waktu berapa menit?','10');if(m===null)return;act(()=>api('extend',{attempt_id:b.dataset.extend,minutes:Number(m)}),'Waktu ditambah.')});
  r.querySelectorAll('[data-reset]').forEach(b=>b.onclick=()=>{if(confirm(`Ulang ujian ${b.dataset.name} dari awal? Semua jawabannya akan dihapus.`))act(()=>api('reset',{attempt_id:b.dataset.reset}),'Peserta direset. Siswa bisa masuk lagi.')});
  r.querySelectorAll('[data-ev]').forEach(b=>b.onclick=()=>showEvents(b.dataset.ev,b.dataset.name));
  bindGrading();bindRekap();
 }
 const EVLABEL={mulai:'Mulai ujian',keluar_halaman:'Keluar / pindah aplikasi',keluar_layar_penuh:'Keluar dari layar penuh',buka_ulang:'Membuka ulang halaman',tombol_kembali:'Menekan tombol kembali',salin_tempel:'Mencoba menyalin/menempel',layar_terbagi:'Layar terbagi / jendela kecil',dibuka_guru:'Kunci dibuka guru',tambah_waktu:'Waktu ditambah',selesai:'Selesai'};
 async function showEvents(id,name){
  const box=document.createElement('div');box.className='u-modal';box.innerHTML=`<div><h3 style="margin-top:0">Riwayat ${esc(name)}</h3><div data-evs><span class="spinner"></span></div><div style="text-align:right;margin-top:14px"><button class="u-btn" data-x>Tutup</button></div></div>`;root().appendChild(box);
  box.onclick=ev=>{if(ev.target===box||ev.target.closest('[data-x]'))box.remove()};
  try{const r=await api('events',{attempt_id:id});box.querySelector('[data-evs]').innerHTML=r.events.map(v=>`<div class="u-ev"><time>${new Date(v.created_at).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</time><div><b>${esc(EVLABEL[v.kind]||v.kind)}</b>${v.detail&&!['mulai'].includes(v.kind)?`<div class="u-hint" style="margin:0">${esc(v.detail)}</div>`:''}</div></div>`).join('')||'Belum ada catatan.'}catch(e){box.querySelector('[data-evs]').textContent=e.message}
 }
 function drawRekap(body,list){
  const done=list.filter(s=>s.attempt?.status==='submitted'&&s.attempt.graded_complete);const scores=done.map(s=>Number(s.attempt.score));
  const avg=scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null;
  body.innerHTML=`<div class="u-stats"><div class="u-stat"><b>${done.length}/${list.length}</b><span>Sudah bernilai</span></div><div class="u-stat"><b>${fmtScore(avg)}</b><span>Rata-rata</span></div><div class="u-stat"><b>${scores.length?fmtScore(Math.max(...scores)):'—'}</b><span>Tertinggi</span></div><div class="u-stat"><b>${scores.length?fmtScore(Math.min(...scores)):'—'}</b><span>Terendah</span></div><div class="u-stat" style="display:flex;align-items:center;justify-content:center"><button class="u-btn pri" data-xls>${ic('download',16)} Unduh Excel</button></div></div>
   <div class="u-tablewrap"><table class="u-t"><thead><tr><th>No</th><th>NIS</th><th>Nama</th><th>Kelas</th><th>Status</th><th>Pelanggaran</th><th>Nilai</th></tr></thead><tbody>${list.map((s,i)=>{const a=s.attempt;return`<tr><td>${i+1}</td><td>${esc(s.nis)}</td><td><b>${esc(s.name)}</b></td><td>${esc(s.class_name)}</td><td>${attemptBadge(a)}</td><td>${a?a.violation_count:'—'}</td><td>${a?.status==='submitted'?(a.graded_complete?`<b>${fmtScore(a.score)}</b>`:'<span class="u-badge b-work">Perlu koreksi</span>'):'—'}</td></tr>`}).join('')}</tbody></table></div>
   <div class="u-hint">Nilai = jumlah skor yang diperoleh ÷ total skor × 100.</div>${levelCard()}`;
 }
 function levelCard(){
  const ls=(S.monitor.level_stats||[]).filter(x=>x.level!=='-'||x.max);if(!ls.length||!ls.some(x=>x.level!=='-'))return'';
  const graded=ls.some(x=>x.max>0);const sum=k=>ls.filter(x=>x.level!=='-'&&(k==='h'?x.hots:!x.hots)).reduce((a,x)=>({max:a.max+x.max,got:a.got+x.got}),{max:0,got:0});const L=sum('l'),H=sum('h');const pct=o=>o.max?fmtScore(o.got/o.max*100)+'%':'—';
  return`<section class="u-card" style="margin-top:16px"><h3>${ic('star')} Capaian per Level Kognitif</h3>${graded?`<div class="u-meta" style="margin-bottom:12px;font-size:14px"><span><span class="u-hots l">LOTS</span> rata-rata <b>${pct(L)}</b></span><span><span class="u-hots h">HOTS</span> rata-rata <b>${pct(H)}</b></span></div>`:''}
   <div class="u-lvbars">${ls.map(x=>`<div class="u-lvrow"><span><b>${x.level==='-'?'Tanpa level':x.level}</b> ${x.level==='-'?'':LEVEL_NAME[x.level]}<br><small style="color:var(--u-muted)">${x.questions} soal</small></span><div class="u-lvtrack"><i class="${x.hots?'h':''}" style="width:${x.pct??0}%"></i></div><b style="text-align:right">${x.pct===null?'—':fmtScore(x.pct)+'%'}</b></div>`).join('')}</div>
   <div class="u-hint">Persentase skor yang diperoleh semua siswa yang sudah bernilai pada soal di level tersebut${S.classFilter?' (semua kelas)':''}. Level yang rendah menunjukkan kemampuan yang perlu diperkuat.</div></section>`;
 }
 function bindRekap(){const b=root().querySelector('[data-xls]');if(!b)return;b.onclick=async()=>{try{await loadXlsx();const m=S.monitor,e=m.exam,list=m.students.filter(s=>!S.classFilter||s.class_name===S.classFilter);
  const rows=[[e.title],[`Mapel: ${(S.exams.find(x=>x.id===e.id)||{}).subject_name||''} · Diunduh ${new Date().toLocaleString('id-ID')}`],[],['No','NIS','Nama','Kelas','Status','Dijawab','Pelanggaran','Nilai']];
  list.forEach((s,i)=>{const a=s.attempt;rows.push([i+1,s.nis,s.name,s.class_name,!a?'Belum mulai':a.status==='submitted'?(a.graded_complete?'Selesai':'Perlu koreksi'):a.status==='locked'?'Terkunci':'Mengerjakan',a?a.answered:'',a?a.violation_count:'',a?.status==='submitted'&&a.graded_complete?Number(a.score):''])});
  const ws=XLSX.utils.aoa_to_sheet(rows);ws['!cols']=[{wch:5},{wch:12},{wch:32},{wch:10},{wch:14},{wch:9},{wch:12},{wch:8}];const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Nilai');
  XLSX.writeFile(wb,`Nilai ${e.title.replace(/[^\p{L}\p{N} _-]/gu,'').slice(0,60)}${S.classFilter?' '+S.classFilter.replace(/[^\p{L}\p{N} _-]/gu,''):''}.xlsx`)}catch(x){toast(x.message,true)}}}

 function drawGrading(body){
  const done=S.monitor.students.filter(s=>s.attempt?.status==='submitted');
  if(!done.length){body.innerHTML=`<div class="u-card u-empty">${ic('edit',36)}<p>Belum ada siswa yang menyelesaikan ujian.</p></div>`;return}
  if(!S.gradeId||!done.some(s=>s.attempt.id===S.gradeId)){const first=done.find(s=>!s.attempt.graded_complete)||done[0];S.gradeId=first.attempt.id;S.detail=null}
  body.innerHTML=`<div class="u-grade"><div class="u-card u-plist">${done.map(s=>`<button class="u-pitem ${s.attempt.id===S.gradeId?'on':''}" data-pick="${s.attempt.id}"><span>${esc(s.name)}<br><small style="opacity:.75">${esc(s.class_name)}</small></span>${s.attempt.graded_complete?`<b>${fmtScore(s.attempt.score)}</b>`:'<span class="u-badge b-work">Koreksi</span>'}</button>`).join('')}</div><div data-gd><div class="u-card"><span class="spinner"></span> Memuat jawaban…</div></div></div>`;
  loadDetail();
 }
 async function loadDetail(){
  const id=S.gradeId;try{if(!S.detail||S.detail.attempt.id!==id){const r=await api('attempt_detail',{attempt_id:id});if(!alive()||S.gradeId!==id)return;S.detail=r}drawAnswers()}catch(e){const box=root()?.querySelector('[data-gd]');if(box)box.innerHTML=`<div class="u-card">${esc(e.message)}</div>`}
 }
 function answerText(q,v){if(v===undefined||v===null||v==='')return'<i style="color:#8a9a9c">Tidak dijawab</i>';if(q.kind==='pg')return`${LETTER[v]||'?'}. ${fmtMath(q.options[v])}`;if(q.kind==='bs')return v===true?'Benar':'Salah';return q.kind==='isian'?fmtMath(v):esc(v)}
 function keyText(q){if(q.kind==='pg')return`Kunci: ${LETTER[q.answer_key]}. ${fmtMath(q.options[q.answer_key])}`;if(q.kind==='bs')return`Kunci: ${q.answer_key?'Benar':'Salah'}`;if(q.kind==='isian')return`Kunci: ${(q.answer_key||[]).map(fmtMath).join(' / ')}${q.settings?.equivalent?' (bentuk setara diterima)':''}`;return q.answer_key?`Pedoman: ${fmtMath(q.answer_key)}`:''}
 function drawAnswers(){
  const box=root()?.querySelector('[data-gd]');if(!box||!S.detail)return;const d=S.detail,a=d.attempt;
  const manualNeeded=d.questions.filter(q=>q.kind==='uraian'&&a.auto_scores[q.id]===null&&(a.manual_scores[q.id]===undefined)).length;
  box.innerHTML=`<div class="u-card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px"><div><h3 style="margin:0">${esc(d.student.name)}</h3><div class="u-hint" style="margin:2px 0 0">NIS ${esc(d.student.nis)} · dikumpulkan ${fmtDate(a.submitted_at)} · ${a.violation_count} pelanggaran</div></div><div style="text-align:right"><div class="u-hint" style="margin:0">Nilai</div><b style="font-size:28px;color:var(--u-teal)" data-total>${a.graded_complete?fmtScore(a.score):'—'}</b></div></div>
   ${manualNeeded?`<div class="u-note">${ic('edit')}<div>${manualNeeded} soal uraian perlu diberi skor.</div></div>`:''}
   ${d.questions.map(q=>{const v=a.answers[q.id],auto=a.auto_scores[q.id],man=a.manual_scores[q.id],editable=q.kind==='uraian'||q.kind==='isian';const cur=man!==undefined?man:auto;
    const verdict=q.kind==='uraian'?'':auto===Number(q.points)?'<span class="ok">Benar</span>':'<span class="no">Salah</span>';
    return`<div class="u-ans"><div class="u-hint" style="margin:0 0 4px">No. ${q.position} · ${KIND[q.kind]}${q.cognitive_level?` · ${q.cognitive_level} <span class="u-hots ${isHots(q.cognitive_level)?'h':'l'}">${isHots(q.cognitive_level)?'HOTS':'LOTS'}</span>`:''} · skor maks ${fmtScore(q.points)}</div><div class="u-prompt">${fmtMath(q.prompt)}</div>${q.image_url?`<img src="${esc(q.image_url)}" alt="" style="max-width:220px;max-height:140px;border-radius:8px;margin-bottom:8px">`:''}<div class="u-given">${answerText(q,v)}</div><div class="u-key">${keyText(q)}</div>
     <div class="u-row"><span>${verdict}${man!==undefined&&q.kind==='isian'?' <span class="u-hint">(diubah guru)</span>':''}</span>${editable?`<label style="display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px">Skor <input class="u-scorein" type="number" min="0" max="${q.points}" step="0.5" data-score="${q.id}" value="${cur===null||cur===undefined?'':cur}" placeholder="0–${fmtScore(q.points)}"> / ${fmtScore(q.points)}</label>`:`<b>${fmtScore(auto)} / ${fmtScore(q.points)}</b>`}</div></div>`}).join('')}
   <div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:10px"><button class="u-btn pri" data-gsave>${ic('check',16)} Simpan Nilai</button><button class="u-btn" data-gnext>Simpan & Berikutnya ${ic('down',16)}</button></div></div>`;
  box.querySelector('[data-gsave]').onclick=()=>saveGrade(false);box.querySelector('[data-gnext]').onclick=()=>saveGrade(true);
 }
 async function saveGrade(next){
  const box=root().querySelector('[data-gd]'),d=S.detail,scores={};
  for(const el of box.querySelectorAll('[data-score]')){const q=d.questions.find(x=>x.id===el.dataset.score),v=el.value.trim();if(v===''){if(q.kind==='uraian'&&d.attempt.answers[q.id]){toast(`Skor soal no. ${q.position} belum diisi.`,true);el.focus();return}scores[q.id]=null;continue}const n=Number(v.replace(',','.'));if(!Number.isFinite(n)||n<0||n>Number(q.points)){toast(`Skor soal no. ${q.position} harus 0–${fmtScore(q.points)}.`,true);el.focus();return}
   if(q.kind==='isian'&&n===d.attempt.auto_scores[q.id]&&d.attempt.manual_scores[q.id]===undefined)continue;scores[q.id]=n}
  box.querySelectorAll('button').forEach(b=>b.disabled=true);
  try{const r=await api('grade_save',{attempt_id:d.attempt.id,scores});if(!alive())return;Object.assign(d.attempt,r.attempt);
   const s=S.monitor.students.find(x=>x.attempt?.id===d.attempt.id);if(s)Object.assign(s.attempt,{score:r.attempt.score,graded_complete:r.attempt.graded_complete});
   toast(r.attempt.graded_complete?`Nilai ${d.student.name}: ${fmtScore(r.attempt.score)}`:'Skor tersimpan.');
   if(next){const done=S.monitor.students.filter(x=>x.attempt?.status==='submitted');const i=done.findIndex(x=>x.attempt.id===d.attempt.id);const nx=done.slice(i+1).find(x=>!x.attempt.graded_complete)||done[i+1];if(nx){S.gradeId=nx.attempt.id;S.detail=null}}
   drawDetail();
  }catch(e){toast(e.message,true);box.querySelectorAll('button').forEach(b=>b.disabled=false)}
 }
 function bindGrading(){root().querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{S.gradeId=b.dataset.pick;S.detail=null;root().querySelectorAll('[data-pick]').forEach(x=>x.classList.toggle('on',x===b));const box=root().querySelector('[data-gd]');box.innerHTML='<div class="u-card"><span class="spinner"></span> Memuat jawaban…</div>';loadDetail()})}

 window.__cqUjianDirty=()=>alive()&&S.view==='edit'&&S.dirty;
 if(!window.__cqUjianBU){window.__cqUjianBU=true;window.addEventListener('beforeunload',ev=>{if(window.__cqUjianDirty?.()){ev.preventDefault();ev.returnValue=''}})}
};
})();
