/* ===== My Laundry - bagian admin ===== */
(function () {
  'use strict';

  var USER_STORE_KEY = 'mylaundry.orders.v1';
  var ADMIN_ORDERS_KEY = 'mylaundry.admin.orders.v1';
  var NAV_SCREENS = ['dashboard', 'pesanan', 'laundry', 'riwayat'];

  var SERVICE_MAP = {
    paket: 'Paket lengkap',
    cuci: 'Cuci + Setrika',
    setrika: 'Setrika saja'
  };

  var STEP_NAMES = ['Dicuci', 'Dikeringkan', 'Disetrika', 'Siap Dikemas'];

  /* ---------- Util ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function rp(n) { return 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function pad(n) { return String(n).padStart(4, '0'); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function formatWaktu(ts) {
    var d = new Date(ts);
    var bln = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    var hh = String(d.getHours()).padStart(2, '0');
    var mm = String(d.getMinutes()).padStart(2, '0');
    return d.getDate() + ' ' + bln[d.getMonth()] + ' ' + d.getFullYear() + ', ' + hh + '.' + mm;
  }
  function nowJam() {
    var d = new Date();
    return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0');
  }

  /* ---------- Data & Sinkronisasi ---------- */
  function defaultSeeds() {
    var base = Date.now() - 3600 * 1000 * 5;
    return [
      { id: 1, customer: 'Nama Customer', phone: '0823 2547 7450', layananNama: 'Cuci Kering', kg: 3, total: 30000, catatan: '-', createdAt: base + 3600000, status: 'menunggu', steps: [null, null, null, null], noteStatus: '' },
      { id: 2, customer: 'Nama Customer', phone: '0812 8890 1122', layananNama: 'Setrika', kg: 2, total: 20000, catatan: 'Pisahkan baju putih', createdAt: base + 2400000, status: 'diproses', steps: ['10.45', '11.20', null, null], noteStatus: '' },
      { id: 3, customer: 'Nama Customer', phone: '0857 3341 9087', layananNama: 'Cuci + Setrika', kg: 5, total: 55000, catatan: '-', createdAt: base + 1800000, status: 'menunggu', steps: [null, null, null, null], noteStatus: '' },
      { id: 4, customer: 'Nama Customer', phone: '0821 4455 6677', layananNama: 'Cuci Kering', kg: 4, total: 45000, catatan: '-', createdAt: base + 900000, status: 'diproses', steps: ['09.15', null, null, null], noteStatus: '' },
      { id: 5, customer: 'Nama Customer', phone: '0813 7788 9900', layananNama: 'Setrika', kg: 4, total: 40000, catatan: '-', createdAt: base, status: 'selesai', steps: ['08.15', '08.50', '09.20', '09.40'], noteStatus: 'Sudah rapi dan wangi' }
    ];
  }

  function loadAdminOrders() {
    var list = [];
    try { list = JSON.parse(localStorage.getItem(ADMIN_ORDERS_KEY)) || []; } catch (e) { list = []; }
    if (!list.length) list = defaultSeeds();

    try {
      var userOrders = JSON.parse(localStorage.getItem(USER_STORE_KEY)) || [];
      userOrders.forEach(function (uo) {
        var exists = list.some(function (ao) { return ao.userOrderId === uo.id; });
        if (!exists) {
          var nextId = list.length ? Math.max.apply(null, list.map(function (x) { return x.id; })) + 1 : 1;
          list.unshift({
            id: nextId,
            userOrderId: uo.id,
            customer: 'Pelanggan #' + pad(uo.id),
            phone: '0823 2547 7450',
            layananNama: SERVICE_MAP[uo.layanan] || 'Paket lengkap',
            kg: uo.kg,
            total: uo.total,
            catatan: (uo.catatan && uo.catatan.trim()) ? uo.catatan : '-',
            createdAt: uo.createdAt || Date.now(),
            status: uo.stage >= 3 ? 'selesai' : 'menunggu',
            steps: [null, null, null, null],
            noteStatus: ''
          });
        }
      });
    } catch (e) { /* abaikan */ }

    saveAdminOrders(list);
    return list;
  }

  function saveAdminOrders(list) {
    try { localStorage.setItem(ADMIN_ORDERS_KEY, JSON.stringify(list)); } catch (e) { /* abaikan */ }
  }

  function syncToUserOrder(order) {
    if (!order.userOrderId) return;
    try {
      var uList = JSON.parse(localStorage.getItem(USER_STORE_KEY)) || [];
      uList.forEach(function (u) {
        if (u.id === order.userOrderId) {
          if (order.status === 'selesai') u.stage = 3;
          else if (order.status === 'siap') u.stage = 2;
          else if (order.status === 'diproses') u.stage = 1;
          else u.stage = 0;
        }
      });
      localStorage.setItem(USER_STORE_KEY, JSON.stringify(uList));
    } catch (e) { /* abaikan */ }
  }

  var state = {
    admin: (function () { var u = Auth.current(); return u ? { username: u.username, name: u.name } : null; })(),
    orders: loadAdminOrders(),
    selectedId: null,
    history: [],
    current: null
  };

  function currentOrder() {
    return state.orders.filter(function (o) { return o.id === state.selectedId; })[0] || state.orders[0];
  }

  /* ---------- Navigasi Layar ---------- */
  function show(name, opts) {
    opts = opts || {};
    if (!opts.back && state.current && state.current !== name && !opts.replace) state.history.push(state.current);
    if (opts.reset) state.history = [];
    state.current = name;

    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.dataset.screen === name); });

    var authScreens = ['loading', 'login', 'register'];
    var hasNav = authScreens.indexOf(name) === -1;
    document.body.classList.toggle('has-nav', hasNav);
    $('#nav').classList.toggle('hidden', !hasNav);

    var navMap = {
      dashboard: 'dashboard',
      pesanan: 'pesanan',
      detail: 'pesanan',
      konfirmasi: 'pesanan',
      laundry: 'laundry',
      proses: 'laundry',
      ubahStatus: 'riwayat',
      riwayat: 'riwayat'
    };
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.go === navMap[name]); });

    if (name === 'dashboard') renderDashboard();
    if (name === 'pesanan') renderPesanan();
    if (name === 'detail') renderDetail();
    if (name === 'konfirmasi') renderKonfirmasi();
    if (name === 'laundry') renderLaundry();
    if (name === 'proses') renderProses();
    if (name === 'ubahStatus') renderUbahStatus();
    if (name === 'riwayat') renderRiwayat();
    window.scrollTo(0, 0);
  }

  function back() {
    var prev = state.history.pop();
    show(prev || 'dashboard', { back: true });
  }

  /* ---------- 03 Dashboard ---------- */
  function renderDashboard() {
    state.orders = loadAdminOrders();
    var nama = (state.admin && state.admin.name) ? state.admin.name : 'Admin';
    $('#adminGreeting').textContent = 'Halo, ' + nama;

    var masuk = state.orders.filter(function (o) { return o.status === 'menunggu'; }).length;
    var proses = state.orders.filter(function (o) { return o.status === 'diproses' || o.status === 'siap'; }).length;
    var selesai = state.orders.filter(function (o) { return o.status === 'selesai'; }).length;

    $('#statMasuk').textContent = masuk;
    $('#statProses').textContent = proses;
    $('#statSelesai').textContent = selesai;
  }

  /* ---------- Kartu Pesanan Reusable ---------- */
  function orderCardHTML(o, targetScreen) {
    var badgeCls = o.status === 'selesai' ? 'selesai' : (o.status === 'siap' ? 'siap' : (o.status === 'diproses' ? 'proses' : ''));
    var badgeTxt = o.status === 'selesai' ? 'Selesai' : (o.status === 'siap' ? 'Siap Diambil' : (o.status === 'diproses' ? 'Diproses' : 'Menunggu'));
    return '<button class="order-card" data-open="' + o.id + '" data-target="' + targetScreen + '">' +
      '<div class="order-left">' +
        '<strong class="oid">#' + pad(o.id) + '</strong>' +
        '<span class="cname">' + esc(o.customer) + '</span>' +
        '<span class="cmeta">' + esc(o.layananNama) + ' . ' + o.kg + ' kg . ' + rp(o.total) + '</span>' +
      '</div>' +
      '<div class="order-right">' +
        '<span class="order-time">' + formatWaktu(o.createdAt) + '</span>' +
        '<div class="status-row">' +
          '<span class="pill-badge ' + badgeCls + '">' + badgeTxt + '</span>' +
          '<svg aria-hidden="true"><use href="#i-next"/></svg>' +
        '</div>' +
      '</div>' +
    '</button>';
  }

  /* ---------- 04 Pesanan Masuk ---------- */
  function renderPesanan() {
    var activeOrders = state.orders.filter(function (o) { return o.status === 'menunggu' || o.status === 'diproses'; });
    var box = $('#pesananList');
    if (!activeOrders.length) {
      box.innerHTML = '<div class="empty">Belum ada pesanan masuk saat ini.</div>';
      return;
    }
    box.innerHTML = activeOrders.map(function (o) { return orderCardHTML(o, 'detail'); }).join('');
  }

  /* ---------- 05 Detail Pesanan ---------- */
  function renderDetail() {
    var o = currentOrder();
    if (!o) { show('pesanan', { replace: true }); return; }
    state.selectedId = o.id;
    $('#detId').textContent = '#' + pad(o.id);
    $('#detDate').textContent = formatWaktu(o.createdAt);
    $('#detCustomer').textContent = o.customer;
    $('#detPhone').textContent = o.phone || '-';
    $('#detLayanan').textContent = o.layananNama;
    $('#detBerat').textContent = o.kg + ' kg';
    $('#detHarga').textContent = rp(o.total);
    $('#detCatatan').textContent = o.catatan || '-';
  }

  /* ---------- 06 Konfirmasi Pesanan ---------- */
  function renderKonfirmasi() {
    var o = currentOrder();
    if (!o) return;
    $('#konfirmasiDesc').textContent = 'Pesanan #' + String(o.id).padStart(3, '0') + ' atas nama ' + o.customer + ' sudah dikonfirmasi dan siap diproses';
  }

  /* ---------- Daftar Laundry ---------- */
  function renderLaundry() {
    var list = state.orders.filter(function (o) { return o.status === 'diproses' || o.status === 'siap'; });
    var box = $('#laundryList');
    if (!list.length) {
      box.innerHTML = '<div class="empty">Tidak ada cucian yang sedang diproses. Konfirmasi pesanan masuk terlebih dahulu.</div>';
      return;
    }
    box.innerHTML = list.map(function (o) { return orderCardHTML(o, 'proses'); }).join('');
  }

  /* ---------- 07 Proses Laundry ---------- */
  function renderProses() {
    var o = currentOrder();
    if (!o) { show('laundry', { replace: true }); return; }
    state.selectedId = o.id;
    $('#prosesCaption').textContent = '#' + pad(o.id) + ' - ' + o.customer;

    $('#stepsList').innerHTML = STEP_NAMES.map(function (label, idx) {
      var timeDone = o.steps && o.steps[idx];
      var sub = timeDone
        ? '<span class="mini-ok">✔ Selesai</span> · ' + timeDone
        : 'Belum dimulai';
      return '<button type="button" class="step-row' + (timeDone ? ' done' : '') + '" data-step="' + idx + '">' +
        '<span class="step-circle"><svg><use href="#i-check"/></svg></span>' +
        '<div><span class="step-title">' + label + '</span><span class="step-sub">' + sub + '</span></div>' +
      '</button>';
    }).join('');
  }

  /* ---------- 08 Ubah Status Laundry ---------- */
  function renderUbahStatus() {
    var o = currentOrder();
    if (!o) { show('riwayat', { replace: true }); return; }
    state.selectedId = o.id;
    $('#ubahCaption').textContent = '#' + pad(o.id) + ' - ' + o.customer;
    $('#selectStatus').value = o.status === 'selesai' ? 'selesai' : (o.status === 'siap' ? 'siap' : 'proses');
    $('#catatanStatus').value = o.noteStatus || '';
  }

  /* ---------- Riwayat ---------- */
  function renderRiwayat() {
    var list = state.orders.filter(function (o) { return o.status === 'selesai' || o.status === 'siap'; });
    var box = $('#riwayatList');
    if (!list.length) {
      box.innerHTML = '<div class="empty">Belum ada riwayat laundry selesai.</div>';
      return;
    }
    box.innerHTML = list.map(function (o) { return orderCardHTML(o, 'ubahStatus'); }).join('');
  }

  /* ---------- Event Handlers ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var el;

    if ((el = t.closest('[data-open]'))) {
      state.selectedId = parseInt(el.dataset.open, 10);
      show(el.dataset.target || 'detail');
      return;
    }

    if ((el = t.closest('[data-step]'))) {
      var idx = parseInt(el.dataset.step, 10);
      var o = currentOrder();
      if (!o) return;
      o.steps = o.steps || [null, null, null, null];
      o.steps[idx] = o.steps[idx] ? null : nowJam();
      saveAdminOrders(state.orders);
      renderProses();
      return;
    }

    if ((el = t.closest('[data-go]'))) {
      e.preventDefault();
      var dest = el.dataset.go;
      if (NAV_SCREENS.indexOf(dest) > -1) show(dest, { reset: true });
      else show(dest);
      return;
    }

    if (t.closest('[data-back]')) { back(); return; }
  });

  function showErr(el, msg) { el.textContent = msg; el.classList.remove('hidden'); }

  // Login admin memakai Auth (cek ke server); akun pengguna biasa ditolak di sini.
  $('#loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var err = $('#loginErr');
    var r = Auth.login($('#loginUser').value, $('#loginPass').value);
    if (!r.ok) return showErr(err, r.error);
    if (r.user.role !== 'admin' && r.user.role !== 'superadmin') {
      Auth.logout();
      return showErr(err, 'Akun ini bukan admin. Masuk lewat halaman utama.');
    }
    err.classList.add('hidden');
    state.admin = { username: r.user.username, name: r.user.name };
    show('dashboard', { reset: true });
  });

  // Akun admin tidak bisa dibuat sendiri; dibuat oleh Super Admin.
  $('#registerForm').addEventListener('submit', function (e) {
    e.preventDefault();
    showErr($('#regErr'), 'Akun admin dibuat oleh Super Admin. Hubungi Super Admin untuk didaftarkan.');
  });

  $('#btnLogout').addEventListener('click', function () {
    if (window.confirm('Keluar dari akun admin?')) { Auth.logout(); }
  });

  $('#btnKonfirmasiPesanan').addEventListener('click', function () {
    var o = currentOrder();
    if (o) {
      o.status = 'diproses';
      saveAdminOrders(state.orders);
      syncToUserOrder(o);
    }
    show('konfirmasi');
  });

  $('#btnSelanjutnya').addEventListener('click', function () {
    show('proses');
  });

  $('#btnKonfirmasiProses').addEventListener('click', function () {
    var o = currentOrder();
    if (o) {
      var allDone = (o.steps || []).every(Boolean);
      if (allDone) o.status = 'selesai';
      saveAdminOrders(state.orders);
      syncToUserOrder(o);
    }
    show('ubahStatus');
  });

  $('#btnSimpanStatus').addEventListener('click', function () {
    var o = currentOrder();
    if (o) {
      var val = $('#selectStatus').value;
      o.status = val === 'selesai' ? 'selesai' : (val === 'siap' ? 'siap' : 'diproses');
      o.noteStatus = $('#catatanStatus').value.trim();
      saveAdminOrders(state.orders);
      syncToUserOrder(o);
    }
    show('riwayat', { reset: true });
  });

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.history.length && NAV_SCREENS.indexOf(state.current) < 0) back();
  });

  /* ---------- Mulai ---------- */
  show('loading');
  setTimeout(function () {
    if (state.admin) show('dashboard', { reset: true });
    else show('login', { reset: true });
  }, 1800);
})();
