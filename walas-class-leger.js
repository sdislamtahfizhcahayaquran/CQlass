/* CQlass - Leger Kelas (Walas)
   Walas melihat nilai SEMUA mapel di kelas yang diwalikan, dalam satu tabel.
   Hanya baca. Data dari academic-scores: action homeroom_bootstrap + homeroom_load.
   Nilai Murni = hitungan dari komponen guru (tanpa remedial). Nilai Rapor = hasil aturan cq-scoring.js.
   Hanya terpasang untuk role walas; role lain tidak tersentuh. */
(function () {
  'use strict';
  if (window.__cqWalasClassLeger) return;
  window.__cqWalasClassLeger = true;

  var BASE = (typeof SUPABASE_URL !== 'undefined' ? SUPABASE_URL : 'https://lmglkxzemtvxcgktiord.supabase.co');
  var SCORES = BASE + '/functions/v1/academic-scores';

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }
  function S() { return window.CQ_SCORE; }
  function num(v) { return S() ? S().num(v) : (v === null || v === undefined || v === '' || !isFinite(Number(v)) ? null : Number(v)); }
  function fmt(v) { var n = num(v); return n === null ? '\u2014' : String(Math.round(n * 100) / 100); }
  function headers() {
    var k = typeof SUPABASE_PUBLISHABLE_KEY !== 'undefined' ? SUPABASE_PUBLISHABLE_KEY : '';
    var t = typeof getAuthToken === 'function' ? getAuthToken() : localStorage.getItem('cqlass_session_token');
    return { 'Content-Type': 'application/json', apikey: k, Authorization: 'Bearer ' + k, 'x-session-token': t || '' };
  }
  async function req(action, p) {
    var r = await fetch(SCORES, { method: 'POST', headers: headers(), body: JSON.stringify(Object.assign({ action: action }, p || {})) });
    var d = await r.json().catch(function () { return {}; });
    if (!r.ok || d.success === false) throw Error(d.message || d.detail || d.error || 'Data belum dapat dimuat');
    return d;
  }
  async function mapLimit(items, limit, fn) {
    var out = new Array(items.length), i = 0;
    async function worker() {
      while (i < items.length) {
        var ix = i++;
        try { out[ix] = await fn(items[ix]); } catch (e) { out[ix] = { __error: e && e.message || 'gagal' }; }
      }
    }
    await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
    return out;
  }

  /* ---- hitung nilai per siswa per mapel ---- */
  function parts(st) {
    var comp = st.components || {};
    var tasks = []; for (var i = 1; i <= 10; i++) tasks.push(num(comp['TUGAS_' + i] && comp['TUGAS_' + i].score));
    var tp = (st.tp || []).map(function (x) { return num(x && x.score); });
    return { tasks: tasks, tp: tp, wwp: num(comp.WWP && comp.WWP.score), asas: num(comp.ASAS && comp.ASAS.score) };
  }
  function evalStudent(st) {
    var p = parts(st), sc = S();
    var murni = sc.raw(p.tasks, p.tp, p.wwp, p.asas);
    var rapor = murni === null ? null : sc.rapor(murni);
    var kosong = p.tasks.filter(function (x) { return x !== null; }).length ? 0 : 1;
    kosong += p.tp.length ? p.tp.filter(function (x) { return x === null; }).length : 1;
    if (p.wwp === null) kosong++;
    if (p.asas === null) kosong++;
    return { murni: murni, rapor: rapor, kosong: kosong, lengkap: murni !== null };
  }

  /* ---- gaya ---- */
  function css() {
    if (document.getElementById('cq-wcl-css')) return;
    var s = document.createElement('style'); s.id = 'cq-wcl-css';
    s.textContent = '.wcl{max-width:1500px;margin:0 auto;color:#203747}.wcl-head{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;flex-wrap:wrap;margin-bottom:12px}'
      + '.wcl-title{font-size:20px;font-weight:800;color:#123f3d}.wcl-sub{font-size:11px;color:#5b6b73;margin-top:3px}'
      + '.wcl-actions{display:flex;gap:8px;flex-wrap:wrap;align-items:center}.wcl select,.wcl button{height:38px;border:1px solid #cfdcdb;border-radius:9px;background:#fff;padding:0 12px;font:inherit;font-size:12px;color:#203747}'
      + '.wcl button{cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-weight:700}.wcl button.pri{background:#146c63;border-color:#146c63;color:#fff}.wcl button:disabled{opacity:.55;cursor:default}'
      + '.wcl-seg{display:inline-flex;border:1px solid #cfdcdb;border-radius:9px;overflow:hidden}.wcl-seg button{border:0;border-radius:0;height:36px}.wcl-seg button[aria-pressed=true],.wcl-seg button[aria-selected=true]{background:#146c63;color:#fff}.wcl-tabs .wcl-seg{display:flex;flex-wrap:wrap;margin-bottom:12px}.wcl-tabs .wcl-seg button{min-height:40px;height:auto;white-space:normal;flex:1;justify-content:center;padding:8px 12px;text-align:center}'
      + '.wcl-card{background:#fff;border:1px solid #d9e4e3;border-radius:13px;padding:12px;margin-bottom:12px}'
      + '.wcl-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}.wcl-kpi>div{background:#f4f8f8;border-radius:10px;padding:10px}.wcl-kpi b{display:block;font-size:20px;color:#123f3d}.wcl-kpi span{font-size:10px;color:#5b6b73}'
      + '.wcl-wrap{overflow:auto;max-height:68vh;border:1px solid #d9e4e3;border-radius:11px}.wcl table{border-collapse:separate;border-spacing:0;font-size:11px;width:max-content;min-width:100%}'
      + '.wcl th,.wcl td{padding:7px 9px;border-bottom:1px solid #e6eeed;border-right:1px solid #eef3f2;text-align:center;white-space:nowrap}.wcl thead th{position:sticky;top:0;background:#eaf4f3;z-index:2;font-weight:800}'
      + '.wcl td.nm,.wcl th.nm{position:sticky;left:0;background:#fff;text-align:left;z-index:1;min-width:170px}.wcl thead th.nm{background:#eaf4f3;z-index:3}'
      + '.wcl th small{display:block;font-weight:500;color:#5b6b73;font-size:9px}.wcl .bad{color:#b3261e;font-weight:800}.wcl .warn{background:#fff6e5;color:#8a5a00}.wcl .ok{color:#146c63;font-weight:700}'
      + '.wcl th.sj{cursor:pointer}.wcl th.sj:hover{background:#dcece9}.wcl-note{font-size:10px;color:#5b6b73;margin-top:8px;line-height:1.5}'
      + '.wcl-miss{display:flex;flex-direction:column;gap:6px}.wcl-miss div{display:flex;justify-content:space-between;gap:10px;background:#fff6e5;border-radius:9px;padding:8px 10px;font-size:11px}'
      + '.wcl-empty{padding:26px;text-align:center;color:#5b6b73}.wcl svg{width:15px;height:15px;flex:none}'
      + '@media(max-width:700px){.wcl-kpi{grid-template-columns:repeat(2,1fr)}.wcl-title{font-size:17px}}';
    document.head.appendChild(s);
  }
  var ICON = {
    xls: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m0 0l-4-4m4 4l4-4M4 20h16"/></svg>',
    print: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9V3h10v6M7 18H5a2 2 0 01-2-2v-5a2 2 0 012-2h14a2 2 0 012 2v5a2 2 0 01-2 2h-2M7 14h10v7H7z"/></svg>'
  };

  /* ---- tampilan ---- */
  async function render(content) {
    if (typeof currentUser === 'undefined' || !currentUser || String(currentUser.role).toLowerCase() !== 'walas') {
      content.textContent = 'Menu ini hanya untuk wali kelas.'; return;
    }
    css();
    var owner = currentUser;
    content.innerHTML = '<div><div class="wcl wcl-tabs"></div><div class="wcl" id="wcl-leger-pane" role="tabpanel"><div class="wcl-card wcl-empty">Memuat leger kelas...</div></div><div id="wcl-tools-pane" role="tabpanel" hidden></div></div>';
    var wrap = content.firstElementChild, tabsEl = wrap.children[0], root = wrap.children[1], toolsPane = wrap.children[2], mode = 'leger';
    var st = { view: 'rapor', detail: null, loads: [], errors: [], classes: [], period: null, sem: null };
    var loadVersion = 0;
    function alive() { return wrap.isConnected && typeof currentUser !== 'undefined' && currentUser === owner && String(currentUser.role).toLowerCase() === 'walas'; }
    function drawTabs() {
      tabsEl.innerHTML = '<div class="wcl-seg" role="tablist" aria-label="Leger dan cek nilai">'
        + [['leger','Leger Kelas'],['tools','Cek Deskripsi & Unduh Mapel Saya']].map(function(x){
          return '<button type="button" role="tab" data-mode="' + x[0] + '" aria-controls="wcl-' + x[0] + '-pane" aria-selected="' + (mode === x[0]) + '">' + x[1] + '</button>';
        }).join('') + '</div>';
      tabsEl.querySelectorAll('[data-mode]').forEach(function(b){
        b.onclick = function(){
          var next = b.getAttribute('data-mode'); if (!alive() || next === mode) return;
          mode = next; root.hidden = mode !== 'leger'; toolsPane.hidden = mode !== 'tools'; drawTabs();
          // Lepaskan host lama agar permintaan cek nilai yang terlambat tidak
          // menimpa Leger Kelas atau sesi tab yang baru.
          toolsPane.innerHTML = '';
          if (mode === 'tools') {
            var host = document.createElement('div'); toolsPane.appendChild(host);
            if (typeof window.renderGuruNilaiToolsEmbedded === 'function') window.renderGuruNilaiToolsEmbedded(host);
            else host.textContent = 'Modul cek nilai belum dimuat. Muat ulang halaman.';
          }
        };
      });
    }
    drawTabs();
    try {
      if (!S()) throw Error('Modul penilaian belum dimuat. Muat ulang halaman.');
      var period = await loadActiveAcademicPeriod();
      if (!alive()) return;
      st.period = { academic_year: period.academic_year };
      st.sem = Number(period.semester_no);
    } catch (e) { if (alive()) root.innerHTML = '<div class="wcl-card wcl-empty">' + esc(e.message || 'Periode belum tersedia.') + '</div>'; return; }

    async function loadAll() {
      if (!alive()) return;
      var version = ++loadVersion;
      function valid() { return alive() && version === loadVersion; }
      try {
      root.innerHTML = '<div class="wcl-card wcl-empty">Memuat nilai seluruh mapel kelas...</div>';
      st.detail = null;
      var per = { academic_year: st.period.academic_year, semester_no: st.sem };
      var boot = await req('homeroom_bootstrap', per);
      if (!valid()) return;
      var asg = boot.assignments || [];
      st.classes = []; st.loads = []; st.errors = [];
      if (!asg.length) { draw(); return; }
      var res = await mapLimit(asg, 3, function (a) { return req('homeroom_load', Object.assign({ assignment_id: a.id }, per)); });
      if (!valid()) return;
      res.forEach(function (r, i) { if (r && !r.__error) st.loads.push(r); else st.errors.push({ a: asg[i], msg: r && r.__error }); });
      draw();
      } catch (e) { if (valid()) fail(e); }
    }

    function model() {
      var byClass = {};
      st.loads.forEach(function (l) {
        var a = l.assignment || {}, k = a.class_id;
        (byClass[k] = byClass[k] || { name: a.class_name || 'Kelas', loads: [] }).loads.push(l);
      });
      return Object.keys(byClass).map(function (k) {
        var c = byClass[k];
        c.loads.sort(function (x, y) { return (x.assignment.subject_sort_order || 9999) - (y.assignment.subject_sort_order || 9999) || String(x.assignment.subject_name).localeCompare(String(y.assignment.subject_name), 'id'); });
        var roster = {};
        c.loads.forEach(function (l, j) {
          (l.students || []).forEach(function (s) {
            var id = s.id || s.student_id || s.name;
            var r = roster[id] = roster[id] || { name: s.name || '', nis: s.nis || '', by: {} };
            r.by[j] = evalStudent(s);
          });
        });
        c.students = Object.keys(roster).map(function (k2) { return roster[k2]; }).sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'id'); });
        c.subjects = c.loads.map(function (l, j) {
          var done = 0; c.students.forEach(function (s) { if (s.by[j] && s.by[j].lengkap) done++; });
          return { name: l.assignment.subject_name || 'Mapel', guru: l.assignment.teacher_name || '', done: done, total: c.students.length };
        });
        return c;
      });
    }

    function cell(e, view) {
      if (!e) return '<td class="warn">' + (view === 'lengkap' ? 'Belum tersedia' : '\u2014') + '</td>';
      if (view === 'lengkap') return e.lengkap ? '<td class="ok">Lengkap</td>' : '<td class="warn">' + e.kosong + ' kosong</td>';
      var v = view === 'murni' ? e.murni : e.rapor;
      if (v === null) return '<td class="warn">\u2014</td>';
      return '<td class="' + (view === 'murni' && v < 75 ? 'bad' : '') + '">' + fmt(v) + '</td>';
    }

    function draw() {
      if (!alive()) return;
      var models = model();
      if (!models.length && !st.errors.length) {
        root.innerHTML = head(null) + '<div class="wcl-card wcl-empty">Belum ada kelas yang Anda walikan pada periode ini, atau belum ada mapel yang ditugaskan ke kelas Anda. Hubungi admin bila ini tidak sesuai.</div>';
        bind(); return;
      }
      var html = head(models);
      models.forEach(function (c) {
        var lengkapMapel = c.subjects.filter(function (s) { return s.total && s.done === s.total; }).length;
        var belum = c.students.filter(function (s) { return c.subjects.some(function (_, j) { return !s.by[j] || !s.by[j].lengkap; }); }).length;
        html += '<div class="wcl-card"><div class="wcl-title" style="font-size:15px">Kelas ' + esc(c.name) + '</div>'
          + '<div class="wcl-kpi" style="margin-top:8px"><div><b>' + c.students.length + '</b><span>Siswa</span></div><div><b>' + c.subjects.length + '</b><span>Mapel</span></div>'
          + '<div><b>' + lengkapMapel + '/' + c.subjects.length + '</b><span>Mapel lengkap</span></div><div><b class="' + (belum ? 'bad' : 'ok') + '">' + belum + '</b><span>Siswa belum lengkap</span></div></div></div>';
        var miss = c.subjects.filter(function (s) { return s.done < s.total; });
        if (miss.length) {
          html += '<div class="wcl-card"><div class="wcl-title" style="font-size:13px;margin-bottom:8px">Perlu dilengkapi guru</div><div class="wcl-miss">'
            + miss.map(function (s) { return '<div><span>' + esc(s.name) + (s.guru ? ' \u00b7 ' + esc(s.guru) : '') + '</span><b>' + (s.total - s.done) + ' siswa belum lengkap</b></div>'; }).join('') + '</div></div>';
        }
        html += '<div class="wcl-wrap"><table><thead><tr><th class="nm">Nama Siswa</th>'
          + c.subjects.map(function (s, j) { return '<th class="sj" data-sj="' + esc(c.name) + '|' + j + '">' + esc(s.name) + '<small>' + s.done + '/' + s.total + '</small></th>'; }).join('')
          + '</tr></thead><tbody>'
          + c.students.map(function (s) { return '<tr><td class="nm">' + esc(s.name) + '</td>' + c.subjects.map(function (_, j) { return cell(s.by[j], st.view); }).join('') + '</tr>'; }).join('')
          + '</tbody></table></div>';
        if (st.detail && st.detail.cls === c.name) html += detail(c, st.detail.j);
      });
      if (st.errors.length) html += '<div class="wcl-card"><div class="wcl-note">Sebagian mapel gagal dimuat: ' + st.errors.map(function (e) { return esc((e.a && e.a.subject_name) || '?'); }).join(', ') + '. Klik Muat Ulang. Angka kelengkapan di atas belum mencakup mapel tersebut.</div></div>';
      html += '<div class="wcl-note">Nilai Murni dihitung dari komponen yang diinput guru (Tugas 10%, TP 30%, WWP 20%, ASAS 40%). Nilai Rapor adalah hasil pembulatan sesuai aturan sekolah. Murni di bawah 75 ditandai merah. Klik judul mapel untuk melihat rincian.</div>';
      root.innerHTML = html; bind();
    }

    function detail(c, j) {
      var l = c.loads[j], tpn = (l.components && l.components.tp || []).length;
      var tn = Math.min(10, Math.max(1, tpn, S().highestTask ? S().highestTask(c.loads[j].students.map(function (s) { return parts(s).tasks; })) : 1));
      var h = '<tr><th class="nm">Nama Siswa</th>';
      for (var i = 1; i <= tn; i++) h += '<th>T' + i + '</th>';
      for (i = 1; i <= tpn; i++) { var tp = l.components.tp[i - 1]; h += '<th title="' + esc(tp.description || tp.topic || '') + '">' + esc(tp.code || ('TP' + i)) + '</th>'; }
      h += '<th>WWP</th><th>ASAS</th><th>Murni</th><th>Rapor</th></tr>';
      var rows = (l.students || []).map(function (s) {
        var p = parts(s), e = evalStudent(s), r = '<tr><td class="nm">' + esc(s.name) + '</td>';
        for (var a = 0; a < tn; a++) r += '<td>' + fmt(p.tasks[a]) + '</td>';
        for (a = 0; a < tpn; a++) r += '<td>' + fmt(p.tp[a]) + '</td>';
        return r + '<td>' + fmt(p.wwp) + '</td><td>' + fmt(p.asas) + '</td><td>' + fmt(e.murni) + '</td><td><b>' + fmt(e.rapor) + '</b></td></tr>';
      }).join('');
      return '<div class="wcl-card" style="margin-top:12px">' + (!tpn ? '<div class="wcl-note">Belum ada TP aktif untuk mapel ini.</div>' : '') + '<div class="wcl-title" style="font-size:14px;margin-bottom:8px">Rincian ' + esc(l.assignment.subject_name) + ' \u00b7 ' + esc(l.assignment.teacher_name || '') + '</div><div class="wcl-wrap"><table><thead>' + h + '</thead><tbody>' + rows + '</tbody></table></div></div>';
    }

    function head(models) {
      return '<div class="wcl-head"><div><div class="wcl-title">Leger Kelas</div><div class="wcl-sub">' + esc(st.period.academic_year) + ' \u00b7 Semester ' + st.sem + ' \u00b7 Hanya lihat</div></div>'
        + '<div class="wcl-actions"><select data-sem aria-label="Semester"><option value="1"' + (st.sem === 1 ? ' selected' : '') + '>Semester 1</option><option value="2"' + (st.sem === 2 ? ' selected' : '') + '>Semester 2</option></select>'
        + '<div class="wcl-seg" role="group" aria-label="Tampilan">'
        + [['rapor', 'Nilai Rapor'], ['murni', 'Nilai Murni'], ['lengkap', 'Kelengkapan']].map(function (x) { return '<button type="button" data-view="' + x[0] + '" aria-pressed="' + (st.view === x[0]) + '">' + x[1] + '</button>'; }).join('')
        + '</div><button type="button" data-reload>Muat Ulang</button>'
        + '<button type="button" data-xls ' + (models && models.length && !st.errors.length ? '' : 'disabled') + '>' + ICON.xls + 'Excel</button>'
        + '<button type="button" class="pri" data-print>' + ICON.print + 'Cetak Rapor</button></div></div>';
    }

    function bind() {
      root.querySelectorAll('[data-view]').forEach(function (b) { b.onclick = function () { st.view = b.getAttribute('data-view'); draw(); }; });
      var sem = root.querySelector('[data-sem]'); if (sem) sem.onchange = function () { st.sem = Number(sem.value); st.detail = null; loadAll().catch(fail); };
      var rl = root.querySelector('[data-reload]'); if (rl) rl.onclick = function () { loadAll().catch(fail); };
      root.querySelectorAll('[data-sj]').forEach(function (th) {
        th.onclick = function () {
          var p = th.getAttribute('data-sj').split('|'), cls = p[0], j = Number(p[1]);
          st.detail = (st.detail && st.detail.cls === cls && st.detail.j === j) ? null : { cls: cls, j: j }; draw();
        };
      });
      var x = root.querySelector('[data-xls]');
      if (x) x.onclick = async function () {
        var G = window.__cqGuruNilaiTools, L = window.CQ_LEGGER;
        if (!G || !L) { alert('Modul Excel belum dimuat. Muat ulang halaman.'); return; }
        x.disabled = true;
        try { await L.download('Legger_Kelas_' + String(st.period.academic_year).replace('/', '-') + '_Semester_' + st.sem + '.xlsx', G.leggerModels(st.loads)); }
        catch (e) { alert(e.message || 'Excel gagal dibuat.'); }
        x.disabled = false;
      };
      var pr = root.querySelector('[data-print]');
      if (pr) pr.onclick = function () {
        if (typeof setActiveModule === 'function') { setActiveModule('rapor'); return; }
        var nodes = document.querySelectorAll('nav a, nav button, aside a, aside button, .sidebar a, .sidebar button, [data-module], .nav-item');
        for (var i = 0; i < nodes.length; i++) { if ((nodes[i].textContent || '').trim() === 'Cetak Rapor') { nodes[i].click(); return; } }
        alert('Buka menu Cetak Rapor di sidebar.');
      };
    }

    function fail(e) { if (!alive()) return; root.innerHTML = head(null) + '<div class="wcl-card wcl-empty">' + esc(e && e.message || 'Leger gagal dimuat.') + '</div>'; bind(); }
    loadAll().catch(fail);
  }
  window.renderWalasClassLeger = render;

})();
