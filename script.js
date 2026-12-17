/* ===== My Laundry - bagian pengguna ===== */
(function () {
  'use strict';

  /* ---------- Data ---------- */
  var SERVICES = [
    { id: 'paket',   nama: 'Paket lengkap', desc: 'Siap pakai rapi dan wangi',       harga: 3000, icon: 'i-machine' },
    { id: 'cuci',    nama: 'Cuci + Setrika', desc: 'Di cuci bersih lalu keringkan',  harga: 2500, icon: 'i-drop' },
    { id: 'setrika', nama: 'Setrika saja',   desc: 'Untuk pakaian yang sudah bersih', harga: 1500, icon: 'i-iron' }
  ];
  var METHODS = [
    { id: 'qris',     nama: 'QRIS' },
    { id: 'transfer', nama: 'Transfer bank' },
    { id: 'cash',     nama: 'Cash/Tunai' }
  ];
  var NAV_SCREENS = ['home', 'pesanan', 'status'];
  var STORE_KEY = 'mylaundry.orders.v1';

  var state = { layanan: null, kg: 1, catatan: '', metode: 'qris', orders: loadOrders(), history: [], current: null };

  /* ---------- Util ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function rp(n) { return 'Rp ' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function svgUse(id) { return '<svg aria-hidden="true"><use href="#' + id + '"/></svg>'; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function pad(n) { return String(n).padStart(3, '0'); }
  function jam(ts) { var d = new Date(ts); return String(d.getHours()).padStart(2, '0') + '.' + String(d.getMinutes()).padStart(2, '0'); }
  function svc(id) { return SERVICES.filter(function (s) { return s.id === id; })[0]; }

  function loadOrders() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch (e) { return []; }
  }
  function saveOrders() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state.orders)); } catch (e) { /* abaikan */ }
  }
  function total() { return state.layanan ? svc(state.layanan).harga * state.kg : 0; }

  /* ---------- Navigasi layar ---------- */
  function show(name, opts) {
    opts = opts || {};
    if (!opts.back && state.current && state.current !== name && !opts.replace) state.history.push(state.current);
    if (opts.reset) state.history = [];
    state.current = name;

    $$('.screen').forEach(function (s) { s.classList.toggle('active', s.dataset.screen === name); });
    var hasNav = NAV_SCREENS.indexOf(name) > -1;
    document.body.classList.toggle('has-nav', hasNav);
    $('#nav').classList.toggle('hidden', !hasNav);
    $$('.nav-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.go === name); });

    if (name === 'layanan') renderLayanan();
    if (name === 'detail') renderDetail();
    if (name === 'bayar') renderBayar();
    if (name === 'gagal') renderGagal();
    if (name === 'status') renderStatus();
    if (name === 'pesanan') renderPesanan();
    window.scrollTo(0, 0);
  }
  function back() {
    var prev = state.history.pop();
    show(prev || 'home', { back: true });
  }

  /* ---------- Home ---------- */
  function renderHome() {
    $('#homeServices').innerHTML = SERVICES.map(function (s) {
      return '<button class="service-card" data-pick="' + s.id + '">' +
        '<svg class="ic" aria-hidden="true"><use href="#' + s.icon + '"/></svg>' +
        '<div><strong>' + s.nama + '</strong><span>' + s.desc + '</span></div></button>';
    }).join('');
  }

  /* ---------- Pilih layanan ---------- */
  function renderLayanan() {
    $('#serviceOptions').innerHTML = SERVICES.map(function (s) {
      var sel = state.layanan === s.id;
      return '<button class="option' + (sel ? ' selected' : '') + '" role="radio" aria-checked="' + sel + '" data-svc="' + s.id + '">' +
        '<span class="radio">' + svgUse('i-check') + '</span>' +
        '<span><span class="name">' + s.nama + '</span><br><span class="price">' + rp(s.harga) + '/kg</span></span>' +
        '<span class="tag">Dipilih</span></button>';
    }).join('');
    $('#kg').value = state.kg;
    $('#catatan').value = state.catatan;
    updateTotal();
  }
  function updateTotal() {
    $('#totalLayanan').textContent = rp(total());
    $('#btnLanjut').disabled = !(state.layanan && state.kg >= 1);
  }
  function setKg(v) {
    v = parseInt(v, 10);
    if (isNaN(v) || v < 1) v = 1;
    if (v > 99) v = 99;
    state.kg = v;
    $('#kg').value = v;
    updateTotal();
  }

  /* ---------- Detail pesanan ---------- */
  function renderDetail() {
    var s = svc(state.layanan);
    if (!s) { show('layanan', { replace: true }); return; }
    $('#detailIcon').innerHTML = '<use href="#' + s.icon + '"/>';
    $('#detailNama').textContent = s.nama;
    $('#detailHitung').textContent = state.kg + 'Kg x ' + rp(s.harga);
    $('#detailSub').textContent = rp(total());
    $('#detailTotal').textContent = rp(total());
    var box = $('#detailCatatan');
    box.classList.toggle('hidden', !state.catatan.trim());
    $('#detailCatatanTeks').textContent = state.catatan;
  }

  /* ---------- Pembayaran ---------- */
  function renderBayar() {
    var s = svc(state.layanan);
    if (!s) { show('layanan', { replace: true }); return; }
    $('#payTotal').textContent = rp(total());
    $('#payChip').textContent = s.nama;
    $('#payMethods').innerHTML = METHODS.map(function (m) {
      var sel = state.metode === m.id;
      return '<button class="option' + (sel ? ' selected' : '') + '" role="radio" aria-checked="' + sel + '" data-method="' + m.id + '">' +
        '<span class="radio"></span><span class="name">' + m.nama + '</span><span class="tag">Dipilih</span></button>';
    }).join('');
    renderPayPanel();
  }
  function renderPayPanel() {
    var p = $('#payPanel');
    if (state.metode === 'qris') {
      p.innerHTML = '<div class="qr">' + fakeQR(total() + state.kg) + '</div>' +
        '<p class="hint">Kode QRIS. Scan dengan aplikasi pembayaran kamu.<br>(Contoh tampilan, belum terhubung ke penyedia pembayaran)</p>';
    } else if (state.metode === 'transfer') {
      p.innerHTML = '<div class="bank-list">' +
        '<div><span>Bank</span><strong>Contoh Bank</strong></div>' +
        '<div><span>No. Rekening</span><strong>0000 0000 0000</strong></div>' +
        '<div><span>Atas nama</span><strong>My Laundry</strong></div>' +
        '<div><span>Nominal</span><strong>' + rp(total()) + '</strong></div></div>' +
        '<p class="hint" style="margin-top:10px">Data rekening hanya contoh, ganti dengan data asli.</p>';
    } else {
      p.innerHTML = '<p>Bayar langsung ke kasir saat mengantar atau mengambil laundry.</p>' +
        '<p class="hint">Total yang dibayar: <strong>' + rp(total()) + '</strong></p>';
    }
  }
  // Pola mirip QR (placeholder), bukan QR sungguhan
  function fakeQR(seed) {
    var n = 25, rnd = seed || 7, cells = '';
    function r() { rnd = (rnd * 1664525 + 1013904223) % 4294967296; return rnd / 4294967296; }
    function finder(x, y) {
      return '<rect x="' + x + '" y="' + y + '" width="7" height="7" fill="#111"/>' +
             '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="5" height="5" fill="#fff"/>' +
             '<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" fill="#111"/>';
    }
    function inFinder(x, y) { return (x < 8 && y < 8) || (x > n - 9 && y < 8) || (x < 8 && y > n - 9); }
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) {
      if (!inFinder(x, y) && r() > 0.52) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1" fill="#111"/>';
    }
    return '<svg viewBox="0 0 ' + n + ' ' + n + '" shape-rendering="crispEdges" role="img" aria-label="Contoh kode QRIS">' +
      cells + finder(0, 0) + finder(n - 7, 0) + finder(0, n - 7) + '</svg>';
  }

  function bayar() {
    var loader = $('#loader');
    loader.classList.remove('hidden');
    $('#btnBayar').disabled = true;
    setTimeout(function () {
      loader.classList.add('hidden');
      $('#btnBayar').disabled = false;
      if ($('#simGagal').checked) { show('gagal'); return; }
      var s = svc(state.layanan);
      var now = Date.now();
      var order = {
        id: (state.orders.length ? Math.max.apply(null, state.orders.map(function (o) { return o.id; })) : 0) + 1,
        layanan: s.id, kg: state.kg, total: total(), catatan: state.catatan, metode: state.metode,
        createdAt: now, stage: 1 // 0 diterima, 1 diproses, 2 siap diambil, 3 selesai
      };
      state.orders.unshift(order);
      saveOrders();
      state.lastOrder = order;
      $('#okDesc').innerHTML = 'Pesanan #' + pad(order.id) + ' sudah dilunasi.<br>Terima Kasih';
      show('berhasil');
    }, 1500);
  }

  /* ---------- Gagal ---------- */
  function renderGagal() {
    var s = svc(state.layanan) || { nama: '-' };
    $('#failNama').textContent = s.nama + ' > ' + state.kg + 'kg';
    $('#failTotal').textContent = rp(total());
  }
  function resetDraft() { state.layanan = null; state.kg = 1; state.catatan = ''; state.metode = 'qris'; $('#simGagal').checked = false; }

  /* ---------- Status & daftar pesanan ---------- */
  var STAGES = ['Pesanan diterima', 'Diproses', 'Siap diambil'];
  function stageLabel(o) { return o.stage >= 3 ? 'Selesai' : STAGES[Math.min(o.stage, 2)]; }

  function renderStatus() {
    var body = $('#statusBody');
    var o = state.lastOrder || state.orders[0];
    if (!o) {
      body.innerHTML = '<div class="empty"><p>Belum ada laundry yang dipesan.</p><button class="btn btn-primary" data-go="layanan">Pesan Laundry</button></div>';
      return;
    }
    var s = svc(o.layanan);
    var items = STAGES.map(function (name, i) {
      var cls = i < o.stage ? 'done' : (i === o.stage ? 'now' : '');
      var info = i < o.stage ? 'Selesai' + (i === 0 ? ' · ' + jam(o.createdAt) : '') : (i === o.stage ? 'Dalam proses' : 'Menunggu');
      return '<li class="' + cls + '"><span class="dot">' + (i < o.stage ? svgUse('i-check') : '') + '</span>' +
        '<div><strong>' + name + '</strong><small>' + info + '</small></div></li>';
    }).join('');
    body.innerHTML =
      '<div class="status-head"><div class="l">' + svgUse(s.icon) +
      '<div><strong>' + s.nama + ' &gt; ' + o.kg + 'kg</strong><div class="small muted">Pesanan #' + pad(o.id) + ' · ' + rp(o.total) + '</div></div></div>' +
      '<span class="tick">' + svgUse('i-check') + '</span></div>' +
      '<ol class="timeline">' + items + '</ol>';
  }

  function renderPesanan() {
    var body = $('#pesananBody');
    if (!state.orders.length) {
      body.innerHTML = '<div class="empty"><p>Belum ada pesanan.</p><button class="btn btn-primary" data-go="layanan">Pesan Laundry</button></div>';
      return;
    }
    body.innerHTML = state.orders.map(function (o) {
      var s = svc(o.layanan);
      return '<button class="order-item" data-order="' + o.id + '"><div><strong>' + s.nama + ' · ' + o.kg + 'kg</strong><br>' +
        '<small>#' + pad(o.id) + ' · ' + rp(o.total) + ' · ' + jam(o.createdAt) + '</small></div>' +
        '<span class="badge' + (o.stage >= 2 ? ' ready' : '') + '">' + stageLabel(o) + '</span></button>';
    }).join('');
  }

  /* ---------- Event ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var el;

    if ((el = t.closest('[data-pick]'))) { state.layanan = el.dataset.pick; show('layanan'); return; }
    if ((el = t.closest('[data-svc]'))) { state.layanan = el.dataset.svc; renderLayanan(); return; }
    if ((el = t.closest('[data-method]'))) { state.metode = el.dataset.method; renderBayar(); return; }
    if ((el = t.closest('[data-order]'))) {
      state.lastOrder = state.orders.filter(function (o) { return String(o.id) === el.dataset.order; })[0];
      show('status'); return;
    }
    if ((el = t.closest('[data-go]'))) {
      var dest = el.dataset.go;
      if (dest === 'status') state.lastOrder = null;
      if (NAV_SCREENS.indexOf(dest) > -1 && NAV_SCREENS.indexOf(state.current) > -1) show(dest, { reset: true });
      else show(dest);
      return;
    }
    if (t.closest('[data-back]')) { back(); return; }
  });

  $('#kgMinus').addEventListener('click', function () { setKg(state.kg - 1); });
  $('#kgPlus').addEventListener('click', function () { setKg(state.kg + 1); });
  $('#kg').addEventListener('input', function (e) {
    var v = parseInt(e.target.value, 10);
    if (!isNaN(v)) { state.kg = Math.min(Math.max(v, 1), 99); updateTotal(); }
  });
  $('#kg').addEventListener('blur', function (e) { setKg(e.target.value); });
  $('#catatan').addEventListener('input', function (e) { state.catatan = e.target.value; });

  $('#btnLanjut').addEventListener('click', function () { if (state.layanan) show('detail'); });
  $('#btnKonfirmasi').addEventListener('click', function () { show('bayar'); });
  $('#btnBayar').addEventListener('click', bayar);
  $('#btnKembaliDetail').addEventListener('click', function () { show('detail', { reset: true }); state.history = ['home', 'layanan']; });
  $('#btnBatal').addEventListener('click', function () {
    if (window.confirm('Batalkan pesanan ini?')) { resetDraft(); show('home', { reset: true }); }
  });
  $('#btnOk').addEventListener('click', function () {
    resetDraft();
    show('status', { reset: true });
  });

  // Tombol Back/Forward browser: kembali ke layar sebelumnya
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.history.length && NAV_SCREENS.indexOf(state.current) < 0) back(); });

  $('#btnLogout').addEventListener('click', function () {
    if (window.confirm('Keluar dari akun?')) Auth.logout();
  });

  /* ---------- Mulai ---------- */
  renderHome();
  show('loading');
  setTimeout(function () { show('home', { reset: true }); }, 2200);
})();
