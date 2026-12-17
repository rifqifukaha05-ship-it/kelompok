/* ===== My Laundry - Super Admin ===== */
(function () {
  'use strict';

  var KEY = 'mylaundry.super.v1';
  var SESS = 'mylaundry.super.session';
  var PAGE = 6;
  var VIEWS = ['home', 'admin', 'data', 'maintenance'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  /* ---------- Util ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function rp(n) { return 'Rp ' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function p2(n) { return String(n).padStart(2, '0'); }
  function fmt(ts) { var d = new Date(ts); return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear() + ', ' + p2(d.getHours()) + ':' + p2(d.getMinutes()); }
  function ico(id) { return '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function nextId(list) { return list.reduce(function (m, x) { return Math.max(m, x.id); }, 0) + 1; }

  var toastTimer;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ---------- Data ---------- */
  function seed() {
    return {
      admins: [
        { id: 1, nama: 'Adi', email: 'adi@mail.com', role: 'Admin', status: 'Aktif', pesanan: 0, pengguna: 0, pendapatan: 0 },
        { id: 2, nama: 'Laundry Bersih Jaya', email: 'bersihjaya@mail.com', role: 'Mitra', status: 'Aktif', pesanan: 128, pengguna: 46, pendapatan: 4250000 },
        { id: 3, nama: 'Cuci Kilat Banyuwangi', email: 'cucikilat@mail.com', role: 'Mitra', status: 'Aktif', pesanan: 96, pengguna: 38, pendapatan: 3120000 },
        { id: 4, nama: 'Wangi Laundry', email: 'wangi@mail.com', role: 'Mitra', status: 'Aktif', pesanan: 74, pengguna: 29, pendapatan: 2480000 },
        { id: 5, nama: 'Laundry Kampus', email: 'kampus@mail.com', role: 'Mitra', status: 'Nonaktif', pesanan: 31, pengguna: 17, pendapatan: 985000 },
        { id: 6, nama: 'Siti Rahma', email: 'siti@mail.com', role: 'Admin', status: 'Aktif', pesanan: 0, pengguna: 0, pendapatan: 0 }
      ],
      data: [
        { id: 1, nama: 'Laundry Bersih Jaya', hp: '0812 3456 7890', alamat: 'Jl. Raya Kampus No. 12', status: 'Aktif' },
        { id: 2, nama: 'Cuci Kilat Banyuwangi', hp: '0857 1122 3344', alamat: 'Jl. Pahlawan No. 5', status: 'Aktif' },
        { id: 3, nama: 'Wangi Laundry', hp: '0821 9988 7766', alamat: 'Jl. Melati No. 21', status: 'Aktif' }
      ],
      settings: { masukan: 10, lastUpdate: Date.now() - 3 * 86400000, version: '1.0.0', maintenanceMode: false, registrasi: true, minPass: 6 }
    };
  }
  function load() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY));
      if (v && Array.isArray(v.admins) && Array.isArray(v.data) && v.settings) return v;
    } catch (e) { /* abaikan */ }
    return seed();
  }
  function persist() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { /* abaikan */ } }
  var db = load();
  persist();
  var state = { pageAdmin: 1, editId: null };

  /* ---------- Sesi (login lewat portal) ---------- */
  function isLogged() { var u = Auth.current(); return !!u && u.role === 'superadmin'; }
  function logout() { Auth.logout(); }

  /* ---------- Routing ---------- */
  function route() {
    var logged = isLogged();
    $('#viewLogin').classList.toggle('hidden', logged);
    $('#shell').classList.toggle('hidden', !logged);
    if (!logged) return;
    var v = location.hash.slice(1);
    if (VIEWS.indexOf(v) < 0) v = 'home';
    $$('.view').forEach(function (s) { s.classList.toggle('active', s.dataset.view === v); });
    $$('[data-nav]').forEach(function (a) { a.classList.toggle('active', a.dataset.nav === v); if (a.dataset.nav === v) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.body.classList.remove('nav-open');
    renderView(v);
    window.scrollTo(0, 0);
  }
  function renderView(v) {
    if (v === 'home') renderHome();
    else if (v === 'admin') renderAdmin();
    else if (v === 'data') renderData();
    else if (v === 'maintenance') $('#mWaktu').textContent = fmt(db.settings.lastUpdate);
  }
  window.addEventListener('hashchange', route);

  /* ---------- Tabel ---------- */
  function table(cols, rows, emptyMsg) {
    var head = cols.map(function (c) { return '<th class="' + (c.cls || '') + '">' + c.label + '</th>'; }).join('');
    var body = rows.length ? rows.map(function (r) {
      return '<tr>' + r.map(function (cell, i) {
        return '<td class="' + (cols[i].cls || '') + '" data-label="' + esc(cols[i].label) + '">' + cell + '</td>';
      }).join('') + '</tr>';
    }).join('') : '<tr><td class="empty-row" colspan="' + cols.length + '">' + emptyMsg + '</td></tr>';
    return '<div class="tbl-wrap"><table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function actions(kind, id) {
    return '<button class="icon-btn" data-edit="' + kind + '" data-id="' + id + '" aria-label="Ubah">' + ico('i-edit') + '</button>' +
           '<button class="icon-btn danger" data-del="' + kind + '" data-id="' + id + '" aria-label="Hapus">' + ico('i-trash') + '</button>';
  }
  function statusPill(s) { return '<span class="pill' + (s === 'Aktif' ? '' : ' off') + '">' + esc(s) + '</span>'; }

  /* ---------- Home ---------- */
  function mitraList() { return db.admins.filter(function (a) { return a.role === 'Mitra'; }); }
  function renderHome() {
    var m = mitraList();
    var pengguna = m.reduce(function (s, a) { return s + (a.pengguna || 0); }, 0);
    $('#stats').innerHTML =
      '<div class="stat-card"><small>Data Mitra</small><b>' + m.length + '</b></div>' +
      '<div class="stat-card"><small>Data Pengguna</small><b>' + pengguna + '</b></div>' +
      '<div class="stat-card"><small>Masukan</small><b>' + db.settings.masukan + '</b></div>';
    $('#tblHome').innerHTML = table(
      [{ label: 'NO', cls: 'col-no' }, { label: 'Nama Mitra' }, { label: 'Jumlah Pesanan' }, { label: 'Jumlah Pengguna' }, { label: 'Pendapatan' }],
      m.map(function (a, i) { return [i + 1, esc(a.nama), a.pesanan || 0, a.pengguna || 0, rp(a.pendapatan)]; }),
      'Belum ada data mitra.');
  }

  /* ---------- Kelola admin ---------- */
  function renderAdmin() {
    var pages = Math.max(1, Math.ceil(db.admins.length / PAGE));
    if (state.pageAdmin > pages) state.pageAdmin = pages;
    var start = (state.pageAdmin - 1) * PAGE;
    var rows = db.admins.slice(start, start + PAGE).map(function (a, i) {
      return [start + i + 1, esc(a.nama), esc(a.email), '<span class="pill role">' + esc(a.role) + '</span>', statusPill(a.status), actions('admin', a.id)];
    });
    $('#tblAdmin').innerHTML = table(
      [{ label: 'No', cls: 'col-no' }, { label: 'Nama' }, { label: 'Email' }, { label: 'Role' }, { label: 'Status' }, { label: 'Aktif', cls: 'col-aksi' }],
      rows, 'Belum ada akun.');
    $('#pagerAdmin').innerHTML =
      '<button data-page="-1" aria-label="Halaman sebelumnya"' + (state.pageAdmin <= 1 ? ' disabled' : '') + '>' + ico('i-left') + '</button>' +
      '<span class="pg" aria-live="polite">' + state.pageAdmin + '</span>' +
      '<button data-page="1" aria-label="Halaman berikutnya"' + (state.pageAdmin >= pages ? ' disabled' : '') + '>' + ico('i-right') + '</button>';
  }

  /* ---------- Kelola data sistem ---------- */
  function renderData() {
    $('#tblData').innerHTML = table(
      [{ label: 'No', cls: 'col-no' }, { label: 'Nama Data' }, { label: 'No HP' }, { label: 'Alamat' }, { label: 'Status' }, { label: 'Aksi', cls: 'col-aksi' }],
      db.data.map(function (d, i) { return [i + 1, esc(d.nama), esc(d.hp), esc(d.alamat), statusPill(d.status), actions('data', d.id)]; }),
      'Belum ada data. Klik "Tambahkan Data" untuk mulai.');
  }

  /* ---------- Modal ---------- */
  var lastFocus = null;
  var submitFn = null;
  function openModal(title, html, onSubmit) {
    lastFocus = document.activeElement;
    submitFn = onSubmit || null;
    $('#dlgTitle').textContent = title;
    $('#dlgBody').innerHTML = html;
    $('#modal').classList.remove('hidden');
    document.body.classList.add('modal-open');
    var f = $('#dlgBody').querySelector('input:not([type=checkbox]),select,textarea,button');
    if (f) f.focus();
  }
  function closeModal() {
    $('#modal').classList.add('hidden');
    document.body.classList.remove('modal-open');
    $('#dlgBody').innerHTML = ''; submitFn = null;
    clearInterval(progressTimer);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  function field(id, label, type, val, extra) {
    return '<div class="f-row"><label for="' + id + '">' + label + '</label><input id="' + id + '" type="' + type + '" value="' + esc(val) + '" ' + (extra || '') + '></div>';
  }
  function select(id, label, opts, val) {
    return '<div class="f-row"><label for="' + id + '">' + label + '</label><select id="' + id + '">' + opts.map(function (o) {
      return '<option' + (o === val ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select></div>';
  }
  function actionsRow(okLabel) {
    return '<p class="dlg-err" id="dlgErr" role="alert"></p><div class="dlg-actions"><button type="button" class="b b-sec" data-act="close">Batal</button><button type="submit" class="b b-pri">' + okLabel + '</button></div>';
  }
  function dlgErr(msg) { $('#dlgErr').textContent = msg; }
  function confirmBox(title, msg, okLabel, danger, onOk) {
    openModal(title, '<form id="dlgForm"><p>' + msg + '</p><div class="dlg-actions"><button type="button" class="b b-sec" data-act="close">Batal</button><button type="submit" class="b ' + (danger ? 'b-danger' : 'b-pri') + '">' + okLabel + '</button></div></form>', onOk);
  }
  function infoBox(title, html) {
    openModal(title, html + '<div class="dlg-actions"><button type="button" class="b b-pri" data-act="close">Tutup</button></div>');
  }

  /* --- Form admin --- */
  function adminForm(a) {
    var isNew = !a; a = a || { nama: '', email: '', role: 'Admin', status: 'Aktif', pesanan: 0, pengguna: 0, pendapatan: 0 };
    state.editId = isNew ? null : a.id;
    openModal(isNew ? 'Tambah Akun' : 'Ubah Akun',
      '<form id="dlgForm" novalidate>' +
      field('fNama', 'Nama', 'text', a.nama, 'autocomplete="off"') +
      field('fEmail', 'Email', 'email', a.email, 'autocomplete="off"') +
      '<div class="f-two">' + select('fRole', 'Role', ['Admin', 'Mitra'], a.role) + select('fStatus', 'Status', ['Aktif', 'Nonaktif'], a.status) + '</div>' +
      '<div id="mitraFields" class="' + (a.role === 'Mitra' ? '' : 'hidden') + '">' +
      '<div class="f-two">' + field('fPesanan', 'Jumlah Pesanan', 'number', a.pesanan, 'min="0"') + field('fPengguna', 'Jumlah Pengguna', 'number', a.pengguna, 'min="0"') + '</div>' +
      field('fPendapatan', 'Pendapatan (Rp)', 'number', a.pendapatan, 'min="0"') + '</div>' +
      actionsRow('Simpan') + '</form>',
      function () {
        var nama = $('#fNama').value.trim(), email = $('#fEmail').value.trim().toLowerCase();
        if (!nama) return dlgErr('Nama wajib diisi.');
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return dlgErr('Format email tidak valid.');
        if (db.admins.some(function (x) { return x.email === email && x.id !== state.editId; })) return dlgErr('Email sudah dipakai akun lain.');
        var role = $('#fRole').value, mit = role === 'Mitra';
        function num(id) { return Math.max(0, parseInt($(id).value, 10) || 0); }
        var rec = { nama: nama, email: email, role: role, status: $('#fStatus').value,
          pesanan: mit ? num('#fPesanan') : 0, pengguna: mit ? num('#fPengguna') : 0, pendapatan: mit ? num('#fPendapatan') : 0 };
        if (state.editId) Object.assign(db.admins.filter(function (x) { return x.id === state.editId; })[0], rec);
        else db.admins.push(Object.assign({ id: nextId(db.admins) }, rec));
        persist(); closeModal(); renderAdmin(); toast(state.editId ? 'Akun diperbarui' : 'Akun ditambahkan');
      });
  }

  /* --- Form data sistem --- */
  function dataForm(d) {
    var isNew = !d; d = d || { nama: '', hp: '', alamat: '', status: 'Aktif' };
    state.editId = isNew ? null : d.id;
    openModal(isNew ? 'Tambahkan Data' : 'Ubah Data',
      '<form id="dlgForm" novalidate>' +
      field('dNama', 'Nama Data', 'text', d.nama, 'autocomplete="off"') +
      field('dHp', 'No HP', 'tel', d.hp, 'inputmode="tel" autocomplete="off"') +
      '<div class="f-row"><label for="dAlamat">Alamat</label><textarea id="dAlamat" rows="2">' + esc(d.alamat) + '</textarea></div>' +
      select('dStatus', 'Status', ['Aktif', 'Nonaktif'], d.status) +
      actionsRow('Simpan') + '</form>',
      function () {
        var nama = $('#dNama').value.trim(), hp = $('#dHp').value.trim(), alamat = $('#dAlamat').value.trim();
        if (!nama) return dlgErr('Nama data wajib diisi.');
        if (hp && !/^[0-9+\-\s]{6,20}$/.test(hp)) return dlgErr('No HP hanya boleh angka, spasi, + atau -.');
        var rec = { nama: nama, hp: hp, alamat: alamat, status: $('#dStatus').value };
        if (state.editId) Object.assign(db.data.filter(function (x) { return x.id === state.editId; })[0], rec);
        else db.data.push(Object.assign({ id: nextId(db.data) }, rec));
        persist(); closeModal(); renderData(); toast(state.editId ? 'Data diperbarui' : 'Data ditambahkan');
      });
  }

  function deleteItem(kind, id) {
    var list = kind === 'admin' ? db.admins : db.data;
    var item = list.filter(function (x) { return x.id === id; })[0];
    if (!item) return;
    confirmBox('Hapus ' + (kind === 'admin' ? 'Akun' : 'Data'), 'Yakin ingin menghapus <b>' + esc(item.nama) + '</b>? Tindakan ini tidak bisa dibatalkan.', 'Hapus', true, function () {
      var i = list.indexOf(item); list.splice(i, 1);
      persist(); closeModal();
      if (kind === 'admin') renderAdmin(); else renderData();
      toast('Berhasil dihapus');
    });
  }

  /* ---------- Maintenance ---------- */
  var progressTimer;
  function bumpVersion(v) { var p = String(v).split('.').map(Number); p[2] = (p[2] || 0) + 1; return p.join('.'); }

  function maintenance(kind) {
    var s = db.settings;
    if (kind === 'waktu') {
      infoBox('Waktu Update', '<ul class="mini-list"><li><span>Update terakhir</span><b>' + fmt(s.lastUpdate) + '</b></li><li><span>Versi sistem</span><b>' + esc(s.version) + '</b></li></ul>');
    } else if (kind === 'update') {
      confirmBox('Update Sistem', 'Perbarui seluruh website ke versi terbaru?<br><span class="note">Ini simulasi tampilan; belum terhubung ke server.</span>', 'Mulai Update', false, function () {
        openModal('Memperbarui sistem…', '<div class="bar"><i id="barFill"></i></div><p class="note" id="barTxt">0%</p>');
        var pct = 0;
        progressTimer = setInterval(function () {
          pct = Math.min(100, pct + 10 + Math.random() * 12);
          $('#barFill').style.width = pct + '%'; $('#barTxt').textContent = Math.round(pct) + '%';
          if (pct >= 100) {
            clearInterval(progressTimer);
            s.lastUpdate = Date.now(); s.version = bumpVersion(s.version); persist();
            setTimeout(function () { closeModal(); $('#mWaktu').textContent = fmt(s.lastUpdate); toast('Sistem diperbarui ke v' + s.version); }, 300);
          }
        }, 250);
      });
    } else if (kind === 'akun') {
      var bad = db.admins.filter(function (a) { return a.status !== 'Aktif'; });
      infoBox('Akun Bermasalah', bad.length ? '<ul class="mini-list">' + bad.map(function (a) {
        return '<li><span>' + esc(a.nama) + '<small>' + esc(a.email) + ' · ' + esc(a.role) + ' · ' + esc(a.status) + '</small></span><button class="b b-pri b-sm" data-activate="' + a.id + '">Aktifkan</button></li>';
      }).join('') + '</ul>' : '<p>Tidak ada akun bermasalah. Semua akun aktif.</p>');
    } else if (kind === 'peraturan') {
      openModal('Peraturan',
        '<form id="dlgForm" novalidate>' +
        '<label class="f-check"><input type="checkbox" id="pMaint"' + (s.maintenanceMode ? ' checked' : '') + '> Mode pemeliharaan (nonaktifkan akses pengguna)</label>' +
        '<label class="f-check"><input type="checkbox" id="pReg"' + (s.registrasi ? ' checked' : '') + '> Izinkan registrasi akun admin baru</label>' +
        '<div class="f-row" style="margin-top:14px"><label for="pMin">Panjang password minimum</label><input id="pMin" type="number" min="4" max="32" value="' + s.minPass + '"></div>' +
        '<p class="note">Pengaturan ini tersimpan, tetapi baru berpengaruh setelah dihubungkan ke sistem utama.</p>' +
        actionsRow('Simpan') + '</form>',
        function () {
          var min = parseInt($('#pMin').value, 10);
          if (isNaN(min) || min < 4 || min > 32) return dlgErr('Panjang password antara 4 dan 32.');
          s.maintenanceMode = $('#pMaint').checked; s.registrasi = $('#pReg').checked; s.minPass = min;
          persist(); closeModal(); toast('Peraturan disimpan');
        });
    } else if (kind === 'restart') {
      confirmBox('Restart Service', 'Restart layanan sistem sekarang?<br><span class="note">Ini simulasi tampilan; belum terhubung ke server.</span>', 'Restart', true, function () {
        openModal('Merestart…', '<div class="spin"></div><p class="note" style="text-align:center">Mohon tunggu</p>');
        setTimeout(function () { closeModal(); toast('Service berhasil direstart'); }, 2000);
      });
    } else if (kind === 'cek') {
      var checks = [];
      var okStore = true;
      try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); } catch (e) { okStore = false; }
      var bytes = 0; try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); bytes += k.length + (localStorage.getItem(k) || '').length; } } catch (e) { /* abaikan */ }
      var badEmail = db.admins.filter(function (a) { return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email); }).length;
      var inactive = db.admins.filter(function (a) { return a.status !== 'Aktif'; }).length;
      checks.push(['Penyimpanan data', okStore, okStore ? 'Normal' : 'Tidak bisa menulis']);
      checks.push(['Koneksi internet', navigator.onLine, navigator.onLine ? 'Terhubung' : 'Offline']);
      checks.push(['Integritas data akun', badEmail === 0, badEmail === 0 ? db.admins.length + ' akun valid' : badEmail + ' email tidak valid']);
      checks.push(['Akun nonaktif', inactive === 0, inactive === 0 ? 'Tidak ada' : inactive + ' akun']);
      checks.push(['Ukuran data lokal', bytes < 4000000, (bytes / 1024).toFixed(1) + ' KB']);
      var allOk = checks.every(function (c) { return c[1]; });
      infoBox('Kondisi Sistem', '<ul class="chk">' + checks.map(function (c) {
        return '<li><span>' + c[0] + '</span><span class="' + (c[1] ? 'ok' : 'bad') + '">' + (c[1] ? '✓ ' : '✗ ') + esc(c[2]) + '</span></li>'; }).join('') + '</ul>' +
        '<p><b>' + (allOk ? 'Semua pemeriksaan normal.' : 'Ada yang perlu diperiksa.') + '</b></p>');
    }
  }

  /* ---------- Event ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target, el;
    if ((el = t.closest('[data-act]'))) {
      var a = el.dataset.act;
      if (a === 'logout') logout();
      else if (a === 'close') closeModal();
      else if (a === 'add-admin') adminForm();
      else if (a === 'add-data') dataForm();
      return;
    }
    if ((el = t.closest('[data-edit]'))) {
      var id = +el.dataset.id;
      if (el.dataset.edit === 'admin') adminForm(db.admins.filter(function (x) { return x.id === id; })[0]);
      else dataForm(db.data.filter(function (x) { return x.id === id; })[0]);
      return;
    }
    if ((el = t.closest('[data-del]'))) { deleteItem(el.dataset.del, +el.dataset.id); return; }
    if ((el = t.closest('[data-page]'))) { state.pageAdmin += +el.dataset.page; renderAdmin(); return; }
    if ((el = t.closest('[data-m]'))) { maintenance(el.dataset.m); return; }
    if ((el = t.closest('[data-activate]'))) {
      var acc = db.admins.filter(function (x) { return x.id === +el.dataset.activate; })[0];
      if (acc) { acc.status = 'Aktif'; persist(); toast(acc.nama + ' diaktifkan'); maintenance('akun'); }
      return;
    }
    if (t.closest('#btnMenu')) { document.body.classList.add('nav-open'); return; }
    if (t === $('#scrim')) { document.body.classList.remove('nav-open'); return; }
    if (t === $('#modal')) { closeModal(); return; }
  });
  document.addEventListener('submit', function (e) {
    if (e.target.id === 'dlgForm') { e.preventDefault(); if (submitFn) submitFn(); }
  });
  document.addEventListener('change', function (e) {
    if (e.target.id === 'fRole') $('#mitraFields').classList.toggle('hidden', e.target.value !== 'Mitra');
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!$('#modal').classList.contains('hidden')) closeModal();
      else document.body.classList.remove('nav-open');
    }
  });

  /* ---------- Mulai ---------- */
  route();
})();
