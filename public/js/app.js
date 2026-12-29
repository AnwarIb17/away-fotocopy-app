import {
  state, save, uid, todayStr, dateOf, rupiah, fmtDate, fmtDateTime,
  priceFor, nextTrxCode, generateBarcode,
  initStore, onStoreEvent, startSync, restoreState, getSyncStatus, setReadOnly
} from './store.js';
import { barcodeSVG, normalizeBarcode, decodeCode39FromVideo } from './barcode.js';

// Status penyimpanan diisi saat aplikasi mulai setelah login.
let storageMode = 'server';

// ---------- Elemen & helper ----------
const view = document.getElementById('view');
const pageTitle = document.getElementById('pageTitle');
const pageSub = document.getElementById('pageSub');
const nav = document.getElementById('nav');
const modalRoot = document.getElementById('modalRoot');
const toastRoot = document.getElementById('toastRoot');
const printArea = document.getElementById('print-area');
const sidebar = document.getElementById('sidebar');
const backdrop = document.getElementById('backdrop');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return isFinite(n) ? n : 0;
};
const sum = (arr, fn) => arr.reduce((a, x) => a + (fn ? fn(x) : x), 0);
const byDateDesc = (a, b) => String(b.date).localeCompare(String(a.date));

const shortRp = (n) => {
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + ' jt';
  if (n >= 1e3) return Math.round(n / 1e3) + ' rb';
  return n ? String(n) : '';
};

const SCAN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>';

const ICONS = {
  dashboard: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
  kasir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/></svg>',
  transaksi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 2h16v20l-3-2-3 2-3-2-3 2-3-2-1 1z"/><line x1="8" y1="7" x2="16" y2="7"/><line x1="8" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="13" y2="15"/></svg>',
  pelanggan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  barang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
  stok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3h18v4H3z"/><path d="M5 7v13a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V7"/><path d="M9 12h6"/><path d="M9 16h6"/></svg>',
  kategori: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
  kas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="4" width="22" height="16" rx="2"/><line x1="1" y1="10" x2="23" y2="10"/></svg>',
  laporan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  cadangan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>'
};

const PAGES = {
  dashboard: { title: 'Dashboard', sub: 'Ringkasan toko hari ini' },
  kasir: { title: 'Kasir', sub: 'Catat penjualan dan cetak struk' },
  transaksi: { title: 'Transaksi', sub: 'Cari dan saring riwayat penjualan' },
  pelanggan: { title: 'Pelanggan', sub: 'Catatan pelanggan dan utang' },
  barang: { title: 'Barang', sub: 'Stok, harga, barcode, dan jasa' },
  stok: { title: 'Stok', sub: 'Barang masuk, keluar, dan riwayat stok' },
  kategori: { title: 'Kategori', sub: 'Kelola kategori barang' },
  kas: { title: 'Alur Kas', sub: 'Uang masuk dan uang keluar' },
  laporan: { title: 'Laporan', sub: 'Laba kotor, barang, dan jasa terlaris' },
  cadangan: { title: 'Cadangan', sub: 'Ekspor data dan cadangan penuh' }
};

// Status tampilan (tidak disimpan).
let cart = [];
let posQuery = '';
let posCategory = 'all';
let posType = 'barang';
let posMethod = 'Tunai';
let posCash = '';
let posNote = '';
let posCustomerId = '';

let customerQuery = '';

let productQuery = '';
let productCategory = 'all';
let productType = 'barang';

let stockQuery = '';
let stockFilter = 'all';
let moveQuery = '';

let cashFilter = 'all';
let cashQuery = '';

let trxQuery = '';
let trxMethod = 'all';
let trxPeriod = 'all';

let reportTopPeriod = 'month';

// ---------- Bantu data ----------
const catName = (id) => (state.categories.find((c) => c.id === id) || {}).name || '';
const findProduct = (id) => state.products.find((p) => p.id === id);
// Barang punya stok dan barcode; jasa tidak.
const isService = (p) => !!p && p.type === 'jasa';
const itemType = (it) => {
  const t = it && (it.type || (findProduct(it.productId) || {}).type);
  return t === 'jasa' ? 'jasa' : 'barang';
};
const typeLabel = (t) => (t === 'jasa' ? 'Jasa' : 'Barang');
const findCustomer = (id) => (state.customers || []).find((c) => c.id === id) || null;

// Uang yang sudah dibayarkan untuk utang satu transaksi.
const trxPaid = (t) => sum((state.debtPayments || []).filter((p) => p.trxId === t.id), (p) => Number(p.amount) || 0);
// Sisa utang satu transaksi. Hanya transaksi dengan metode Utang yang punya utang.
function trxDebt(t) {
  if (!t || t.method !== 'Utang') return 0;
  return Math.max(0, (Number(t.total) || 0) - trxPaid(t));
}
// Total sisa utang satu pelanggan.
const customerDebt = (cid) => sum(state.transactions.filter((t) => t.customerId === cid), trxDebt);

// Stok minimal tiap barang (data lama tanpa nilai dianggap 5).
const minStockOf = (p) => Math.max(0, Math.floor(Number(p.minStock ?? 5) || 0));
// Status stok: 'out' habis, 'low' menipis, 'ok' aman.
function stockStatus(p) {
  if (p.stock <= 0) return 'out';
  if (p.stock <= minStockOf(p)) return 'low';
  return 'ok';
}

function catOptions(selected, type = 'barang') {
  return [
    `<option value="all" ${selected === 'all' ? 'selected' : ''}>Semua Kategori</option>`,
    ...state.categories.filter((c) => (c.type || 'barang') === type).map((c) => `<option value="${c.id}" ${selected === c.id ? 'selected' : ''}>${esc(c.name)}</option>`),
    `<option value="none" ${selected === 'none' ? 'selected' : ''}>Tanpa Kategori</option>`
  ].join('');
}

// ---------- Toast & Modal ----------
function toast(msg, type = 'success') {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.textContent = msg;
  toastRoot.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function openModal({ title, html, wide = false, onMount }) {
  modalRoot.innerHTML = `
    <div class="modal-backdrop" data-close-modal></div>
    <div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <div class="modal-head">
        <h3>${esc(title)}</h3>
        <button class="icon-btn" type="button" data-close-modal aria-label="Tutup">&times;</button>
      </div>
      <div class="modal-body">${html}</div>
    </div>`;
  modalRoot.classList.add('open');
  document.body.classList.add('no-scroll');
  modalRoot.querySelectorAll('[data-close-modal]').forEach((el) => el.addEventListener('click', closeModal));
  if (onMount) onMount(modalRoot.querySelector('.modal-body'));
}

function closeModal() {
  modalRoot.classList.remove('open');
  modalRoot.innerHTML = '';
  document.body.classList.remove('no-scroll');
}

// Pindai barcode dengan kamera perangkat (BarcodeDetector bawaan browser).
function openBarcodeScanner(onResult) {
  const supported = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  if (!supported) {
    toast('Browser ini belum mendukung kamera untuk memindai barcode. Isi kode secara manual.', 'error');
    return;
  }
  const old = document.getElementById('scannerRoot');
  if (old) old.remove();

  const root = document.createElement('div');
  root.id = 'scannerRoot';
  root.className = 'scanner-root';
  root.innerHTML = `
    <div class="scanner-card" role="dialog" aria-modal="true" aria-label="Pindai barcode">
      <div class="scanner-head">
        <h3>Pindai Barcode</h3>
        <button type="button" class="icon-btn" data-close-scanner aria-label="Tutup">&times;</button>
      </div>
      <div class="scanner-view">
        <video id="scanVideo" playsinline muted autoplay></video>
        <div class="scan-frame" aria-hidden="true"></div>
      </div>
      <p class="hint scanner-hint">Arahkan kamera ke barcode barang. Barcode akan terbaca otomatis.</p>
      <div class="scan-error" id="scanError" hidden></div>
      <div class="form-actions">
        <button type="button" class="btn primary" id="scanRetry" hidden>Coba Lagi</button>
        <button type="button" class="btn" data-close-scanner>Tutup</button>
      </div>
    </div>`;
  document.body.appendChild(root);

  const video = root.querySelector('#scanVideo');
  let stream = null;
  let timer = null;
  let stopped = false;
  let busy = false;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    if (timer) clearInterval(timer);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    document.removeEventListener('keydown', onKey);
  };
  const close = () => {
    stop();
    root.remove();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  root.querySelectorAll('[data-close-scanner]').forEach((b) => b.addEventListener('click', close));
  root.addEventListener('click', (e) => { if (e.target === root) close(); });
  root.querySelector('#scanRetry').addEventListener('click', () => {
    close();
    openBarcodeScanner(onResult);
  });

  const showError = (msg) => {
    if (stopped) return;
    const viewBox = root.querySelector('.scanner-view');
    const hint = root.querySelector('.scanner-hint');
    const errBox = root.querySelector('#scanError');
    if (viewBox) viewBox.hidden = true;
    if (hint) hint.hidden = true;
    if (errBox) { errBox.hidden = false; errBox.textContent = msg; }
    root.querySelector('#scanRetry').hidden = false;
  };

  const cameraErrorText = (err) => {
    const name = err && err.name;
    const embedded = window.self !== window.top;
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      return embedded
        ? 'Izin kamera ditolak. Buka alamat website langsung di browser (bukan di panel pratinjau), lalu izinkan kamera saat diminta.'
        : 'Izin kamera ditolak. Tekan ikon gembok atau kamera di bilah alamat browser, pilih Izinkan untuk kamera, lalu tekan Coba Lagi.';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'Kamera tidak ditemukan di perangkat ini.';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError') {
      return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu tekan Coba Lagi.';
    }
    return 'Kamera tidak bisa dibuka. Periksa izin kamera di browser, lalu tekan Coba Lagi.';
  };

  (async () => {
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false
      });
    } catch (err) {
      console.warn('Kamera tidak bisa dibuka', err);
      const denied = err && (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError' || err.name === 'SecurityError');
      if (!denied) {
        // Coba sekali lagi dengan pengaturan kamera paling sederhana.
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        } catch (err2) {
          console.warn('Kamera tetap tidak bisa dibuka', err2);
          showError(cameraErrorText(err2));
          return;
        }
      } else {
        showError(cameraErrorText(err));
        return;
      }
    }
    if (stopped) { stream.getTracks().forEach((t) => t.stop()); return; }
    try {
      video.srcObject = stream;
      await video.play().catch(() => {});
    } catch (e) {
      showError('Kamera tidak bisa menampilkan gambar. Tekan Coba Lagi atau tutup lalu buka ulang.');
      return;
    }

    let detector = null;
    if ('BarcodeDetector' in window) {
      try {
        detector = new window.BarcodeDetector({
          formats: ['code_39', 'code_128', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'codabar', 'qr_code']
        });
      } catch (e) {
        try { detector = new window.BarcodeDetector(); } catch (e2) { detector = null; }
      }
    }
    const scanCanvas = document.createElement('canvas');

    timer = setInterval(async () => {
      if (stopped || busy || video.readyState < 2) return;
      busy = true;
      try {
        let raw = '';
        if (detector) {
          try {
            const codes = await detector.detect(video);
            if (codes && codes.length) raw = codes[0].rawValue || '';
          } catch (e) {
            // Pemindai bawaan gagal membaca bingkai ini; coba pembaca cadangan.
          }
        }
        if (!raw) raw = decodeCode39FromVideo(video, scanCanvas) || '';
        const value = normalizeBarcode(raw);
        if (value) {
          close();
          toast('Barcode terbaca: ' + value, 'info');
          onResult(value);
        }
      } catch (e) {
        // Lewati bingkai yang gagal dibaca, coba lagi berikutnya.
      } finally {
        busy = false;
      }
    }, 250);
  })();
}

function printHTML(html) {
  printArea.innerHTML = html;
  setTimeout(() => window.print(), 60);
}
window.addEventListener('afterprint', () => { printArea.innerHTML = ''; });

// ---------- Navigasi ----------
function currentPage() {
  const page = location.hash.replace(/^#\/?/, '').split('?')[0];
  return PAGES[page] ? page : 'dashboard';
}

function buildNav() {
  const entries = Object.entries(PAGES).filter(([key]) => !isGuest() || GUEST_PAGES.includes(key));
  nav.innerHTML = entries.map(([key, meta]) => (
    `<a href="#/${key}" data-page="${key}">${ICONS[key]}<span>${meta.title}</span></a>`
  )).join('');
  nav.addEventListener('click', () => closeSidebar());
}

const closeSidebar = () => {
  sidebar.classList.remove('open');
  backdrop.classList.remove('show');
};

function render() {
  const page = currentPage();
  if (isGuest() && !GUEST_PAGES.includes(page)) {
    if (location.hash !== '#/dashboard') {
      location.hash = '#/dashboard';
      return;
    }
  }
  const meta = PAGES[page];
  pageTitle.textContent = meta.title;
  pageSub.textContent = meta.sub;
  document.title = `${meta.title} — Away Fotocopy`;
  nav.querySelectorAll('a').forEach((a) => a.classList.toggle('active', a.dataset.page === page));
  window.scrollTo(0, 0);
  if (page === 'dashboard') renderDashboard();
  else if (page === 'kasir') renderPOS();
  else if (page === 'transaksi') renderTransactions();
  else if (page === 'pelanggan') renderCustomers();
  else if (page === 'barang') renderProducts();
  else if (page === 'stok') renderStock();
  else if (page === 'kategori') renderCategories();
  else if (page === 'kas') renderCashFlow();
  else if (page === 'laporan') renderReports();
  else if (page === 'cadangan') renderBackup();
  updateSyncBadge();
}

// Penanda singkat di topbar saat aplikasi berjalan offline atau mengirim data.
const SESSION_KEY = 'away-fotocopy-session-v1';
const ROLE_KEY = 'away-fotocopy-role-v1';
// Halaman yang boleh dilihat akun tamu (baca-saja).
const GUEST_PAGES = ['dashboard', 'kasir', 'barang', 'laporan'];
// Peran aktif: 'admin' bisa mengubah data, 'guest' hanya melihat.
let currentRole = 'guest';
const isGuest = () => currentRole !== 'admin';

function hasOfflineSession() {
  try { return localStorage.getItem(SESSION_KEY) === '1'; } catch (e) { return false; }
}

function savedRole() {
  try { return localStorage.getItem(ROLE_KEY) === 'admin' ? 'admin' : 'guest'; } catch (e) { return 'guest'; }
}

function setOfflineSession(on, role = '') {
  try {
    if (on) {
      localStorage.setItem(SESSION_KEY, '1');
      if (role) localStorage.setItem(ROLE_KEY, role);
    } else {
      localStorage.removeItem(SESSION_KEY);
      localStorage.removeItem(ROLE_KEY);
    }
  } catch (e) { /* penyimpanan browser tidak tersedia */ }
}

// Tampilkan penanda mode tamu dan sesuaikan teks pendamping.
function applyRoleUI() {
  const guest = isGuest();
  document.body.classList.toggle('guest-mode', guest);
  const badge = document.getElementById('guestBadge');
  if (badge) badge.hidden = !guest;
  const title = document.querySelector('.sidebar-foot .sf-title');
  if (title) title.textContent = guest ? 'Mode tamu (baca-saja)' : 'Data tersimpan otomatis';
  const sub = document.querySelector('.sidebar-foot .sf-sub');
  if (sub) {
    sub.textContent = guest
      ? 'Anda hanya bisa melihat data. Perubahan tidak bisa disimpan.'
      : 'Data disimpan di server dan di perangkat ini. Tetap bisa dipakai saat internet putus.';
  }
}

function updateSyncBadge() {
  const el = document.getElementById('connBadge');
  if (!el) return;
  const st = getSyncStatus();
  if (st.mode === 'offline') {
    el.hidden = false;
    el.className = 'conn-badge offline';
    el.textContent = st.pending ? 'Offline · ada perubahan' : 'Offline';
    el.title = 'Tidak ada koneksi internet. Data tersimpan di perangkat ini dan dikirim otomatis saat tersambung.';
  } else if (st.pending) {
    el.hidden = false;
    el.className = 'conn-badge syncing';
    el.textContent = 'Mengirim data...';
    el.title = 'Perubahan dari perangkat ini sedang dikirim ke server.';
  } else {
    el.hidden = true;
    el.textContent = '';
    el.title = '';
  }
}

// =========================================================
// DASHBOARD
// =========================================================
function renderDashboard() {
  const today = todayStr();
  const month = today.slice(0, 7);
  const trxToday = state.transactions.filter((t) => dateOf(t.date) === today);
  const salesToday = sum(trxToday, (t) => t.total);
  const flows = state.cashflows;
  const inAll = sum(flows.filter((f) => f.direction === 'in'), (f) => f.amount);
  const outAll = sum(flows.filter((f) => f.direction === 'out'), (f) => f.amount);
  const inMonth = sum(flows.filter((f) => f.direction === 'in' && f.date.startsWith(month)), (f) => f.amount);
  const outMonth = sum(flows.filter((f) => f.direction === 'out' && f.date.startsWith(month)), (f) => f.amount);
  const balance = inAll - outAll;
  const low = state.products.filter((p) => !isService(p) && p.stock <= minStockOf(p)).sort((a, b) => a.stock - b.stock);
  const goodsCount = state.products.filter((p) => !isService(p)).length;
  const serviceCount = state.products.filter(isService).length;

  const dayNames = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const ds = todayStr(d);
    const total = sum(state.transactions.filter((t) => dateOf(t.date) === ds), (t) => t.total);
    days.push({ label: dayNames[d.getDay()], date: ds, total });
  }
  const max = Math.max(...days.map((d) => d.total), 1);

  const recent = [...state.transactions].slice(0, 5);

  view.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-label">Penjualan hari ini</span>
        <span class="stat-value in">${rupiah(salesToday)}</span>
        <span class="stat-sub">${trxToday.length} transaksi</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Kas masuk bulan ini</span>
        <span class="stat-value">${rupiah(inMonth)}</span>
        <span class="stat-sub">Kas keluar ${rupiah(outMonth)}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Saldo kas</span>
        <span class="stat-value">${rupiah(balance)}</span>
        <span class="stat-sub">Total uang masuk − keluar</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Barang</span>
        <span class="stat-value">${goodsCount}</span>
        <span class="stat-sub">${serviceCount} jasa · ${state.categories.length} kategori · ${low.length} stok menipis</span>
      </div>
    </div>

    <div class="grid-2">
      <div class="card">
        <div class="card-head">
          <div>
            <h2>Penjualan 7 Hari Terakhir</h2>
            <p class="muted small">Total penjualan harian</p>
          </div>
        </div>
        <div class="chart">
          ${days.map((d) => `
            <div class="chart-col" title="${fmtDate(d.date)}: ${rupiah(d.total)}">
              <div class="chart-bar-wrap">
                <div class="chart-bar" style="height:${d.total > 0 ? Math.max((d.total / max) * 100, 6) : 0}%"></div>
              </div>
              <span class="chart-val">${shortRp(d.total)}</span>
              <span class="chart-label">${d.label}</span>
            </div>`).join('')}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h2>Stok Menipis</h2>
            <p class="muted small">Stok mencapai batas minimal</p>
          </div>
          ${isGuest() ? '' : '<a class="btn sm ghost" href="#/stok">Lihat stok</a>'}
        </div>
        ${low.length ? `
          <div class="list-plain">
            ${low.map((p) => `
              <div class="list-row">
                <div>
                  <div style="font-weight:600;font-size:13px">${esc(p.name)}</div>
                  <div class="muted small">${esc(p.sku || p.barcode)}</div>
                </div>
                <span class="badge ${p.stock <= 0 ? 'danger' : 'warn'}">${p.stock <= 0 ? 'Habis' : `Sisa ${p.stock} ${esc(p.unit)}`}</span>
              </div>`).join('')}
          </div>` : '<div class="empty">Semua stok barang aman.</div>'}
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <h2>Transaksi Terbaru</h2>
          <p class="muted small">5 penjualan terakhir</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${isGuest() ? '' : '<a class="btn sm ghost" href="#/transaksi">Semua transaksi</a>'}
          <a class="btn sm ghost" href="#/kasir">Buka kasir</a>
        </div>
      </div>
      ${recent.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Kode</th><th>Waktu</th><th>Item</th><th>Bayar</th><th class="num">Total</th><th class="right">Aksi</th></tr></thead>
            <tbody>
              ${recent.map((t) => `
                <tr>
                  <td class="mono">${esc(t.code)}</td>
                  <td>${fmtDateTime(t.date)}</td>
                  <td class="muted">${t.items.length} jenis · ${sum(t.items, (i) => i.qty)} item</td>
                  <td><span class="badge">${esc(t.method)}</span></td>
                  <td class="num"><strong>${rupiah(t.total)}</strong></td>
                  <td class="right"><button class="btn sm ghost" data-trx-detail="${t.id}">Detail</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : '<div class="empty">Belum ada transaksi. Mulai dari menu Kasir.</div>'}
    </div>`;

  view.querySelectorAll('[data-trx-detail]').forEach((btn) => {
    btn.addEventListener('click', () => openTrxDetailModal(btn.dataset.trxDetail));
  });
}

// =========================================================
// KASIR (POS)
// =========================================================
function cartDetails() {
  const lines = cart.map((it) => {
    const product = findProduct(it.productId);
    if (!product) return null;
    const pr = priceFor(product, it.qty);
    return { product, qty: it.qty, price: pr.price, type: pr.type, total: pr.price * it.qty };
  }).filter(Boolean);
  const total = sum(lines, (l) => l.total);
  const qty = sum(lines, (l) => l.qty);
  return { lines, total, qty };
}

function renderPOS() {
  view.innerHTML = `
    <div id="posRoot" class="pos-grid">
      <section class="card pos-products">
        <div class="chips" id="posTypes">
          <button class="chip ${posType === 'barang' ? 'active' : ''}" data-postype="barang">Barang</button>
          <button class="chip ${posType === 'jasa' ? 'active' : ''}" data-postype="jasa">Jasa</button>
        </div>
        <div class="pos-search">
          <div class="search-field">
            <input id="posSearch" class="input" placeholder="${posType === 'jasa' ? 'Cari jasa...' : 'Scan barcode atau cari barang...'}" value="${esc(posQuery)}" autocomplete="off">
            ${posType === 'jasa' ? '' : `<button type="button" class="search-scan" id="posScanBtn" aria-label="Pindai barcode dengan kamera" title="Pindai barcode">${SCAN_ICON}</button>`}
          </div>
        </div>
        <div class="chips" id="posCats"></div>
        <div class="product-grid" id="posGrid"></div>
      </section>
      <aside class="card pos-cart" id="posCart"></aside>
    </div>`;

  renderPosCats();
  renderPosGrid();
  renderCart();

  const root = document.getElementById('posRoot');
  const search = document.getElementById('posSearch');

  search.addEventListener('input', () => {
    posQuery = search.value;
    renderPosGrid();
  });

  const submitBarcode = (raw) => {
    const code = String(raw || '').trim();
    if (!code) return;
    const key = code.toLowerCase();
    const p = state.products.find((x) => !isService(x) &&
      ((x.barcode || '').toLowerCase() === key || (x.sku || '').toLowerCase() === key));
    if (p) {
      addToCart(p.id);
      posQuery = '';
      search.value = '';
      renderPosGrid();
    } else {
      posQuery = code;
      search.value = code;
      renderPosGrid();
      toast('Barcode tidak ada di daftar barang', 'error');
    }
  };

  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (posType === 'jasa') { posQuery = search.value; renderPosGrid(); return; }
    submitBarcode(posQuery);
  });

  const scanBtn = document.getElementById('posScanBtn');
  if (scanBtn) scanBtn.addEventListener('click', () => openBarcodeScanner(submitBarcode));

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-add],[data-inc],[data-dec],[data-remove],[data-cat],[data-postype],[data-checkout],[data-clear-cart]');
    if (!t) return;
    if (t.dataset.add) addToCart(t.dataset.add);
    else if (t.dataset.inc) changeQty(t.dataset.inc, 1);
    else if (t.dataset.dec) changeQty(t.dataset.dec, -1);
    else if (t.dataset.remove) removeFromCart(t.dataset.remove);
    else if (t.dataset.postype) { posType = t.dataset.postype; posCategory = 'all'; posQuery = ''; renderPOS(); }
    else if (t.dataset.cat) { posCategory = t.dataset.cat; renderPosCats(); renderPosGrid(); }
    else if (t.hasAttribute('data-clear-cart')) { cart = []; refreshPOS(); }
    else if (t.hasAttribute('data-checkout')) checkout();
  });

  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-qty]')) setQty(t.dataset.qty, Math.floor(num(t.value)));
    if (t.id === 'posMethod') { posMethod = t.value; renderCart(); }
    if (t.id === 'posCustomer') {
      if (t.value === '__new') {
        if (isGuest()) { renderCart(); return; }
        openCustomerForm(null, (c) => { posCustomerId = c.id; renderCart(); });
      } else {
        posCustomerId = t.value;
        renderCart();
      }
    }
  });

  root.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'posCash') { posCash = t.value; updatePosPayment(); }
    if (t.id === 'posNote') posNote = t.value;
  });
}

function renderPosCats() {
  const box = document.getElementById('posCats');
  if (!box) return;
  box.innerHTML = [
    `<button class="chip ${posCategory === 'all' ? 'active' : ''}" data-cat="all">Semua</button>`,
    ...state.categories.filter((c) => (c.type || 'barang') === posType).map((c) =>
      `<button class="chip ${posCategory === c.id ? 'active' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`)
  ].join('');
}

function renderPosGrid() {
  const grid = document.getElementById('posGrid');
  if (!grid) return;
  const q = posQuery.trim().toLowerCase();
  const list = state.products.filter((p) => {
    if ((p.type || 'barang') !== posType) return false;
    if (posCategory !== 'all' && p.categoryId !== posCategory) return false;
    if (!q) return true;
    return p.name.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.barcode || '').toLowerCase().includes(q) ||
      (p.note || '').toLowerCase().includes(q);
  });

  if (!list.length) {
    grid.innerHTML = `<div class="empty" style="grid-column:1/-1">${posType === 'jasa' ? 'Jasa' : 'Barang'} tidak ditemukan.</div>`;
    return;
  }

  grid.innerHTML = list.map((p) => {
    const inCart = cart.find((i) => i.productId === p.id);
    const service = isService(p);
    const disabled = !service && (p.stock <= 0 || (inCart && inCart.qty >= p.stock));
    return `
      <button class="p-card ${disabled ? 'is-disabled' : ''}" data-add="${p.id}" ${disabled ? 'disabled' : ''}>
        <div class="p-card-top">
          <span class="badge subtle">${esc(catName(p.categoryId) || (service ? 'Jasa' : 'Tanpa kategori'))}</span>
          ${inCart ? `<span class="qty-pill">${inCart.qty}</span>` : ''}
        </div>
        <div class="p-card-name">${esc(p.name)}</div>
        <div class="p-card-price">${rupiah(p.retail)}${service ? ` <span class="muted small">/ ${esc(p.unit || 'jasa')}</span>` : ''}</div>
        ${service
          ? (p.note ? `<div class="p-card-stock">${esc(p.note)}</div>` : '<div class="p-card-stock">Jasa · tanpa stok</div>')
          : `${p.wholesale > 0 ? `<div class="p-card-wholesale">Grosir ${rupiah(p.wholesale)} · min ${p.wholesaleMin}</div>` : ''}
        <div class="p-card-stock">${p.stock <= 0 ? 'Stok habis' : `Stok ${p.stock} ${esc(p.unit)}`}</div>`}
      </button>`;
  }).join('');
}

function refreshPOS() {
  renderCart();
  renderPosGrid();
}

function addToCart(id) {
  const p = findProduct(id);
  if (!p) return;
  const service = isService(p);
  if (!service && p.stock <= 0) { toast('Stok barang habis', 'error'); return; }
  const item = cart.find((i) => i.productId === id);
  if (item) {
    if (!service && item.qty + 1 > p.stock) { toast('Stok tidak cukup', 'error'); return; }
    item.qty += 1;
  } else {
    cart.push({ productId: id, qty: 1 });
  }
  refreshPOS();
}

function changeQty(id, delta) {
  const item = cart.find((i) => i.productId === id);
  const p = findProduct(id);
  if (!item || !p) return;
  const next = item.qty + delta;
  if (next <= 0) { cart = cart.filter((i) => i.productId !== id); refreshPOS(); return; }
  if (!isService(p) && next > p.stock) { toast('Stok tidak cukup', 'error'); return; }
  item.qty = next;
  refreshPOS();
}

function setQty(id, qty) {
  const item = cart.find((i) => i.productId === id);
  const p = findProduct(id);
  if (!item || !p) return;
  if (!isFinite(qty) || qty <= 0) { cart = cart.filter((i) => i.productId !== id); refreshPOS(); return; }
  if (!isService(p) && qty > p.stock) { toast(`Stok ${p.name} tinggal ${p.stock}`, 'error'); item.qty = p.stock; }
  else item.qty = qty;
  refreshPOS();
}

function removeFromCart(id) {
  cart = cart.filter((i) => i.productId !== id);
  refreshPOS();
}

function renderCart() {
  const box = document.getElementById('posCart');
  if (!box) return;
  const { lines, total, qty } = cartDetails();

  if (!lines.length) {
    box.innerHTML = `
      <div class="cart-head"><h3>Pesanan</h3></div>
      <div class="cart-empty">
        <div class="cart-empty-icon">🛒</div>
        <p>Belum ada item.</p>
        <p class="muted small">Pilih barang atau jasa di sebelah kiri.</p>
      </div>`;
    return;
  }

  box.innerHTML = `
    <div class="cart-head">
      <h3>Pesanan <span class="muted" style="font-weight:500">(${qty} item)</span></h3>
      <button class="btn sm ghost danger-text" data-clear-cart>Kosongkan</button>
    </div>
    <div class="cart-items">
      ${lines.map((l) => {
        const p = l.product;
        const service = isService(p);
        const tierHint = !service && p.wholesale > 0
          ? (l.type === 'Grosir'
            ? `Harga grosir aktif (min ${p.wholesaleMin})`
            : `Beli ${p.wholesaleMin}+ dapat harga grosir ${rupiah(p.wholesale)}`)
          : '';
        return `
          <div class="cart-item">
            <div class="ci-main">
              <div class="ci-name">${esc(p.name)}${service ? ' <span class="tag">Jasa</span>' : ''}</div>
              <div class="ci-sub">${rupiah(l.price)} · per ${esc(p.unit || 'pcs')} ${service ? '' : `<span class="tag ${l.type === 'Grosir' ? 'tag-wholesale' : ''}">${l.type}</span>`}</div>
              ${tierHint ? `<div class="ci-hint">${tierHint}</div>` : ''}
            </div>
            <div class="ci-right">
              <div class="stepper">
                <button type="button" data-dec="${p.id}" aria-label="Kurangi">−</button>
                <input data-qty="${p.id}" type="number" min="1" ${service ? '' : `max="${p.stock}"`} value="${l.qty}">
                <button type="button" data-inc="${p.id}" aria-label="Tambah">+</button>
              </div>
              <div class="ci-total">${rupiah(l.total)}</div>
              <button type="button" class="ci-remove" data-remove="${p.id}" aria-label="Hapus">&times;</button>
            </div>
          </div>`;
      }).join('')}
    </div>
    <div class="cart-foot">
      <div class="cart-total-row"><span>Total</span><strong id="cartTotal">${rupiah(total)}</strong></div>
      <div class="field">
        <label>Pelanggan${posMethod === 'Utang' ? ' *' : ' (opsional)'}</label>
        <select class="select" id="posCustomer">
          <option value="">Umum / tanpa pelanggan</option>
          ${(state.customers || []).map((c) => {
            const d = customerDebt(c.id);
            return `<option value="${c.id}" ${posCustomerId === c.id ? 'selected' : ''}>${esc(c.name)}${d > 0 ? ` · utang ${rupiah(d)}` : ''}</option>`;
          }).join('')}
          ${isGuest() ? '' : '<option value="__new">+ Pelanggan baru...</option>'}
        </select>
      </div>
      <div class="field">
        <label>Metode pembayaran</label>
        <select class="select" id="posMethod">
          ${['Tunai', 'QRIS', 'Transfer', 'Utang'].map((m) => `<option ${posMethod === m ? 'selected' : ''}>${m}</option>`).join('')}
        </select>
      </div>
      <div id="posPayment"></div>
      <div class="field">
        <label>Catatan (opsional)</label>
        <input class="input" id="posNote" value="${esc(posNote)}" placeholder="Contoh: titipan Bu Ani">
      </div>
      ${isGuest()
        ? `<div class="guest-note">Mode tamu: Anda hanya bisa melihat. Transaksi tidak bisa disimpan.</div>
           <button class="btn block" type="button" disabled>Mode tamu (baca-saja)</button>`
        : '<button class="btn primary block" data-checkout id="posPayBtn">Selesaikan Transaksi</button>'}
    </div>`;

  renderPosPayment(total);
}

function renderPosPayment(total) {
  const box = document.getElementById('posPayment');
  if (!box) return;
  if (posMethod === 'Utang') {
    const c = findCustomer(posCustomerId);
    box.innerHTML = c
      ? `<div class="cart-change">Utang dicatat atas nama <strong>${esc(c.name)}</strong>. Sisa utang setelah transaksi ini: ${rupiah(customerDebt(c.id) + total)}.</div>`
      : '<div class="cart-change"><span class="out">Pilih pelanggan dulu. Utang hanya bisa dicatat untuk pelanggan yang terdaftar.</span></div>';
    return;
  }
  if (posMethod !== 'Tunai') {
    box.innerHTML = `<div class="cart-change">Pembayaran ${esc(posMethod)}: uang diterima sesuai total.</div>`;
    return;
  }
  box.innerHTML = `
    <div class="field" style="margin-bottom:8px">
      <label>Uang diterima</label>
      <input class="input" id="posCash" type="number" min="0" step="1" value="${esc(posCash)}" placeholder="0">
    </div>
    <div class="cart-change" id="posChange">${changeInfo(total)}</div>`;
}

function changeInfo(total) {
  const cash = num(posCash);
  if (cash <= 0) return 'Kembalian: —';
  if (cash < total) return `<span class="out">Uang kurang ${rupiah(total - cash)}</span>`;
  return `Kembalian: <strong>${rupiah(cash - total)}</strong>`;
}

function updatePosPayment() {
  const { total } = cartDetails();
  const el = document.getElementById('posChange');
  if (el) el.innerHTML = changeInfo(total);
}

function checkout() {
  if (isGuest()) { toast('Mode tamu hanya bisa melihat data', 'error'); return; }
  const { lines, total } = cartDetails();
  if (!lines.length) { toast('Pesanan masih kosong', 'error'); return; }
  for (const l of lines) {
    if (!isService(l.product) && l.qty > l.product.stock) {
      toast(`Stok ${l.product.name} tidak cukup`, 'error');
      return;
    }
  }
  let cash = 0;
  let change = 0;
  const customer = posMethod === 'Utang' ? findCustomer(posCustomerId) : (findCustomer(posCustomerId) || null);
  if (posMethod === 'Utang' && !customer) {
    toast('Pilih pelanggan dulu untuk transaksi utang', 'error');
    return;
  }
  if (posMethod === 'Tunai') {
    cash = num(posCash);
    if (cash < total) { toast('Uang diterima kurang dari total', 'error'); return; }
    change = cash - total;
  }

  const code = nextTrxCode();
  const trx = {
    id: uid('trx'),
    code,
    date: new Date().toISOString(),
    method: posMethod,
    customerId: customer ? customer.id : '',
    customerName: customer ? customer.name : '',
    items: lines.map((l) => ({
      productId: l.product.id,
      name: l.product.name,
      unit: l.product.unit,
      type: isService(l.product) ? 'jasa' : 'barang',
      qty: l.qty,
      price: l.price,
      priceType: l.type,
      cost: Number(l.product.cost) || 0
    })),
    total,
    cash,
    change,
    note: posNote.trim()
  };

  lines.forEach((l) => {
    // Jasa tidak memakai stok, jadi tidak membuat catatan stok.
    if (isService(l.product)) return;
    const before = l.product.stock;
    l.product.stock -= l.qty;
    recordStockMove({
      product: l.product, type: 'sale', qty: -l.qty, before, after: l.product.stock,
      note: `Penjualan ${code}`, ref: trx.id, date: trx.date
    });
  });
  state.transactions.unshift(trx);
  // Transaksi utang belum menghasilkan uang masuk. Kas masuk dicatat saat pelunasan.
  if (posMethod !== 'Utang') {
    state.cashflows.unshift({
      id: uid('cf'),
      date: todayStr(),
      direction: 'in',
      kind: 'sale',
      category: 'Penjualan',
      note: `Penjualan ${code}${trx.note ? ' · ' + trx.note : ''}`,
      amount: total,
      ref: trx.id
    });
  }
  save();

  cart = [];
  posCash = '';
  posNote = '';
  posCustomerId = '';
  renderPOS();
  toast(`Transaksi ${code} berhasil`);
  openReceiptModal(trx);
}

function receiptHTML(trx) {
  return `
    <div class="receipt">
      <div class="r-center">
        <strong>AWAY FOTOCOPY</strong>
        <div>Toko ATK &amp; Fotocopy</div>
      </div>
      <div class="r-line"></div>
      <div class="r-row"><span>No</span><span>${esc(trx.code)}</span></div>
      <div class="r-row"><span>Waktu</span><span>${fmtDateTime(trx.date)}</span></div>
      <div class="r-row"><span>Bayar</span><span>${esc(trx.method)}</span></div>
      ${trx.customerName ? `<div class="r-row"><span>Pelanggan</span><span>${esc(trx.customerName)}</span></div>` : ''}
      <div class="r-line"></div>
      ${trx.items.map((it) => `
        <div class="r-item">
          <div>${esc(it.name)}${itemType(it) === 'jasa' ? ' (Jasa)' : ''}</div>
          <div class="r-row">
            <span>${it.qty}${it.unit ? ' ' + esc(it.unit) : ''} x ${rupiah(it.price)}${it.priceType === 'Grosir' ? ' (grosir)' : ''}</span>
            <span>${rupiah(it.qty * it.price)}</span>
          </div>
        </div>`).join('')}
      <div class="r-line"></div>
      <div class="r-row r-total"><span>Total</span><span>${rupiah(trx.total)}</span></div>
      ${trx.method === 'Tunai' ? `
        <div class="r-row"><span>Tunai</span><span>${rupiah(trx.cash)}</span></div>
        <div class="r-row"><span>Kembali</span><span>${rupiah(trx.change)}</span></div>` : ''}
      ${trx.method === 'Utang' ? `
        <div class="r-row"><span>Sudah dibayar</span><span>${rupiah(trxPaid(trx))}</span></div>
        <div class="r-row"><span>Sisa utang</span><span>${rupiah(trxDebt(trx))}</span></div>` : ''}
      ${trx.note ? `<div class="r-note">Catatan: ${esc(trx.note)}</div>` : ''}
      <div class="r-line"></div>
      <div class="r-center">Terima kasih sudah berbelanja</div>
    </div>`;
}

function openReceiptModal(trx) {
  openModal({
    title: 'Transaksi Berhasil',
    html: `
      ${receiptHTML(trx)}
      <div class="receipt-actions">
        <button class="btn" id="printReceipt">Cetak Struk</button>
        <button class="btn primary" data-close-modal>Tutup</button>
      </div>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#printReceipt').addEventListener('click', () => {
        printHTML(`<div class="print-receipt">${receiptHTML(trx)}</div>`);
      });
    }
  });
}

// =========================================================
// DETAIL TRANSAKSI
// =========================================================
function findTrx(id) {
  return state.transactions.find((t) => t.id === id) || null;
}

// Buka detail satu transaksi berdasarkan id atau data transaksinya.
function openTrxDetailModal(trxOrId) {
  const trx = typeof trxOrId === 'string' ? findTrx(trxOrId) : trxOrId;
  if (!trx) { toast('Transaksi tidak ditemukan', 'error'); return; }

  const totalQty = sum(trx.items, (i) => i.qty);
  const itemRows = trx.items.map((it) => `
    <tr>
      <td>
        <strong>${esc(it.name)}</strong> <span class="badge ${itemType(it) === 'jasa' ? 'primary' : 'subtle'}">${typeLabel(itemType(it))}</span>
        <div class="muted small">${itemType(it) === 'jasa' ? 'Harga jasa' : (it.priceType === 'Grosir' ? 'Harga grosir' : 'Harga eceran')} · per ${esc(it.unit || 'pcs')}</div>
      </td>
      <td class="num">${it.qty}</td>
      <td class="num">${rupiah(it.price)}</td>
      <td class="num"><strong>${rupiah(it.qty * it.price)}</strong></td>
    </tr>`).join('');

  const rows = [
    `<div class="list-row"><span class="muted">Total item</span><strong>${trx.items.length} jenis · ${totalQty} item</strong></div>`,
    `<div class="list-row"><span class="muted">Total belanja</span><strong>${rupiah(trx.total)}</strong></div>`,
    ...(trx.method === 'Tunai' ? [
      `<div class="list-row"><span class="muted">Tunai diterima</span><span>${rupiah(trx.cash)}</span></div>`,
      `<div class="list-row"><span class="muted">Kembalian</span><span>${rupiah(trx.change)}</span></div>`
    ] : []),
    ...(trx.customerName ? [`<div class="list-row"><span class="muted">Pelanggan</span><span>${esc(trx.customerName)}</span></div>`] : []),
    ...(trx.method === 'Utang' ? [
      `<div class="list-row"><span class="muted">Sudah dibayar</span><span>${rupiah(trxPaid(trx))}</span></div>`,
      `<div class="list-row"><span class="muted">Sisa utang</span><strong>${trxDebt(trx) > 0 ? rupiah(trxDebt(trx)) : 'Lunas'}</strong></div>`
    ] : []),
    ...(trx.note ? [`<div class="list-row"><span class="muted">Catatan</span><span>${esc(trx.note)}</span></div>`] : [])
  ].join('');

  openModal({
    title: `Detail Transaksi ${trx.code}`,
    wide: true,
    html: `
      <div class="trx-meta">
        <div><span class="muted small">Kode</span><strong class="mono">${esc(trx.code)}</strong></div>
        <div><span class="muted small">Waktu</span><strong>${fmtDateTime(trx.date)}</strong></div>
        <div><span class="muted small">Pembayaran</span><span class="badge">${esc(trx.method)}</span></div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Item</th><th class="num">Jumlah</th><th class="num">Harga</th><th class="num">Subtotal</th></tr></thead>
          <tbody>${itemRows}</tbody>
        </table>
      </div>
      <div class="trx-totals">${rows}</div>
      <div class="receipt-actions">
        ${trx.method === 'Utang' && trxDebt(trx) > 0 && !isGuest() ? `<button class="btn primary" id="detailPayDebt">Bayar Utang</button>` : ''}
        <button class="btn" id="detailPrint">Cetak Struk</button>
        <button class="btn primary" data-close-modal>Tutup</button>
      </div>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#detailPrint').addEventListener('click', () => {
        printHTML(`<div class="print-receipt">${receiptHTML(trx)}</div>`);
      });
      const payBtn = body.querySelector('#detailPayDebt');
      if (payBtn) payBtn.addEventListener('click', () => openDebtPayModal(trx.id, () => openTrxDetailModal(trx.id)));
    }
  });
}

// =========================================================
// TRANSAKSI
// =========================================================
function renderTransactions() {
  const now = new Date();
  const today = todayStr(now);
  const month = today.slice(0, 7);
  const daysAgoStr = (n) => {
    const d = new Date(now);
    d.setDate(d.getDate() - n);
    return todayStr(d);
  };
  const weekStart = daysAgoStr(6);

  const q = trxQuery.trim().toLowerCase();
  const list = state.transactions.filter((t) => {
    const ds = dateOf(t.date);
    if (trxMethod !== 'all' && t.method !== trxMethod) return false;
    if (trxPeriod === 'today' && ds !== today) return false;
    if (trxPeriod === 'week' && (ds < weekStart || ds > today)) return false;
    if (trxPeriod === 'month' && !ds.startsWith(month)) return false;
    if (!q) return true;
    const itemNames = (t.items || []).map((i) => i.name).join(' ');
    return `${t.code} ${t.method} ${t.customerName || ''} ${t.note || ''} ${itemNames}`.toLowerCase().includes(q);
  }).sort((a, b) => String(b.date).localeCompare(String(a.date)));

  const filteredTotal = sum(list, (t) => t.total);

  view.innerHTML = `
    <div class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Transaksi</h2>
          <p class="muted small">Semua penjualan tercatat di sini.</p>
        </div>
        <a class="btn sm primary" href="#/kasir">+ Transaksi Baru</a>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <input id="trxSearch" class="input" placeholder="Cari kode, barang, atau catatan..." value="${esc(trxQuery)}">
        </div>
        <select id="trxMethodFilter" class="select">
          <option value="all" ${trxMethod === 'all' ? 'selected' : ''}>Semua Pembayaran</option>
          <option value="Tunai" ${trxMethod === 'Tunai' ? 'selected' : ''}>Tunai</option>
          <option value="QRIS" ${trxMethod === 'QRIS' ? 'selected' : ''}>QRIS</option>
          <option value="Transfer" ${trxMethod === 'Transfer' ? 'selected' : ''}>Transfer</option>
          <option value="Utang" ${trxMethod === 'Utang' ? 'selected' : ''}>Utang</option>
        </select>
        <select id="trxPeriodFilter" class="select">
          <option value="all" ${trxPeriod === 'all' ? 'selected' : ''}>Semua Tanggal</option>
          <option value="today" ${trxPeriod === 'today' ? 'selected' : ''}>Hari Ini</option>
          <option value="week" ${trxPeriod === 'week' ? 'selected' : ''}>7 Hari Terakhir</option>
          <option value="month" ${trxPeriod === 'month' ? 'selected' : ''}>Bulan Ini</option>
        </select>
      </div>
      ${list.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Kode</th><th>Waktu</th><th>Item</th><th>Bayar</th><th class="num">Total</th><th class="right">Aksi</th></tr></thead>
            <tbody>
              ${list.map((t) => `
                <tr>
                  <td class="mono">${esc(t.code)}</td>
                  <td style="white-space:nowrap">${fmtDateTime(t.date)}</td>
                  <td class="muted">${t.items.length} jenis · ${sum(t.items, (i) => i.qty)} item${t.customerName ? `<div class="small">${esc(t.customerName)}</div>` : ''}${t.note ? `<div class="small">${esc(t.note)}</div>` : ''}</td>
                  <td><span class="badge ${t.method === 'Utang' ? 'warn' : ''}">${esc(t.method)}</span></td>
                  <td class="num"><strong>${rupiah(t.total)}</strong></td>
                  <td class="right"><button class="btn sm ghost" data-trx-detail="${t.id}">Detail</button></td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="muted small" style="margin-top:12px">Ditampilkan: ${list.length} transaksi · total ${rupiah(filteredTotal)}</p>`
        : '<div class="empty">Tidak ada transaksi yang cocok.</div>'}
    </div>`;

  document.getElementById('trxSearch').addEventListener('input', (e) => {
    trxQuery = e.target.value;
    renderTransactions();
  });
  document.getElementById('trxMethodFilter').addEventListener('change', (e) => {
    trxMethod = e.target.value;
    renderTransactions();
  });
  document.getElementById('trxPeriodFilter').addEventListener('change', (e) => {
    trxPeriod = e.target.value;
    renderTransactions();
  });
  // Fokus kembali ke kolom pencarian setelah render ulang.
  if (trxQuery) {
    const inp = document.getElementById('trxSearch');
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }

  view.querySelectorAll('[data-trx-detail]').forEach((btn) => {
    btn.addEventListener('click', () => openTrxDetailModal(btn.dataset.trxDetail));
  });
}

// =========================================================
// LAPORAN
// =========================================================
// Penjualan, modal (harga beli barang), dan laba kotor satu transaksi.
function trxProfit(t) {
  const revenue = Number(t.total) || 0;
  const cost = sum(t.items || [], (i) => {
    const own = Number(i.cost);
    const c = i.cost != null && i.cost !== '' && isFinite(own)
      ? own
      : Number((findProduct(i.productId) || {}).cost) || 0;
    return c * (Number(i.qty) || 0);
  });
  return { revenue, cost, profit: revenue - cost };
}

function renderReports() {
  const now = new Date();
  const today = todayStr(now);
  const month = today.slice(0, 7);
  const monday = new Date(now);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weekStart = todayStr(monday);
  const monthStart = `${month}-01`;

  const periodStats = (from, to) => {
    const list = state.transactions.filter((t) => {
      const ds = dateOf(t.date);
      return ds >= from && ds <= to;
    });
    const acc = { count: list.length, revenue: 0, cost: 0, profit: 0, goodsRevenue: 0, serviceRevenue: 0 };
    list.forEach((t) => {
      const p = trxProfit(t);
      acc.revenue += p.revenue;
      acc.cost += p.cost;
      acc.profit += p.profit;
      (t.items || []).forEach((it) => {
        const sale = (Number(it.price) || 0) * (Number(it.qty) || 0);
        if (itemType(it) === 'jasa') acc.serviceRevenue += sale;
        else acc.goodsRevenue += sale;
      });
    });
    return acc;
  };

  const dayStat = periodStats(today, today);
  const weekStat = periodStats(weekStart, today);
  const monthStat = periodStats(monthStart, today);

  const statCard = (label, stat, rangeText) => `
    <div class="stat-card">
      <span class="stat-label">${label}</span>
      <span class="stat-value ${stat.profit >= 0 ? 'in' : 'out'}">${rupiah(stat.profit)}</span>
      <span class="stat-sub">Penjualan ${rupiah(stat.revenue)} · modal ${rupiah(stat.cost)}</span>
      <span class="stat-sub">Barang ${rupiah(stat.goodsRevenue)} · Jasa ${rupiah(stat.serviceRevenue)}</span>
      <span class="stat-sub">${rangeText} · ${stat.count} transaksi</span>
    </div>`;

  // Rincian laba 7 hari terakhir, dari yang terbaru.
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const ds = todayStr(d);
    days.push({ date: ds, ...periodStats(ds, ds) });
  }

  // Barang terlaris untuk periode yang dipilih.
  const topTrx = state.transactions.filter((t) => {
    const ds = dateOf(t.date);
    if (reportTopPeriod === 'today') return ds === today;
    if (reportTopPeriod === 'week') return ds >= weekStart && ds <= today;
    if (reportTopPeriod === 'month') return ds >= monthStart && ds <= today;
    return true;
  });
  const byProduct = new Map();
  topTrx.forEach((t) => {
    (t.items || []).forEach((it) => {
      const key = it.productId || it.name;
      const qty = Number(it.qty) || 0;
      const sale = (Number(it.price) || 0) * qty;
      const own = Number(it.cost);
      const unitCost = it.cost != null && it.cost !== '' && isFinite(own)
        ? own
        : Number((findProduct(it.productId) || {}).cost) || 0;
      const row = byProduct.get(key) || { name: it.name, type: itemType(it), unit: it.unit || 'pcs', qty: 0, revenue: 0, profit: 0 };
      row.qty += qty;
      row.revenue += sale;
      row.profit += sale - unitCost * qty;
      byProduct.set(key, row);
    });
  });
  const topProducts = [...byProduct.values()]
    .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
    .slice(0, 10);

  view.innerHTML = `
    <div class="stats-grid stats-3">
      ${statCard('Laba Kotor Hari Ini', dayStat, fmtDate(today))}
      ${statCard('Laba Kotor Minggu Ini', weekStat, `${fmtDate(weekStart)} – ${fmtDate(today)}`)}
      ${statCard('Laba Kotor Bulan Ini', monthStat, `${fmtDate(monthStart)} – ${fmtDate(today)}`)}
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <h2>Rincian Laba per Hari</h2>
          <p class="muted small">7 hari terakhir. Laba kotor = penjualan − modal (barang atau bahan jasa).</p>
        </div>
      </div>
      <div class="table-wrap">
        <table class="table">
          <thead><tr><th>Tanggal</th><th class="num">Transaksi</th><th class="num">Penjualan</th><th class="num">Modal</th><th class="num">Laba Kotor</th></tr></thead>
          <tbody>
            ${days.map((d) => `
              <tr>
                <td style="white-space:nowrap">${fmtDate(d.date)}</td>
                <td class="num">${d.count}</td>
                <td class="num">${rupiah(d.revenue)}</td>
                <td class="num">${rupiah(d.cost)}</td>
                <td class="num ${d.profit < 0 ? 'out' : 'in'}"><strong>${rupiah(d.profit)}</strong></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head">
        <div>
          <h2>Barang &amp; Jasa Terlaris</h2>
          <p class="muted small">10 barang atau jasa dengan jumlah terjual terbanyak.</p>
        </div>
        <select id="reportTopPeriod" class="select">
          <option value="today" ${reportTopPeriod === 'today' ? 'selected' : ''}>Hari Ini</option>
          <option value="week" ${reportTopPeriod === 'week' ? 'selected' : ''}>Minggu Ini</option>
          <option value="month" ${reportTopPeriod === 'month' ? 'selected' : ''}>Bulan Ini</option>
          <option value="all" ${reportTopPeriod === 'all' ? 'selected' : ''}>Semua Waktu</option>
        </select>
      </div>
      ${topProducts.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>#</th><th>Jenis</th><th>Nama</th><th class="num">Terjual</th><th class="num">Penjualan</th><th class="num">Laba Kotor</th></tr></thead>
            <tbody>
              ${topProducts.map((p, i) => `
                <tr>
                  <td class="mono">${i + 1}</td>
                  <td><span class="badge ${p.type === 'jasa' ? 'primary' : 'subtle'}">${typeLabel(p.type)}</span></td>
                  <td><strong>${esc(p.name)}</strong></td>
                  <td class="num">${p.qty} ${esc(p.unit)}</td>
                  <td class="num">${rupiah(p.revenue)}</td>
                  <td class="num ${p.profit < 0 ? 'out' : 'in'}">${rupiah(p.profit)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>` : '<div class="empty">Belum ada penjualan pada periode ini.</div>'}
    </div>`;

  document.getElementById('reportTopPeriod').addEventListener('change', (e) => {
    reportTopPeriod = e.target.value;
    renderReports();
  });
}

// =========================================================
// PELANGGAN & UTANG
// =========================================================
function renderCustomers() {
  const month = todayStr().slice(0, 7);
  const customers = state.customers || [];
  const totalDebt = sum(customers, (c) => customerDebt(c.id));
  const withDebt = customers.filter((c) => customerDebt(c.id) > 0).length;
  const openTrx = state.transactions.filter((t) => trxDebt(t) > 0).length;
  const paidMonth = sum((state.debtPayments || []).filter((p) => dateOf(p.date).startsWith(month)), (p) => Number(p.amount) || 0);

  const q = customerQuery.trim().toLowerCase();
  const list = customers
    .filter((c) => !q || `${c.name} ${c.phone || ''} ${c.note || ''}`.toLowerCase().includes(q))
    .map((c) => ({ c, debt: customerDebt(c.id) }))
    .sort((a, b) => b.debt - a.debt || a.c.name.localeCompare(b.c.name));

  view.innerHTML = `
    <div class="stats-grid stats-3">
      <div class="stat-card">
        <span class="stat-label">Total Utang</span>
        <span class="stat-value ${totalDebt > 0 ? 'out' : ''}">${rupiah(totalDebt)}</span>
        <span class="stat-sub">${openTrx} transaksi belum lunas</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Pelanggan Berutang</span>
        <span class="stat-value">${withDebt}</span>
        <span class="stat-sub">Dari ${customers.length} pelanggan terdaftar</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Pelunasan Bulan Ini</span>
        <span class="stat-value in">${rupiah(paidMonth)}</span>
        <span class="stat-sub">Uang masuk dari pembayaran utang</span>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Pelanggan</h2>
          <p class="muted small">Simpan catatan pelanggan dan pantau utangnya.</p>
        </div>
        <button class="btn primary" id="addCustomer">+ Pelanggan Baru</button>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <input id="customerSearch" class="input" placeholder="Cari nama, telepon, atau catatan..." value="${esc(customerQuery)}">
        </div>
      </div>
      ${list.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Pelanggan</th><th>Catatan</th><th class="num">Utang</th><th class="right">Aksi</th></tr></thead>
            <tbody>
              ${list.map(({ c, debt }) => `
                <tr>
                  <td>
                    <strong>${esc(c.name)}</strong>
                    ${c.phone ? `<div class="muted small">${esc(c.phone)}</div>` : ''}
                  </td>
                  <td class="muted small">${c.note ? esc(c.note).replace(/\n/g, '<br>') : '-'}</td>
                  <td class="num">${debt > 0 ? `<strong class="out">${rupiah(debt)}</strong>` : '<span class="muted small">Tidak ada utang</span>'}</td>
                  <td class="right" style="white-space:nowrap">
                    <button class="btn sm ghost" data-detail-cust="${c.id}">Detail</button>
                    <button class="btn sm ghost" data-edit-cust="${c.id}">Ubah</button>
                    <button class="btn sm ghost danger-text" data-del-cust="${c.id}">Hapus</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`
        : `<div class="empty">${q ? 'Pelanggan tidak ditemukan.' : 'Belum ada pelanggan. Tambahkan pelanggan pertama.'}</div>`}
    </div>`;

  document.getElementById('addCustomer').addEventListener('click', () => openCustomerForm(null));
  document.getElementById('customerSearch').addEventListener('input', (e) => {
    customerQuery = e.target.value;
    renderCustomers();
  });
  if (customerQuery) {
    const inp = document.getElementById('customerSearch');
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }

  const table = view.querySelector('.table-wrap');
  if (table) {
    table.onclick = (e) => {
      const t = e.target.closest('[data-detail-cust],[data-edit-cust],[data-del-cust]');
      if (!t) return;
      if (t.dataset.detailCust) openCustomerDetail(t.dataset.detailCust);
      else if (t.dataset.editCust) {
        const c = findCustomer(t.dataset.editCust);
        if (c) openCustomerForm(c);
      } else if (t.dataset.delCust) deleteCustomer(t.dataset.delCust);
    };
  }
}

// Form tambah/ubah pelanggan. onSaved dipakai bila form dibuka dari Kasir atau detail pelanggan.
function openCustomerForm(cust, onSaved) {
  const c = cust || null;
  openModal({
    title: c ? 'Ubah Pelanggan' : 'Tambah Pelanggan',
    html: `
      <form id="customerForm" class="form-grid">
        <div class="field span-2">
          <label>Nama pelanggan *</label>
          <input class="input" name="name" required maxlength="60" value="${esc(c ? c.name : '')}" placeholder="Contoh: Bu Ani">
        </div>
        <div class="field span-2">
          <label>No. telepon (opsional)</label>
          <input class="input" name="phone" maxlength="30" value="${esc(c ? c.phone || '' : '')}" placeholder="Contoh: 0812-3456-7890">
        </div>
        <div class="field span-2">
          <label>Catatan (opsional)</label>
          <textarea class="input" name="note" rows="3" maxlength="500" placeholder="Contoh: langganan kertas HVS, bayar awal bulan">${esc(c ? c.note || '' : '')}</textarea>
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">${c ? 'Simpan Perubahan' : 'Simpan Pelanggan'}</button>
        </div>
      </form>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#customerForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const name = String(fd.get('name') || '').trim();
        const phone = String(fd.get('phone') || '').trim();
        const note = String(fd.get('note') || '').trim();
        if (!name) { toast('Nama pelanggan wajib diisi', 'error'); return; }
        if ((state.customers || []).some((x) => x.id !== (c ? c.id : '') && x.name.toLowerCase() === name.toLowerCase())) {
          toast('Pelanggan dengan nama itu sudah ada', 'error');
          return;
        }
        let saved;
        if (c) {
          c.name = name;
          c.phone = phone;
          c.note = note;
          // Perbarui nama pelanggan di transaksi dan pembayaran utang lama.
          state.transactions.forEach((t) => { if (t.customerId === c.id) t.customerName = name; });
          state.debtPayments.forEach((p) => { if (p.customerId === c.id) { p.customerName = name; p.trxCode = p.trxCode || ''; } });
          saved = c;
        } else {
          saved = { id: uid('cust'), name, phone, note, createdAt: new Date().toISOString() };
          state.customers.push(saved);
        }
        save();
        closeModal();
        toast(c ? 'Data pelanggan diperbarui' : 'Pelanggan ditambahkan');
        if (onSaved) onSaved(saved);
        else render();
      });
    }
  });
}

function openCustomerDetail(id) {
  const c = findCustomer(id);
  if (!c) { toast('Pelanggan tidak ditemukan', 'error'); return; }
  const debtTrxs = state.transactions
    .filter((t) => t.customerId === c.id && trxDebt(t) > 0)
    .sort(byDateDesc);
  const payments = (state.debtPayments || [])
    .filter((p) => p.customerId === c.id)
    .sort(byDateDesc);
  const totalDebt = sum(debtTrxs, trxDebt);

  const debtRows = debtTrxs.map((t) => `
    <tr>
      <td>
        <button class="btn sm ghost" data-open-trx="${t.id}" style="padding:2px 6px;font-family:monospace">${esc(t.code)}</button>
        <div class="muted small">${fmtDateTime(t.date)}</div>
      </td>
      <td class="num">${rupiah(t.total)}</td>
      <td class="num">${rupiah(trxPaid(t))}</td>
      <td class="num"><strong class="out">${rupiah(trxDebt(t))}</strong></td>
      <td class="right"><button class="btn sm primary" data-pay-debt="${t.id}">Bayar</button></td>
    </tr>`).join('');

  const payRows = payments.length
    ? payments.slice(0, 10).map((p) => `
        <div class="list-row">
          <div>
            <div style="font-weight:600;font-size:13px">${esc(p.trxCode || 'Pembayaran utang')}</div>
            <div class="muted small">${fmtDateTime(p.date)}${p.note ? ' · ' + esc(p.note) : ''}</div>
          </div>
          <strong class="in">${rupiah(p.amount)}</strong>
        </div>`).join('')
    : '<div class="empty">Belum ada pembayaran utang.</div>';

  openModal({
    title: `Pelanggan ${c.name}`,
    wide: true,
    html: `
      <div class="trx-meta">
        <div><span class="muted small">Telepon</span><strong>${c.phone ? esc(c.phone) : '-'}</strong></div>
        <div><span class="muted small">Total utang</span><strong class="${totalDebt > 0 ? 'out' : ''}">${rupiah(totalDebt)}</strong></div>
        <div><span class="muted small">Transaksi</span><strong>${state.transactions.filter((t) => t.customerId === c.id).length}</strong></div>
      </div>
      ${c.note ? `<div class="list-row" style="margin-bottom:12px"><span class="muted">Catatan</span><span style="text-align:right">${esc(c.note).replace(/\n/g, '<br>')}</span></div>` : ''}
      <h3 style="font-size:14px;margin:12px 0 8px">Utang Belum Lunas</h3>
      ${debtTrxs.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Transaksi</th><th class="num">Total</th><th class="num">Dibayar</th><th class="num">Sisa</th><th></th></tr></thead>
            <tbody>${debtRows}</tbody>
          </table>
        </div>` : '<div class="empty">Tidak ada utang yang belum lunas.</div>'}
      <h3 style="font-size:14px;margin:16px 0 8px">Riwayat Pembayaran Utang</h3>
      <div class="list-plain">${payRows}</div>
      <div class="receipt-actions">
        <button class="btn" id="custEditBtn">Ubah Data</button>
        <button class="btn primary" data-close-modal>Tutup</button>
      </div>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#custEditBtn').addEventListener('click', () => {
        openCustomerForm(c, () => openCustomerDetail(c.id));
      });
      body.querySelectorAll('[data-open-trx]').forEach((b) => {
        b.addEventListener('click', () => openTrxDetailModal(b.dataset.openTrx));
      });
      body.querySelectorAll('[data-pay-debt]').forEach((b) => {
        b.addEventListener('click', () => openDebtPayModal(b.dataset.payDebt, () => openCustomerDetail(c.id)));
      });
    }
  });
}

function openDebtPayModal(trxId, onDone) {
  const trx = findTrx(trxId);
  if (!trx) { toast('Transaksi tidak ditemukan', 'error'); return; }
  const remaining = trxDebt(trx);
  if (remaining <= 0) { toast('Utang transaksi ini sudah lunas'); return; }
  const paid = trxPaid(trx);

  openModal({
    title: `Bayar Utang ${trx.code}`,
    html: `
      <div class="trx-totals" style="margin-bottom:12px">
        <div class="list-row"><span class="muted">Pelanggan</span><span>${trx.customerName ? esc(trx.customerName) : '-'}</span></div>
        <div class="list-row"><span class="muted">Total belanja</span><span>${rupiah(trx.total)}</span></div>
        <div class="list-row"><span class="muted">Sudah dibayar</span><span>${rupiah(paid)}</span></div>
        <div class="list-row"><span class="muted">Sisa utang</span><strong>${rupiah(remaining)}</strong></div>
      </div>
      <form id="debtPayForm" class="form-grid">
        <div class="field">
          <label>Jumlah dibayar *</label>
          <input class="input" name="amount" type="number" min="1" max="${remaining}" step="1" value="${remaining}" required>
        </div>
        <div class="field">
          <label>Catatan (opsional)</label>
          <input class="input" name="note" maxlength="120" placeholder="Contoh: cicilan pertama">
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">Simpan Pembayaran</button>
        </div>
      </form>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#debtPayForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const amount = Math.floor(num(fd.get('amount')));
        const note = String(fd.get('note') || '').trim();
        if (amount <= 0) { toast('Jumlah harus lebih dari 0', 'error'); return; }
        if (amount > remaining) { toast(`Jumlah melebihi sisa utang (${rupiah(remaining)})`, 'error'); return; }
        state.debtPayments.unshift({
          id: uid('dp'),
          date: new Date().toISOString(),
          customerId: trx.customerId || '',
          customerName: trx.customerName || '',
          trxId: trx.id,
          trxCode: trx.code,
          amount,
          note
        });
        state.cashflows.unshift({
          id: uid('cf'),
          date: todayStr(),
          direction: 'in',
          kind: 'debt',
          category: 'Pelunasan Utang',
          note: `Pelunasan ${trx.code}${trx.customerName ? ' · ' + trx.customerName : ''}${note ? ' · ' + note : ''}`,
          amount,
          ref: trx.id
        });
        save();
        closeModal();
        toast(amount >= remaining ? 'Utang lunas' : 'Pembayaran utang dicatat');
        render();
        if (onDone) onDone();
      });
    }
  });
}

function deleteCustomer(id) {
  const c = findCustomer(id);
  if (!c) return;
  const debt = customerDebt(id);
  if (debt > 0) {
    toast(`Pelanggan masih punya utang ${rupiah(debt)}. Lunasi dulu sebelum dihapus.`, 'error');
    return;
  }
  if (!window.confirm(`Hapus pelanggan "${c.name}"? Riwayat transaksinya tetap tersimpan.`)) return;
  state.customers = state.customers.filter((x) => x.id !== id);
  if (posCustomerId === id) posCustomerId = '';
  save();
  toast('Pelanggan dihapus');
  renderCustomers();
}

// =========================================================
// CADANGAN & EKSPOR
// =========================================================
function csvCell(v) {
  const s = String(v ?? '');
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

// Susun CSV dengan pemisah titik koma agar langsung rapi di Excel berbahasa Indonesia.
function makeCSV(headers, rows) {
  const lines = [headers, ...rows].map((r) => r.map(csvCell).join(';'));
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

function downloadFile(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exportCSV(kind) {
  const st = todayStr();
  const base = `away-fotocopy-${kind}-${st}.csv`;
  const timeOf = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };
  const moveType = { in: 'Masuk', out: 'Keluar', adjust: 'Penyesuaian', sale: 'Penjualan' };

  if (kind === 'barang') {
    const rows = state.products.filter((p) => !isService(p)).map((p) => [
      p.sku || '', p.name, p.barcode || '', catName(p.categoryId), p.unit || '',
      p.cost || 0, p.retail || 0, p.wholesale || 0, p.wholesaleMin || 0,
      p.stock || 0, minStockOf(p)
    ]);
    downloadFile(base, makeCSV(
      ['Kode', 'Nama Barang', 'Barcode', 'Kategori', 'Satuan', 'Harga Modal', 'Harga Eceran', 'Harga Grosir', 'Min Grosir', 'Stok', 'Stok Minimal'],
      rows
    ), 'text/csv;charset=utf-8');
  } else if (kind === 'jasa') {
    const rows = state.products.filter(isService).map((p) => [
      p.sku || '', p.name, catName(p.categoryId), p.unit || '', p.cost || 0, p.retail || 0, p.note || ''
    ]);
    downloadFile(base, makeCSV(
      ['Kode', 'Nama Jasa', 'Kategori', 'Satuan', 'Modal Bahan', 'Harga', 'Keterangan'],
      rows
    ), 'text/csv;charset=utf-8');
  } else if (kind === 'kategori') {
    const rows = state.categories.map((c) => [
      c.name, typeLabel(c.type), state.products.filter((p) => p.categoryId === c.id).length
    ]);
    downloadFile(base, makeCSV(['Nama Kategori', 'Jenis', 'Jumlah Item'], rows), 'text/csv;charset=utf-8');
  } else if (kind === 'transaksi') {
    const rows = [];
    state.transactions.forEach((t) => {
      (t.items || []).forEach((it) => {
        const qty = Number(it.qty) || 0;
        const price = Number(it.price) || 0;
        const own = Number(it.cost);
        const unitCost = it.cost != null && it.cost !== '' && isFinite(own)
          ? own
          : Number((findProduct(it.productId) || {}).cost) || 0;
        const jenis = itemType(it);
        rows.push([
          t.code, dateOf(t.date), timeOf(t.date), t.method, t.customerName || '', typeLabel(jenis), it.name, it.qty, it.unit || '',
          jenis === 'jasa' ? 'Jasa' : (it.priceType === 'Grosir' ? 'Grosir' : 'Eceran'), price, qty * price, unitCost, qty * price - unitCost * qty,
          t.total, t.note || ''
        ]);
      });
    });
    rows.sort((a, b) => String(b[1] + b[2]).localeCompare(String(a[1] + a[2])));
    downloadFile(base, makeCSV(
      ['Kode Transaksi', 'Tanggal', 'Jam', 'Pembayaran', 'Pelanggan', 'Jenis', 'Nama Item', 'Jumlah', 'Satuan', 'Jenis Harga', 'Harga', 'Subtotal', 'Modal Satuan', 'Laba', 'Total Transaksi', 'Catatan'],
      rows
    ), 'text/csv;charset=utf-8');
  } else if (kind === 'kas') {
    const rows = state.cashflows.map((f) => [
      f.date, f.direction === 'in' ? 'Masuk' : 'Keluar', f.category, f.note || '', f.amount || 0
    ]).sort((a, b) => String(b[0]).localeCompare(String(a[0])));
    downloadFile(base, makeCSV(['Tanggal', 'Jenis', 'Kategori', 'Keterangan', 'Jumlah'], rows), 'text/csv;charset=utf-8');
  } else if (kind === 'stok') {
    const rows = (state.stockMoves || []).map((m) => [
      dateOf(m.date), timeOf(m.date), m.name, moveType[m.type] || m.type, m.qty, m.before, m.after, m.note || ''
    ]);
    downloadFile(base, makeCSV(
      ['Tanggal', 'Jam', 'Barang', 'Jenis', 'Perubahan Stok', 'Stok Sebelum', 'Stok Sesudah', 'Keterangan'],
      rows
    ), 'text/csv;charset=utf-8');
  } else if (kind === 'pelanggan') {
    const rows = (state.customers || []).map((c) => [
      c.name, c.phone || '', String(c.note || '').replace(/\r?\n/g, ' '), customerDebt(c.id)
    ]).sort((a, b) => b[3] - a[3]);
    downloadFile(base, makeCSV(['Nama Pelanggan', 'No. Telepon', 'Catatan', 'Sisa Utang'], rows), 'text/csv;charset=utf-8');
  }
}

function exportBackup() {
  const payload = { exportedAt: new Date().toISOString(), ...state };
  downloadFile(
    `away-fotocopy-cadangan-${todayStr()}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

function renderBackup() {
  const items = [
    { kind: 'barang', label: 'Barang', desc: `${state.products.filter((p) => !isService(p)).length} barang` },
    { kind: 'jasa', label: 'Jasa', desc: `${state.products.filter(isService).length} jasa` },
    { kind: 'transaksi', label: 'Transaksi', desc: `${state.transactions.length} transaksi` },
    { kind: 'kas', label: 'Alur Kas', desc: `${state.cashflows.length} catatan kas` },
    { kind: 'stok', label: 'Riwayat Stok', desc: `${(state.stockMoves || []).length} riwayat` },
    { kind: 'kategori', label: 'Kategori', desc: `${state.categories.length} kategori` },
    { kind: 'pelanggan', label: 'Pelanggan & Utang', desc: `${(state.customers || []).length} pelanggan` }
  ];

  view.innerHTML = `
    <div class="card">
      <div class="card-head">
        <div>
          <h2>Ekspor Data (CSV)</h2>
          <p class="muted small">File CSV bisa dibuka di Excel, LibreOffice, atau Google Sheets. Pemisah kolom memakai titik koma.</p>
        </div>
      </div>
      <div class="list-plain">
        ${items.map((it) => `
          <div class="list-row">
            <div>
              <div style="font-weight:600;font-size:13px">${it.label}</div>
              <div class="muted small">${esc(it.desc)}</div>
            </div>
            <button class="btn sm" data-export-csv="${it.kind}">Unduh CSV</button>
          </div>`).join('')}
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head">
        <div>
          <h2>Cadangan Penuh</h2>
          <p class="muted small">Satu file JSON berisi semua data toko: kategori, barang, jasa, transaksi, alur kas, riwayat stok, dan nomor transaksi. Simpan file ini di tempat aman.</p>
        </div>
        <button class="btn primary" id="exportBackup">Unduh Cadangan</button>
      </div>
    </div>

    <div class="card" style="margin-top:16px">
      <div class="card-head">
        <div>
          <h2>Pulihkan Data dari Cadangan</h2>
          <p class="muted small">Pilih file JSON yang diunduh dari tombol Unduh Cadangan. Semua data di server akan diganti dengan isi file itu. Kamu akan diminta konfirmasi sebelum data ditimpa.</p>
        </div>
        <button class="btn" id="pickRestoreFile" type="button">Pilih File Cadangan</button>
        <input type="file" id="restoreFile" accept=".json,application/json" hidden />
      </div>
    </div>

    <p class="muted small" style="margin-top:12px">Data toko tetap tersimpan di server. File unduhan hanya salinan untuk berjaga-jaga.</p>`;

  view.querySelectorAll('[data-export-csv]').forEach((btn) => {
    btn.addEventListener('click', () => {
      exportCSV(btn.dataset.exportCsv);
      toast('File CSV diunduh');
    });
  });
  document.getElementById('exportBackup').addEventListener('click', () => {
    exportBackup();
    toast('Cadangan penuh diunduh');
  });

  const fileInput = document.getElementById('restoreFile');
  document.getElementById('pickRestoreFile').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = '';
    if (!file) return;
    let text;
    try {
      text = await file.text();
    } catch (e) {
      toast('File tidak dapat dibaca.', 'error');
      return;
    }
    const parsed = parseBackupFile(text);
    if (parsed.error) {
      toast(parsed.error, 'error');
      return;
    }
    openRestoreConfirm(parsed, file.name);
  });
}

// Periksa isi file cadangan sebelum dipakai untuk memulihkan data.
function parseBackupFile(text) {
  let raw;
  try {
    raw = JSON.parse(String(text).replace(/^\uFEFF/, ''));
  } catch (e) {
    return { error: 'File bukan JSON yang valid.' };
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { error: 'Isi file cadangan tidak dikenali.' };
  }
  const src = raw.data && typeof raw.data === 'object' && !Array.isArray(raw.data) && !Array.isArray(raw.products)
    ? raw.data
    : raw;
  const names = { categories: 'kategori', products: 'barang', transactions: 'transaksi', cashflows: 'alur kas' };
  for (const key of Object.keys(names)) {
    if (!Array.isArray(src[key])) {
      return { error: `File cadangan tidak lengkap: data ${names[key]} tidak ditemukan.` };
    }
  }
  if (src.stockMoves != null && !Array.isArray(src.stockMoves)) {
    return { error: 'File cadangan tidak lengkap: riwayat stok tidak valid.' };
  }
  if (src.customers != null && !Array.isArray(src.customers)) {
    return { error: 'File cadangan tidak lengkap: data pelanggan tidak valid.' };
  }
  if (src.debtPayments != null && !Array.isArray(src.debtPayments)) {
    return { error: 'File cadangan tidak lengkap: pembayaran utang tidak valid.' };
  }
  const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
  if (src.products.some((p) => !isObj(p) || !p.id || !p.name)) {
    return { error: 'File cadangan rusak: ada barang tanpa kode atau nama.' };
  }
  if (src.transactions.some((t) => !isObj(t) || !t.id || !t.code || !Array.isArray(t.items))) {
    return { error: 'File cadangan rusak: ada transaksi yang tidak lengkap.' };
  }
  if (src.categories.some((c) => !isObj(c) || !c.id || !c.name)) {
    return { error: 'File cadangan rusak: ada kategori yang tidak lengkap.' };
  }
  if (src.cashflows.some((f) => !isObj(f))) {
    return { error: 'File cadangan rusak: ada catatan kas yang tidak valid.' };
  }
  return {
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    data: {
      version: Number(src.version) || 1,
      categories: src.categories,
      products: src.products,
      transactions: src.transactions,
      cashflows: src.cashflows,
      stockMoves: Array.isArray(src.stockMoves) ? src.stockMoves : [],
      customers: Array.isArray(src.customers) ? src.customers : [],
      debtPayments: Array.isArray(src.debtPayments) ? src.debtPayments : [],
      counters: isObj(src.counters) ? src.counters : { trx: src.transactions.length }
    }
  };
}

function openRestoreConfirm(parsed, fileName) {
  const d = parsed.data;
  let backupDate = '';
  if (parsed.exportedAt) {
    const dt = new Date(parsed.exportedAt);
    if (!isNaN(dt.getTime())) backupDate = fmtDateTime(dt.toISOString());
  }
  openModal({
    title: 'Pulihkan Data dari Cadangan?',
    html: `
      <p style="margin-top:0">File: <strong>${esc(fileName)}</strong>${backupDate ? `<br><span class="muted small">Dibuat ${esc(backupDate)}</span>` : ''}</p>
      <div class="trx-meta" style="margin-bottom:12px">
        <div><span class="muted">Kategori</span><strong>${d.categories.length}</strong></div>
        <div><span class="muted">Barang</span><strong>${d.products.filter((p) => p.type !== 'jasa').length}</strong></div>
        <div><span class="muted">Jasa</span><strong>${d.products.filter((p) => p.type === 'jasa').length}</strong></div>
        <div><span class="muted">Transaksi</span><strong>${d.transactions.length}</strong></div>
        <div><span class="muted">Alur kas</span><strong>${d.cashflows.length}</strong></div>
        <div><span class="muted">Riwayat stok</span><strong>${d.stockMoves.length}</strong></div>
        <div><span class="muted">Pelanggan</span><strong>${d.customers.length}</strong></div>
      </div>
      <p class="muted small">Data di server saat ini: ${state.categories.length} kategori, ${state.products.filter((p) => !isService(p)).length} barang, ${state.products.filter(isService).length} jasa, ${state.transactions.length} transaksi, ${state.cashflows.length} catatan kas.</p>
      <p style="color:var(--danger);font-weight:600;margin-bottom:0">Semua data di server akan diganti dengan isi file ini. Tindakan ini tidak bisa dibatalkan.</p>
      <div class="form-actions">
        <button type="button" class="btn" id="cancelRestore">Batal</button>
        <button type="button" class="btn primary" id="confirmRestore">Ya, Pulihkan Data</button>
      </div>`,
    onMount(body) {
      body.querySelector('#cancelRestore').addEventListener('click', closeModal);
      const ok = body.querySelector('#confirmRestore');
      ok.addEventListener('click', async () => {
        ok.disabled = true;
        ok.textContent = 'Memulihkan...';
        try {
          await restoreState(d);
          closeModal();
          render();
          toast('Data berhasil dipulihkan dari cadangan');
        } catch (e) {
          if (e && e.unauthorized) return;
          ok.disabled = false;
          ok.textContent = 'Ya, Pulihkan Data';
          toast(e && e.message ? e.message : 'Gagal memulihkan data. Periksa koneksi internet.', 'error');
        }
      });
    }
  });
}

// =========================================================
// BARANG
// =========================================================
function renderProducts() {
  const isJasa = productType === 'jasa';
  view.innerHTML = `
    <div class="card">
      <div class="chips" id="prodTabs">
        <button class="chip ${!isJasa ? 'active' : ''}" data-ptype="barang">Barang</button>
        <button class="chip ${isJasa ? 'active' : ''}" data-ptype="jasa">Jasa</button>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <div class="search-field">
            <input id="prodSearch" class="input" placeholder="${isJasa ? 'Cari nama atau keterangan jasa...' : 'Cari nama, SKU, atau barcode...'}" value="${esc(productQuery)}">
            ${isJasa ? '' : `<button type="button" class="search-scan" id="prodScanBtn" aria-label="Pindai barcode dengan kamera" title="Pindai barcode">${SCAN_ICON}</button>`}
          </div>
        </div>
        <select id="prodCat" class="select">${catOptions(productCategory, productType)}</select>
        ${isGuest() ? '' : `<button class="btn primary" id="addProductBtn">+ Tambah ${isJasa ? 'Jasa' : 'Barang'}</button>`}
      </div>
      <div id="productTable"></div>
    </div>`;

  renderProductTable();

  document.getElementById('prodTabs').addEventListener('click', (e) => {
    const t = e.target.closest('[data-ptype]');
    if (!t || t.dataset.ptype === productType) return;
    productType = t.dataset.ptype;
    productQuery = '';
    productCategory = 'all';
    renderProducts();
  });
  document.getElementById('prodSearch').addEventListener('input', (e) => {
    productQuery = e.target.value;
    renderProductTable();
  });
  document.getElementById('prodCat').addEventListener('change', (e) => {
    productCategory = e.target.value;
    renderProductTable();
  });
  const scanBtn = document.getElementById('prodScanBtn');
  if (scanBtn) scanBtn.addEventListener('click', () => openBarcodeScanner((code) => {
    productQuery = code;
    const inp = document.getElementById('prodSearch');
    if (inp) inp.value = code;
    renderProductTable();
    const found = state.products.some((p) => !isService(p) &&
      ((p.barcode || '').toLowerCase() === code.toLowerCase() || (p.sku || '').toLowerCase() === code.toLowerCase()));
    if (!found) toast('Barcode tidak ada di daftar barang', 'error');
  }));
  const addBtn = document.getElementById('addProductBtn');
  if (addBtn) addBtn.addEventListener('click', () => openProductForm(null, productType));
}

function renderProductTable() {
  const box = document.getElementById('productTable');
  if (!box) return;
  const q = productQuery.trim().toLowerCase();
  const isJasa = productType === 'jasa';

  const list = state.products.filter((p) => {
    if ((p.type || 'barang') !== productType) return false;
    if (productCategory === 'none' && p.categoryId) return false;
    if (productCategory !== 'all' && productCategory !== 'none' && p.categoryId !== productCategory) return false;
    if (!q) return true;
    return p.name.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.barcode || '').toLowerCase().includes(q) ||
      (p.note || '').toLowerCase().includes(q);
  });

  if (!list.length) {
    box.innerHTML = `<div class="empty">Tidak ada ${isJasa ? 'jasa' : 'barang'} yang cocok.</div>`;
    return;
  }

  if (isJasa) {
    box.innerHTML = `
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Jasa</th>
              <th>Kategori</th>
              <th>Satuan</th>
              <th class="num">Harga</th>
              <th class="right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((p) => `
              <tr>
                <td>
                  <strong>${esc(p.name)}</strong>
                  ${p.note ? `<div class="muted small">${esc(p.note)}</div>` : ''}
                </td>
                <td>${p.categoryId && catName(p.categoryId) ? `<span class="badge">${esc(catName(p.categoryId))}</span>` : '<span class="muted">-</span>'}</td>
                <td>${esc(p.unit || 'jasa')}</td>
                <td class="num">${rupiah(p.retail)}</td>
                <td class="right actions">
                  <button class="btn sm ghost" data-label="${p.id}">Label</button>
                  ${isGuest() ? '' : `<button class="btn sm ghost" data-edit="${p.id}">Ubah</button>
                  <button class="btn sm ghost danger-text" data-del="${p.id}">Hapus</button>`}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  } else {
    box.innerHTML = `
      <div class="table-wrap">
        <table class="table">
          <thead>
            <tr>
              <th>Barang</th>
              <th>Kategori</th>
              <th>Barcode</th>
              <th class="num">Eceran</th>
              <th class="num">Grosir</th>
              <th class="num">Stok</th>
              <th class="right">Aksi</th>
            </tr>
          </thead>
          <tbody>
            ${list.map((p) => `
              <tr>
                <td>
                  <strong>${esc(p.name)}</strong>
                  <div class="muted small">${esc(p.sku || 'Tanpa SKU')} · ${esc(p.unit)}</div>
                </td>
                <td>${p.categoryId && catName(p.categoryId) ? `<span class="badge">${esc(catName(p.categoryId))}</span>` : '<span class="muted">-</span>'}</td>
                <td>
                  <div class="barcode-mini">${barcodeSVG(p.barcode, { height: 26 })}</div>
                  <div class="mono tiny muted">${esc(p.barcode)}</div>
                </td>
                <td class="num">${rupiah(p.retail)}</td>
                <td class="num">
                  ${p.wholesale > 0
                    ? `${rupiah(p.wholesale)}<div class="muted small">min ${p.wholesaleMin} ${esc(p.unit)}</div>`
                    : '<span class="muted">-</span>'}
                </td>
                <td class="num">
                  ${stockStatus(p) === 'out'
                    ? '<span class="badge danger">Habis</span>'
                    : stockStatus(p) === 'low'
                      ? `<span class="badge warn">${p.stock} ${esc(p.unit)}</span>`
                      : `${p.stock} ${esc(p.unit)}`}
                </td>
                <td class="right actions">
                  <button class="btn sm ghost" data-label="${p.id}">Label</button>
                  ${isGuest() ? '' : `<button class="btn sm ghost" data-edit="${p.id}">Ubah</button>
                  <button class="btn sm ghost danger-text" data-del="${p.id}">Hapus</button>`}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>`;
  }

  box.onclick = (e) => {
    const t = e.target.closest('[data-edit],[data-label],[data-del]');
    if (!t) return;
    if (t.dataset.edit) openProductForm(t.dataset.edit);
    else if (t.dataset.label) openLabelModal(t.dataset.label);
    else if (t.dataset.del) deleteProduct(t.dataset.del);
  };
}

function openProductForm(id, type = 'barang') {
  if (isGuest()) { toast('Mode tamu hanya bisa melihat data', 'error'); return; }
  const p = id ? findProduct(id) : null;
  const kind = p ? (p.type || 'barang') : type;
  if (kind === 'jasa') { openServiceForm(p); return; }
  const isEdit = !!p;

  openModal({
    title: isEdit ? 'Ubah Barang' : 'Tambah Barang',
    wide: true,
    html: `
      <form id="productForm" class="form-grid">
        <div class="field span-2">
          <label>Nama barang *</label>
          <input class="input" name="name" required value="${esc(p?.name || '')}" placeholder="Contoh: Pulpen Standard AE7">
        </div>
        <div class="field">
          <label>Kategori</label>
          <select class="select" name="categoryId">
            <option value="">— Tanpa kategori —</option>
            ${state.categories.filter((c) => (c.type || 'barang') === 'barang').map((c) => `<option value="${c.id}" ${p?.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label>Satuan</label>
          <input class="input" name="unit" value="${esc(p?.unit || 'pcs')}" placeholder="pcs / lembar / rim">
        </div>
        <div class="field">
          <label>SKU</label>
          <input class="input" name="sku" value="${esc(p?.sku || '')}" placeholder="Boleh kosong">
        </div>
        <div class="field">
          <label>Stok</label>
          ${isEdit
            ? `<input class="input" value="${p.stock} ${esc(p.unit || '')}" disabled>
               <small class="hint">Stok barang lama diubah lewat menu <a href="#/stok" style="color:var(--primary);font-weight:600">Stok</a> (Barang Masuk, Barang Keluar, atau Sesuaikan Stok).</small>`
            : `<input class="input" type="number" name="stock" min="0" step="1" value="0">
               <small class="hint">Stok awal. Perubahan stok berikutnya lewat menu Stok.</small>`}
        </div>
        <div class="field span-2">
          <label>Stok minimal</label>
          <input class="input" type="number" name="minStock" min="0" step="1" value="${p ? minStockOf(p) : 5}">
          <small class="hint">Barang ditandai stok menipis jika stok sama dengan atau di bawah angka ini.</small>
        </div>
        <div class="field span-2">
          <label>Barcode</label>
          <div class="input-row">
            <input class="input mono" name="barcode" id="pfBarcode" value="${esc(p?.barcode || generateBarcode())}" placeholder="Scan atau isi manual">
            <button type="button" class="btn" id="pfScanBarcode" aria-label="Pindai barcode dengan kamera" title="Pindai barcode">${SCAN_ICON}<span>Scan</span></button>
            <button type="button" class="btn" id="pfGenBarcode">Acak</button>
          </div>
          <small class="hint">Gunakan huruf besar, angka, dan tanda - . / + % $ (format Code 39).</small>
        </div>
        <div class="field">
          <label>Harga modal</label>
          <input class="input" type="number" name="cost" min="0" step="1" value="${p?.cost ?? ''}" placeholder="0">
        </div>
        <div class="field">
          <label>Harga eceran *</label>
          <input class="input" type="number" name="retail" min="0" step="1" required value="${p?.retail ?? ''}" placeholder="0">
        </div>
        <div class="field">
          <label>Harga grosir</label>
          <input class="input" type="number" name="wholesale" min="0" step="1" value="${p?.wholesale ?? ''}" placeholder="Kosongkan jika tidak ada">
        </div>
        <div class="field">
          <label>Minimal pembelian grosir</label>
          <input class="input" type="number" name="wholesaleMin" min="1" step="1" value="${p?.wholesaleMin ?? ''}" placeholder="Contoh: 12">
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">${isEdit ? 'Simpan Perubahan' : 'Tambah Barang'}</button>
        </div>
      </form>`,
    onMount(body) {
      body.querySelector('#pfGenBarcode').addEventListener('click', () => {
        body.querySelector('#pfBarcode').value = generateBarcode();
      });
      body.querySelector('#pfScanBarcode').addEventListener('click', () => {
        openBarcodeScanner((code) => {
          const input = document.getElementById('pfBarcode');
          if (input) input.value = code;
        });
      });
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));

      const form = body.querySelector('#productForm');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get('name') || '').trim();
        const retail = num(fd.get('retail'));
        let wholesale = num(fd.get('wholesale'));
        let wholesaleMin = Math.floor(num(fd.get('wholesaleMin')));
        // Stok barang lama hanya diubah lewat menu Stok; form ini hanya mengisi stok awal barang baru.
        const stock = isEdit ? p.stock : Math.max(0, Math.floor(num(fd.get('stock'))));
        const minStock = Math.max(0, Math.floor(num(fd.get('minStock'))));
        let barcode = normalizeBarcode(fd.get('barcode'));

        if (!name) { toast('Nama barang wajib diisi', 'error'); return; }
        if (retail <= 0) { toast('Harga eceran harus lebih dari 0', 'error'); return; }
        if (wholesale <= 0) {
          wholesale = 0;
          wholesaleMin = 0;
        } else if (wholesaleMin < 1) {
          wholesaleMin = 1;
        }
        if (!barcode) barcode = generateBarcode();
        if (state.products.some((x) => x.barcode === barcode && x.id !== p?.id)) {
          toast('Barcode sudah dipakai barang lain', 'error');
          return;
        }

        const data = {
          type: 'barang',
          name,
          categoryId: fd.get('categoryId') || '',
          unit: String(fd.get('unit') || '').trim() || 'pcs',
          sku: String(fd.get('sku') || '').trim(),
          stock,
          minStock,
          barcode,
          cost: num(fd.get('cost')),
          retail,
          wholesale,
          wholesaleMin
        };

        if (isEdit) {
          Object.assign(p, data);
          toast('Barang diperbarui');
        } else {
          state.products.unshift({ id: uid('p'), ...data, createdAt: new Date().toISOString() });
          toast('Barang ditambahkan');
        }
        save();
        closeModal();
        if (currentPage() === 'stok') renderStock();
        else renderProducts();
      });
    }
  });
}

function openServiceForm(p) {
  const isEdit = !!p;

  openModal({
    title: isEdit ? 'Ubah Jasa' : 'Tambah Jasa',
    html: `
      <form id="serviceForm" class="form-grid">
        <div class="field span-2">
          <label>Nama jasa *</label>
          <input class="input" name="name" required value="${esc(p?.name || '')}" placeholder="Contoh: Fotokopi A4">
        </div>
        <div class="field">
          <label>Kategori jasa</label>
          <select class="select" name="categoryId">
            <option value="">— Tanpa kategori —</option>
            ${state.categories.filter((c) => (c.type || 'barang') === 'jasa').map((c) => `<option value="${c.id}" ${p?.categoryId === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
          </select>
          <small class="hint">Kategori jasa dibuat di menu Kategori dengan jenis Jasa.</small>
        </div>
        <div class="field">
          <label>Satuan</label>
          <input class="input" name="unit" value="${esc(p?.unit || 'lembar')}" placeholder="lembar / halaman / buku">
        </div>
        <div class="field">
          <label>Harga *</label>
          <input class="input" type="number" name="retail" min="0" step="1" required value="${p?.retail ?? ''}" placeholder="0">
        </div>
        <div class="field">
          <label>Modal bahan (opsional)</label>
          <input class="input" type="number" name="cost" min="0" step="1" value="${p?.cost ?? ''}" placeholder="0">
          <small class="hint">Dipakai untuk hitung laba. Kosongkan jika tidak ada.</small>
        </div>
        <div class="field span-2">
          <label>Keterangan (opsional)</label>
          <input class="input" name="note" maxlength="120" value="${esc(p?.note || '')}" placeholder="Contoh: hitam putih, kertas 70gsm">
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">${isEdit ? 'Simpan Perubahan' : 'Tambah Jasa'}</button>
        </div>
      </form>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      const form = body.querySelector('#serviceForm');
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        const name = String(fd.get('name') || '').trim();
        const retail = num(fd.get('retail'));
        if (!name) { toast('Nama jasa wajib diisi', 'error'); return; }
        if (retail <= 0) { toast('Harga jasa harus lebih dari 0', 'error'); return; }

        const data = {
          type: 'jasa',
          name,
          categoryId: fd.get('categoryId') || '',
          unit: String(fd.get('unit') || '').trim() || 'jasa',
          retail,
          cost: num(fd.get('cost')),
          note: String(fd.get('note') || '').trim(),
          stock: 0,
          minStock: 0,
          barcode: '',
          sku: '',
          wholesale: 0,
          wholesaleMin: 0
        };

        if (isEdit) {
          Object.assign(p, data);
          toast('Jasa diperbarui');
        } else {
          state.products.unshift({ id: uid('p'), ...data, createdAt: new Date().toISOString() });
          toast('Jasa ditambahkan');
        }
        save();
        closeModal();
        renderProducts();
      });
    }
  });
}

function deleteProduct(id) {
  if (isGuest()) { toast('Mode tamu hanya bisa melihat data', 'error'); return; }
  const p = findProduct(id);
  if (!p) return;
  const jenis = isService(p) ? 'jasa' : 'barang';
  if (!window.confirm(`Hapus ${jenis} "${p.name}"? Riwayat transaksi tidak berubah.`)) return;
  state.products = state.products.filter((x) => x.id !== id);
  cart = cart.filter((i) => i.productId !== id);
  save();
  toast(`${isService(p) ? 'Jasa' : 'Barang'} dihapus`);
  renderProductTable();
}

function labelHTML(p) {
  if (isService(p)) {
    return `
      <div class="label">
        <div class="label-tag">JASA</div>
        <div class="label-name">${esc(p.name)}</div>
        <div class="label-code">per ${esc(p.unit || 'jasa')}${p.note ? ` · ${esc(p.note)}` : ''}</div>
        <div class="label-price">${rupiah(p.retail)}</div>
      </div>`;
  }
  return `
    <div class="label">
      <div class="label-name">${esc(p.name)}</div>
      <div class="label-bc">${barcodeSVG(p.barcode, { height: 40 })}</div>
      <div class="label-code">${esc(p.barcode)}</div>
      <div class="label-price">${rupiah(p.retail)}${p.wholesale > 0 ? ` · Grosir ${rupiah(p.wholesale)} min ${p.wholesaleMin}` : ''}</div>
    </div>`;
}

function openLabelModal(id) {
  const p = findProduct(id);
  if (!p) return;
  openModal({
    title: isService(p) ? 'Cetak Label Harga Jasa' : 'Cetak Label Barcode',
    html: `
      <div class="label-preview">${labelHTML(p)}</div>
      <div class="field" style="margin-top:16px">
        <label>Jumlah label</label>
        <input class="input" type="number" id="labelCopies" min="1" max="60" value="8">
        <small class="hint">Label dicetak dalam grid 3 kolom. Maksimal 60 label per cetak.</small>
      </div>
      <div class="form-actions" style="margin-top:16px">
        <button type="button" class="btn" data-close-modal>Batal</button>
        <button type="button" class="btn primary" id="printLabels">Cetak Label</button>
      </div>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#printLabels').addEventListener('click', () => {
        const copies = Math.min(60, Math.max(1, Math.floor(num(body.querySelector('#labelCopies').value) || 1)));
        const html = Array.from({ length: copies }, () => labelHTML(p)).join('');
        printHTML(`<div class="print-labels">${html}</div>`);
      });
    }
  });
}

// =========================================================
// STOK
// =========================================================
const MOVE_LABEL = { in: 'Masuk', out: 'Keluar', adjust: 'Penyesuaian', sale: 'Penjualan' };
const MOVE_BADGE = { in: 'success', out: 'danger', adjust: 'warn', sale: 'primary' };

// Catat satu perubahan stok ke riwayat stok.
function recordStockMove({ product, type, qty, before, after, note = '', ref = '', date = new Date().toISOString() }) {
  state.stockMoves = state.stockMoves || [];
  state.stockMoves.unshift({
    id: uid('sm'),
    date,
    productId: product.id,
    name: product.name,
    unit: product.unit,
    type,
    qty,
    before,
    after,
    note,
    ref
  });
  if (state.stockMoves.length > 2000) state.stockMoves.length = 2000;
}

function refreshAfterStockChange() {
  closeModal();
  if (currentPage() === 'stok') renderStock();
  else if (currentPage() === 'barang') renderProductTable();
  else render();
}

function renderStock() {
  const products = state.products.filter((p) => !isService(p));
  const lowCount = products.filter((p) => stockStatus(p) === 'low').length;
  const outCount = products.filter((p) => stockStatus(p) === 'out').length;
  const totalQty = sum(products, (p) => p.stock);
  const stockValue = sum(products, (p) => p.stock * (Number(p.cost) || 0));

  view.innerHTML = `
    <div class="stats-grid">
      <div class="stat-card">
        <span class="stat-label">Nilai stok (modal)</span>
        <span class="stat-value">${rupiah(stockValue)}</span>
        <span class="stat-sub">Stok × harga modal</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Total stok</span>
        <span class="stat-value">${totalQty}</span>
        <span class="stat-sub">${products.length} barang</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Stok menipis</span>
        <span class="stat-value">${lowCount}</span>
        <span class="stat-sub">Sudah sampai batas minimal</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Stok habis</span>
        <span class="stat-value ${outCount ? 'out' : ''}">${outCount}</span>
        <span class="stat-sub">Perlu segera diisi</span>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <h2>Daftar Stok Barang</h2>
          <p class="muted small">Catat barang masuk, barang keluar, dan sesuaikan stok fisik.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="stockOutBtn" type="button">− Barang Keluar</button>
          <button class="btn primary" id="stockInBtn" type="button">+ Barang Masuk</button>
        </div>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <input id="stockSearch" class="input" placeholder="Cari nama, SKU, atau barcode..." value="${esc(stockQuery)}">
        </div>
        <select id="stockFilter" class="select">
          <option value="all" ${stockFilter === 'all' ? 'selected' : ''}>Semua Stok</option>
          <option value="low" ${stockFilter === 'low' ? 'selected' : ''}>Stok Menipis</option>
          <option value="out" ${stockFilter === 'out' ? 'selected' : ''}>Stok Habis</option>
        </select>
      </div>
      <div id="stockTable"></div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <h2>Riwayat Stok</h2>
          <p class="muted small">50 perubahan stok terakhir.</p>
        </div>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <input id="moveSearch" class="input" placeholder="Cari nama barang atau keterangan..." value="${esc(moveQuery)}">
        </div>
      </div>
      <div id="moveTable"></div>
    </div>`;

  renderStockTable();
  renderMoveTable();

  document.getElementById('stockSearch').addEventListener('input', (e) => {
    stockQuery = e.target.value;
    renderStockTable();
  });
  document.getElementById('stockFilter').addEventListener('change', (e) => {
    stockFilter = e.target.value;
    renderStockTable();
  });
  document.getElementById('moveSearch').addEventListener('input', (e) => {
    moveQuery = e.target.value;
    renderMoveTable();
  });
  document.getElementById('stockInBtn').addEventListener('click', () => openStockForm(null, 'in'));
  document.getElementById('stockOutBtn').addEventListener('click', () => openStockForm(null, 'out'));

  const stockBox = document.getElementById('stockTable');
  stockBox.onclick = (e) => {
    const t = e.target.closest('[data-stock-in],[data-stock-out],[data-stock-adjust]');
    if (!t) return;
    if (t.dataset.stockIn) openStockForm(t.dataset.stockIn, 'in');
    else if (t.dataset.stockOut) openStockForm(t.dataset.stockOut, 'out');
    else if (t.dataset.stockAdjust) openStockAdjustForm(t.dataset.stockAdjust);
  };
}

function renderStockTable() {
  const box = document.getElementById('stockTable');
  if (!box) return;
  const q = stockQuery.trim().toLowerCase();
  const list = state.products.filter((p) => {
    if (isService(p)) return false;
    const st = stockStatus(p);
    if (stockFilter === 'low' && st !== 'low') return false;
    if (stockFilter === 'out' && st !== 'out') return false;
    if (!q) return true;
    return p.name.toLowerCase().includes(q) ||
      (p.sku || '').toLowerCase().includes(q) ||
      (p.barcode || '').toLowerCase().includes(q);
  });

  if (!list.length) {
    box.innerHTML = '<div class="empty">Tidak ada barang yang cocok.</div>';
    return;
  }

  box.innerHTML = `
    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>Barang</th>
            <th>Kategori</th>
            <th class="num">Stok</th>
            <th class="num">Minimal</th>
            <th>Status</th>
            <th class="right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((p) => {
            const st = stockStatus(p);
            return `
              <tr>
                <td>
                  <strong>${esc(p.name)}</strong>
                  <div class="muted small">${esc(p.sku || 'Tanpa SKU')} · ${esc(p.unit)}</div>
                </td>
                <td>${p.categoryId && catName(p.categoryId) ? `<span class="badge">${esc(catName(p.categoryId))}</span>` : '<span class="muted">-</span>'}</td>
                <td class="num"><strong>${p.stock}</strong> ${esc(p.unit)}</td>
                <td class="num muted">${minStockOf(p)} ${esc(p.unit)}</td>
                <td>${st === 'out'
                  ? '<span class="badge danger">Habis</span>'
                  : st === 'low'
                    ? '<span class="badge warn">Menipis</span>'
                    : '<span class="badge success">Aman</span>'}</td>
                <td class="right actions">
                  <button class="btn sm ghost" data-stock-in="${p.id}">+ Masuk</button>
                  <button class="btn sm ghost" data-stock-out="${p.id}">− Keluar</button>
                  <button class="btn sm ghost" data-stock-adjust="${p.id}">Sesuaikan</button>
                </td>
              </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>`;
}

function renderMoveTable() {
  const box = document.getElementById('moveTable');
  if (!box) return;
  const q = moveQuery.trim().toLowerCase();
  const list = (state.stockMoves || []).filter((m) => {
    if (!q) return true;
    return `${m.name} ${m.note || ''}`.toLowerCase().includes(q);
  }).slice(0, 50);

  if (!list.length) {
    box.innerHTML = '<div class="empty">Belum ada riwayat stok.</div>';
    return;
  }

  box.innerHTML = `
    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>Waktu</th>
            <th>Barang</th>
            <th>Jenis</th>
            <th class="num">Perubahan</th>
            <th class="num">Sisa</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${list.map((m) => `
            <tr>
              <td style="white-space:nowrap">${fmtDateTime(m.date)}</td>
              <td><strong>${esc(m.name)}</strong></td>
              <td><span class="badge ${MOVE_BADGE[m.type] || 'subtle'}">${MOVE_LABEL[m.type] || 'Stok'}</span></td>
              <td class="num"><span class="${m.qty > 0 ? 'in' : 'out'}">${m.qty > 0 ? '+' : ''}${m.qty}</span></td>
              <td class="num">${m.after} ${esc(m.unit || '')}</td>
              <td class="muted">${esc(m.note || '-')}</td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function productSelectOptions(selectedId) {
  return state.products.filter((p) => !isService(p)).map((p) => (
    `<option value="${p.id}" ${selectedId === p.id ? 'selected' : ''}>${esc(p.name)} — stok ${p.stock} ${esc(p.unit)}</option>`
  )).join('');
}

function openStockForm(productId, type) {
  const goods = state.products.filter((p) => !isService(p));
  if (!goods.length) {
    toast('Belum ada barang. Tambahkan barang dulu di menu Barang.', 'error');
    return;
  }
  const isIn = type === 'in';
  const selected = productId || goods[0].id;
  const reasons = ['Rusak', 'Hilang', 'Pemakaian toko', 'Kedaluwarsa', 'Lainnya'];

  openModal({
    title: isIn ? 'Barang Masuk' : 'Barang Keluar',
    html: `
      <form id="stockForm" class="form-grid">
        <div class="field span-2">
          <label>Barang *</label>
          <select class="select" name="productId" required>${productSelectOptions(selected)}</select>
        </div>
        <div class="field">
          <label>Jumlah *</label>
          <input class="input" type="number" name="qty" min="1" step="1" required placeholder="0">
        </div>
        <div class="field">
          <label>Tanggal *</label>
          <input class="input" type="date" name="date" required value="${todayStr()}">
        </div>
        ${isIn ? `
        <div class="field span-2">
          <label>Total biaya pembelian (opsional)</label>
          <input class="input" type="number" name="cost" min="0" step="1" placeholder="0">
          <small class="hint">Jika diisi, otomatis dicatat sebagai kas keluar "Pembelian Stok".</small>
        </div>` : `
        <div class="field span-2">
          <label>Alasan *</label>
          <select class="select" name="reason">${reasons.map((r) => `<option>${r}</option>`).join('')}</select>
        </div>`}
        <div class="field span-2">
          <label>Keterangan</label>
          <input class="input" name="note" maxlength="120" placeholder="${isIn ? 'Contoh: beli dari supplier' : 'Opsional'}">
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">${isIn ? 'Simpan Barang Masuk' : 'Simpan Barang Keluar'}</button>
        </div>
      </form>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#stockForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const p = findProduct(String(fd.get('productId') || ''));
        if (!p) { toast('Barang tidak ditemukan', 'error'); return; }
        const qty = Math.floor(num(fd.get('qty')));
        if (qty <= 0) { toast('Jumlah harus lebih dari 0', 'error'); return; }
        const date = String(fd.get('date') || todayStr());
        const note = String(fd.get('note') || '').trim();

        if (isIn) {
          const before = p.stock;
          p.stock += qty;
          recordStockMove({
            product: p, type: 'in', qty, before, after: p.stock,
            note: note || 'Barang masuk'
          });
          const costTotal = num(fd.get('cost'));
          if (costTotal > 0) {
            state.cashflows.unshift({
              id: uid('cf'), date, direction: 'out', kind: 'stock',
              category: 'Pembelian Stok',
              note: `Tambah stok ${p.name} +${qty} ${p.unit}${note ? ' · ' + note : ''}`,
              amount: costTotal, ref: ''
            });
          }
          save();
          refreshAfterStockChange();
          toast(`Stok ${p.name} bertambah ${qty} ${p.unit}`);
        } else {
          if (qty > p.stock) {
            toast(`Stok ${p.name} tinggal ${p.stock} ${p.unit}`, 'error');
            return;
          }
          const reason = String(fd.get('reason') || 'Lainnya');
          const before = p.stock;
          p.stock -= qty;
          recordStockMove({
            product: p, type: 'out', qty: -qty, before, after: p.stock,
            note: reason + (note ? ' · ' + note : '')
          });
          save();
          refreshAfterStockChange();
          toast(`Stok ${p.name} berkurang ${qty} ${p.unit}`);
        }
      });
    }
  });
}

function openStockAdjustForm(productId) {
  const goods = state.products.filter((p) => !isService(p));
  if (!goods.length) {
    toast('Belum ada barang. Tambahkan barang dulu di menu Barang.', 'error');
    return;
  }
  const selected = productId || goods[0].id;
  const first = findProduct(selected);

  openModal({
    title: 'Sesuaikan Stok (Stok Opname)',
    html: `
      <form id="adjustForm" class="form-grid">
        <div class="field span-2">
          <label>Barang *</label>
          <select class="select" name="productId" id="adjProduct" required>${productSelectOptions(selected)}</select>
        </div>
        <div class="field span-2">
          <div class="cart-change" id="adjNow"></div>
        </div>
        <div class="field">
          <label>Stok fisik / baru *</label>
          <input class="input" type="number" name="stock" min="0" step="1" required id="adjStock" value="${first ? first.stock : 0}">
        </div>
        <div class="field">
          <label>Selisih</label>
          <div class="cart-change" id="adjDiff">—</div>
        </div>
        <div class="field span-2">
          <label>Keterangan</label>
          <input class="input" name="note" maxlength="120" placeholder="Contoh: hasil hitung ulang rak">
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">Simpan Penyesuaian</button>
        </div>
      </form>`,
    onMount(body) {
      const prodSel = body.querySelector('#adjProduct');
      const nowBox = body.querySelector('#adjNow');
      const diffBox = body.querySelector('#adjDiff');
      const stockInp = body.querySelector('#adjStock');
      const update = () => {
        const p = findProduct(prodSel.value);
        if (!p) return;
        nowBox.textContent = `Stok tercatat sekarang: ${p.stock} ${p.unit}`;
        const nv = Math.max(0, Math.floor(num(stockInp.value)));
        const d = nv - p.stock;
        diffBox.innerHTML = d === 0
          ? 'Tidak ada perubahan'
          : d > 0
            ? `<span class="in">+${d} ${esc(p.unit)}</span>`
            : `<span class="out">${d} ${esc(p.unit)}</span>`;
      };
      prodSel.addEventListener('change', () => {
        const p = findProduct(prodSel.value);
        if (p) stockInp.value = p.stock;
        update();
      });
      stockInp.addEventListener('input', update);
      update();

      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#adjustForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const p = findProduct(prodSel.value);
        if (!p) { toast('Barang tidak ditemukan', 'error'); return; }
        const nv = Math.max(0, Math.floor(num(stockInp.value)));
        const diff = nv - p.stock;
        if (diff === 0) { toast('Stok tidak berubah', 'error'); return; }
        const note = String(new FormData(e.target).get('note') || '').trim();
        const before = p.stock;
        p.stock = nv;
        recordStockMove({
          product: p, type: 'adjust', qty: diff, before, after: nv,
          note: note || 'Penyesuaian stok'
        });
        save();
        refreshAfterStockChange();
        toast(`Stok ${p.name} disesuaikan menjadi ${nv} ${p.unit}`);
      });
    }
  });
}

// =========================================================
// KATEGORI
// =========================================================
function renderCategories() {
  const cards = state.categories.map((c) => {
    const type = c.type || 'barang';
    const count = state.products.filter((p) => p.categoryId === c.id).length;
    return `
      <div class="cat-card">
        <div>
          <strong>${esc(c.name)}</strong> <span class="badge ${type === 'jasa' ? 'primary' : 'subtle'}">${typeLabel(type)}</span>
          <div class="muted small">${count} ${type === 'jasa' ? 'jasa' : 'barang'}</div>
        </div>
        <div class="cat-actions">
          <button class="btn sm ghost" data-edit-cat="${c.id}">Ubah</button>
          <button class="btn sm ghost danger-text" data-del-cat="${c.id}">Hapus</button>
        </div>
      </div>`;
  }).join('');

  view.innerHTML = `
    <div class="cat-layout">
      <div class="card">
        <div class="card-head">
          <div>
            <h2>Tambah Kategori</h2>
            <p class="muted small">Buat kategori sesuai kebutuhan toko.</p>
          </div>
        </div>
        <form id="catForm" class="inline-form">
          <input class="input" name="name" placeholder="Contoh: Alat Tulis" required maxlength="40">
          <select class="select" name="type">
            <option value="barang">Barang</option>
            <option value="jasa">Jasa</option>
          </select>
          <button class="btn primary" type="submit">+ Tambah</button>
        </form>
      </div>
      <div class="card">
        <div class="card-head">
          <div>
            <h2>Daftar Kategori</h2>
            <p class="muted small">${state.categories.length} kategori</p>
          </div>
        </div>
        ${state.categories.length
          ? `<div class="cat-grid" id="catGrid">${cards}</div>`
          : '<div class="empty">Belum ada kategori. Tambahkan kategori pertama.</div>'}
      </div>
    </div>`;

  document.getElementById('catForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = e.target.querySelector('input[name="name"]');
    const name = input.value.trim();
    const type = e.target.querySelector('select[name="type"]').value === 'jasa' ? 'jasa' : 'barang';
    if (!name) return;
    if (state.categories.some((c) => c.name.toLowerCase() === name.toLowerCase() && (c.type || 'barang') === type)) {
      toast('Kategori dengan nama itu sudah ada', 'error');
      return;
    }
    state.categories.push({ id: uid('cat'), name, type });
    save();
    toast('Kategori ditambahkan');
    renderCategories();
  });

  const grid = document.getElementById('catGrid');
  if (grid) {
    grid.onclick = (e) => {
      const t = e.target.closest('[data-edit-cat],[data-del-cat]');
      if (!t) return;
      if (t.dataset.editCat) openCategoryEdit(t.dataset.editCat);
      else if (t.dataset.delCat) deleteCategory(t.dataset.delCat);
    };
  }
}

function openCategoryEdit(id) {
  const c = state.categories.find((x) => x.id === id);
  if (!c) return;
  openModal({
    title: 'Ubah Kategori',
    html: `
      <form id="catEditForm" class="form-grid">
        <div class="field span-2">
          <label>Nama kategori *</label>
          <input class="input" name="name" required maxlength="40" value="${esc(c.name)}">
        </div>
        <div class="field span-2">
          <label>Jenis *</label>
          <select class="select" name="type">
            <option value="barang" ${(c.type || 'barang') === 'barang' ? 'selected' : ''}>Barang</option>
            <option value="jasa" ${c.type === 'jasa' ? 'selected' : ''}>Jasa</option>
          </select>
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">Simpan</button>
        </div>
      </form>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      body.querySelector('#catEditForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const name = String(fd.get('name') || '').trim();
        const type = String(fd.get('type') || 'barang') === 'jasa' ? 'jasa' : 'barang';
        if (!name) return;
        if (state.categories.some((x) => x.id !== c.id && x.name.toLowerCase() === name.toLowerCase() && (x.type || 'barang') === type)) {
          toast('Kategori dengan nama itu sudah ada', 'error');
          return;
        }
        c.name = name;
        c.type = type;
        save();
        closeModal();
        toast('Kategori diperbarui');
        renderCategories();
      });
    }
  });
}

function deleteCategory(id) {
  const c = state.categories.find((x) => x.id === id);
  if (!c) return;
  const used = state.products.filter((p) => p.categoryId === id).length;
  if (used > 0) {
    toast(`Kategori dipakai ${used} item. Pindahkan dulu itemnya.`, 'error');
    return;
  }
  if (!window.confirm(`Hapus kategori "${c.name}"?`)) return;
  state.categories = state.categories.filter((x) => x.id !== id);
  if (productCategory === id) productCategory = 'all';
  if (posCategory === id) posCategory = 'all';
  save();
  toast('Kategori dihapus');
  renderCategories();
}

// =========================================================
// ALUR KAS
// =========================================================
function renderCashFlow() {
  const month = todayStr().slice(0, 7);
  const inAll = sum(state.cashflows.filter((f) => f.direction === 'in'), (f) => f.amount);
  const outAll = sum(state.cashflows.filter((f) => f.direction === 'out'), (f) => f.amount);
  const balance = inAll - outAll;

  const q = cashQuery.trim().toLowerCase();
  const list = state.cashflows.filter((f) => {
    if (cashFilter !== 'all' && f.direction !== cashFilter) return false;
    if (!q) return true;
    return `${f.category} ${f.note || ''}`.toLowerCase().includes(q);
  }).sort(byDateDesc);

  const filteredIn = sum(list.filter((f) => f.direction === 'in'), (f) => f.amount);
  const filteredOut = sum(list.filter((f) => f.direction === 'out'), (f) => f.amount);

  view.innerHTML = `
    <div class="stats-grid stats-3">
      <div class="stat-card">
        <span class="stat-label">Kas Masuk</span>
        <span class="stat-value in">${rupiah(inAll)}</span>
        <span class="stat-sub">Bulan ini ${rupiah(sum(state.cashflows.filter((f) => f.direction === 'in' && f.date.startsWith(month)), (f) => f.amount))}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Kas Keluar</span>
        <span class="stat-value out">${rupiah(outAll)}</span>
        <span class="stat-sub">Bulan ini ${rupiah(sum(state.cashflows.filter((f) => f.direction === 'out' && f.date.startsWith(month)), (f) => f.amount))}</span>
      </div>
      <div class="stat-card">
        <span class="stat-label">Saldo Kas</span>
        <span class="stat-value">${rupiah(balance)}</span>
        <span class="stat-sub">Uang masuk − uang keluar</span>
      </div>
    </div>

    <div class="card">
      <div class="card-head">
        <div>
          <h2>Buku Kas</h2>
          <p class="muted small">Semua uang masuk dan keluar tercatat di sini.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn" id="addCashIn">+ Kas Masuk</button>
          <button class="btn" id="addCashOut">+ Kas Keluar</button>
        </div>
      </div>
      <div class="toolbar">
        <div class="search-box">
          <input id="cashSearch" class="input" placeholder="Cari keterangan atau kategori..." value="${esc(cashQuery)}">
        </div>
        <select id="cashFilter" class="select">
          <option value="all" ${cashFilter === 'all' ? 'selected' : ''}>Semua Arus</option>
          <option value="in" ${cashFilter === 'in' ? 'selected' : ''}>Uang Masuk</option>
          <option value="out" ${cashFilter === 'out' ? 'selected' : ''}>Uang Keluar</option>
        </select>
      </div>
      ${list.length ? `
        <div class="table-wrap">
          <table class="table">
            <thead><tr><th>Tanggal</th><th>Keterangan</th><th>Jenis</th><th class="num">Masuk</th><th class="num">Keluar</th><th class="right">Aksi</th></tr></thead>
            <tbody>
              ${list.map((f) => `
                <tr>
                  <td style="white-space:nowrap">${fmtDate(f.date)}</td>
                  <td>
                    <strong>${esc(f.category)}</strong>
                    ${f.note ? `<div class="muted small">${esc(f.note)}</div>` : ''}
                  </td>
                  <td><span class="badge ${f.direction === 'in' ? 'success' : 'danger'}">${f.direction === 'in' ? 'Masuk' : 'Keluar'}</span></td>
                  <td class="num in">${f.direction === 'in' ? rupiah(f.amount) : '-'}</td>
                  <td class="num out">${f.direction === 'out' ? rupiah(f.amount) : '-'}</td>
                  <td class="right">
                    ${f.kind === 'sale' || f.kind === 'debt'
                      ? (findTrx(f.ref)
                        ? `<button class="btn sm ghost" data-view-trx="${f.ref}">Detail</button>`
                        : '<span class="muted small">Otomatis</span>')
                      : `<button class="btn sm ghost danger-text" data-del-cf="${f.id}">Hapus</button>`}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <p class="muted small" style="margin-top:12px">Ditampilkan: masuk ${rupiah(filteredIn)} · keluar ${rupiah(filteredOut)}</p>`
        : '<div class="empty">Tidak ada catatan kas yang cocok.</div>'}
    </div>`;

  document.getElementById('addCashIn').addEventListener('click', () => openCashForm('in'));
  document.getElementById('addCashOut').addEventListener('click', () => openCashForm('out'));
  document.getElementById('cashSearch').addEventListener('input', (e) => {
    cashQuery = e.target.value;
    renderCashFlow();
  });
  document.getElementById('cashFilter').addEventListener('change', (e) => {
    cashFilter = e.target.value;
    renderCashFlow();
  });
  // Fokus kembali ke kolom pencarian setelah render ulang.
  if (cashQuery) {
    const inp = document.getElementById('cashSearch');
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }

  const table = view.querySelector('.table-wrap');
  if (table) {
    table.onclick = (e) => {
      const v = e.target.closest('[data-view-trx]');
      if (v) { openTrxDetailModal(v.dataset.viewTrx); return; }
      const t = e.target.closest('[data-del-cf]');
      if (!t) return;
      if (!window.confirm('Hapus catatan kas ini?')) return;
      state.cashflows = state.cashflows.filter((f) => f.id !== t.dataset.delCf);
      save();
      toast('Catatan kas dihapus');
      renderCashFlow();
    };
  }
}

function openCashForm(direction) {
  const isIn = direction === 'in';
  const CUSTOM = '__custom';
  const cats = isIn
    ? [['Modal', 'Modal'], ['Lainnya', 'Lainnya'], [CUSTOM, 'Tulis nama sendiri...']]
    : [['Operasional', 'Operasional'], ['Gaji', 'Gaji'], ['Listrik & Internet', 'Listrik & Internet'], ['Lainnya', 'Lainnya']];
  openModal({
    title: isIn ? 'Catat Kas Masuk' : 'Catat Kas Keluar',
    html: `
      <form id="cashForm" class="form-grid">
        <div class="field">
          <label>Tanggal *</label>
          <input class="input" type="date" name="date" required value="${todayStr()}">
        </div>
        <div class="field">
          <label>Jumlah *</label>
          <input class="input" type="number" name="amount" min="1" step="1" required placeholder="0">
        </div>
        <div class="field span-2">
          <label>Kategori *</label>
          <select class="select" name="category" id="cashCategory">
            ${cats.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}
          </select>
        </div>
        ${isIn ? `<div class="field span-2" id="customCatField" hidden>
          <label for="cashCustomCat">Nama pemasukan *</label>
          <input class="input" id="cashCustomCat" name="customCategory" maxlength="40" placeholder="Contoh: Jual pulsa, Jasa laminating" disabled>
        </div>` : ''}
        <div class="field span-2">
          <label>Keterangan</label>
          <input class="input" name="note" maxlength="120" placeholder="${isIn ? 'Contoh: tambahan modal' : 'Contoh: beli kertas A4'}">
        </div>
        <div class="form-actions span-2">
          <button type="button" class="btn" data-close-modal>Batal</button>
          <button type="submit" class="btn primary">${isIn ? 'Simpan Kas Masuk' : 'Simpan Kas Keluar'}</button>
        </div>
      </form>`,
    onMount(body) {
      body.querySelectorAll('[data-close-modal]').forEach((b) => b.addEventListener('click', closeModal));
      const catSel = body.querySelector('#cashCategory');
      const customField = body.querySelector('#customCatField');
      const customInput = body.querySelector('#cashCustomCat');
      if (customField && customInput) {
        catSel.addEventListener('change', () => {
          const on = catSel.value === CUSTOM;
          customField.hidden = !on;
          customInput.disabled = !on;
          customInput.required = on;
          if (on) customInput.focus();
        });
      }
      body.querySelector('#cashForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const amount = num(fd.get('amount'));
        if (amount <= 0) { toast('Jumlah harus lebih dari 0', 'error'); return; }
        let category = String(fd.get('category') || 'Lainnya');
        if (category === CUSTOM) {
          category = String(fd.get('customCategory') || '').trim();
          if (!category) { toast('Isi nama pemasukan dulu', 'error'); customInput.focus(); return; }
        }
        state.cashflows.unshift({
          id: uid('cf'),
          date: String(fd.get('date') || todayStr()),
          direction,
          kind: 'manual',
          category,
          note: String(fd.get('note') || '').trim(),
          amount,
          ref: ''
        });
        save();
        closeModal();
        toast(isIn ? 'Kas masuk dicatat' : 'Kas keluar dicatat');
        renderCashFlow();
      });
    }
  });
}

// ---------- Login ----------
// Hasil: 'ok' (sesi sah), 'offline' (server tidak bisa dihubungi, tapi dulu sudah
// masuk di perangkat ini), atau 'none' (perlu masuk).
async function checkSession() {
  try {
    const res = await fetch('/api/session', { cache: 'no-store', headers: { Accept: 'application/json' } });
    if (res.status === 401) return 'none';
    if (!res.ok) {
      if (!hasOfflineSession()) return 'none';
      currentRole = savedRole();
      return 'offline';
    }
    const data = await res.json();
    if (data && data.authenticated === true) {
      currentRole = data.role === 'admin' ? 'admin' : 'guest';
      setOfflineSession(true, currentRole);
      return 'ok';
    }
    return 'none';
  } catch (e) {
    if (hasOfflineSession()) {
      currentRole = savedRole();
      return 'offline';
    }
    return 'none';
  }
}

function showLogin(message = '') {
  closeModal();
  closeSidebar();
  document.querySelector('.app').style.display = 'none';
  let el = document.getElementById('loginScreen');
  if (!el) {
    el = document.createElement('div');
    el.id = 'loginScreen';
    el.className = 'login-screen';
    el.innerHTML = `
      <div class="login-card">
        <div class="login-brand">
          <div class="brand-mark"><img src="/icons/logo.png" alt="Logo Away Fotocopy"></div>
          <div>
            <strong>Away Fotocopy</strong>
            <span>Toko ATK &amp; Fotocopy</span>
          </div>
        </div>
        <h2>Masuk ke Dashboard</h2>
        <p class="muted small login-sub">Masukkan username dan password untuk melihat data toko.</p>
        <form id="loginForm" class="login-form" autocomplete="on">
          <div class="field">
            <label for="loginUser">Username</label>
            <input class="input" id="loginUser" name="username" autocomplete="username" required autocapitalize="none" spellcheck="false">
          </div>
          <div class="field">
            <label for="loginPass">Password</label>
            <input class="input" id="loginPass" name="password" type="password" autocomplete="current-password" required>
          </div>
          <div class="login-error" id="loginError" hidden></div>
          <button class="btn primary login-btn" type="submit" id="loginSubmit">Masuk</button>
        </form>
        <div class="login-divider"><span>atau</span></div>
        <button class="btn login-btn guest-btn" type="button" id="loginGuest">Masuk sebagai tamu (baca-saja)</button>
        <p class="muted small login-guest-hint">Akun tamu: username <strong>tamu</strong>, password <strong>awaytamu</strong>. Tamu hanya bisa melihat data.</p>
      </div>`;
    document.body.appendChild(el);
    const loginWith = async (username, password, btn, idleText) => {
      const errBox = el.querySelector('#loginError');
      errBox.hidden = true;
      el.querySelectorAll('button').forEach((b) => { b.disabled = true; });
      btn.textContent = 'Memeriksa...';
      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ username, password })
        });
        if (!res.ok) {
          errBox.textContent = res.status === 401
            ? 'Username atau password salah.'
            : 'Gagal masuk. Coba lagi beberapa saat lagi.';
          errBox.hidden = false;
          const pass = el.querySelector('#loginPass');
          if (pass) { pass.value = ''; pass.focus(); }
          return;
        }
        const data = await res.json().catch(() => ({}));
        currentRole = data.role === 'admin' ? 'admin' : 'guest';
        setOfflineSession(true, currentRole);
        el.remove();
        document.querySelector('.app').style.display = '';
        await bootApp();
      } catch (err) {
        errBox.textContent = 'Tidak bisa terhubung ke server. Periksa koneksi internet.';
        errBox.hidden = false;
      } finally {
        if (document.body.contains(btn)) {
          el.querySelectorAll('button').forEach((b) => { b.disabled = false; });
          btn.textContent = idleText;
        }
      }
    };
    el.querySelector('#loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const username = el.querySelector('#loginUser').value.trim();
      const password = el.querySelector('#loginPass').value;
      loginWith(username, password, el.querySelector('#loginSubmit'), 'Masuk');
    });
    el.querySelector('#loginGuest').addEventListener('click', () => {
      loginWith('tamu', 'awaytamu', el.querySelector('#loginGuest'), 'Masuk sebagai tamu (baca-saja)');
    });
  } else {
    const errBox = el.querySelector('#loginError');
    if (message) {
      errBox.textContent = message;
      errBox.hidden = false;
    } else {
      errBox.hidden = true;
    }
  }
  setTimeout(() => {
    const u = el.querySelector('#loginUser');
    if (u && !u.value) u.focus();
    else el.querySelector('#loginPass').focus();
  }, 30);
}

// ---------- Mulai ----------
let appStarted = false;

async function bootApp() {
  setReadOnly(isGuest());
  applyRoleUI();
  try {
    storageMode = await initStore();
  } catch (e) {
    if (e && e.unauthorized) {
      currentRole = 'guest';
      setReadOnly(false);
      setOfflineSession(false);
      showLogin('Sesi berakhir. Silakan masuk lagi.');
      return;
    }
    throw e;
  }
  if (!appStarted) {
    appStarted = true;
    document.getElementById('menuBtn').addEventListener('click', () => {
      sidebar.classList.toggle('open');
      backdrop.classList.toggle('show');
    });
    backdrop.addEventListener('click', closeSidebar);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { closeModal(); closeSidebar(); }
    });
    window.addEventListener('hashchange', () => {
      closeModal();
      render();
    });
    document.getElementById('installBtn').addEventListener('click', async () => {
      if (!deferredInstall) return;
      deferredInstall.prompt();
      try { await deferredInstall.userChoice; } catch (e) { /* pilihan pengguna */ }
      deferredInstall = null;
      document.getElementById('installBtn').hidden = true;
    });
    document.getElementById('logoutBtn').addEventListener('click', async () => {
      if (!window.confirm(isGuest() ? 'Keluar dari mode tamu?' : 'Keluar dari akun admin?')) return;
      try {
        const res = await fetch('/api/logout', { method: 'POST', headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error('HTTP ' + res.status);
      } catch (e) {
        toast('Gagal menghubungi server. Periksa koneksi internet.', 'error');
        return;
      }
      currentRole = 'guest';
      setReadOnly(false);
      setOfflineSession(false);
      cart = [];
      showLogin();
    });
  }
  buildNav();
  document.getElementById('dateChip').textContent = fmtDate(todayStr());
  closeSidebar();
  render();
  startSync();
  if (storageMode === 'offline') {
    toast(isGuest()
      ? 'Mode offline: menampilkan data tersimpan. Mode tamu tidak bisa menyimpan perubahan.'
      : 'Mode offline aktif. Perubahan disimpan di perangkat ini dan dikirim otomatis saat tersambung.', 'error');
  }
}

// ---------- PWA: pasang aplikasi di layar utama ----------
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstall = e;
  const btn = document.getElementById('installBtn');
  if (btn) btn.hidden = false;
});
window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  const btn = document.getElementById('installBtn');
  if (btn) btn.hidden = true;
  toast('Aplikasi berhasil dipasang');
});

// Perubahan dari perangkat lain atau bentrok simpan: muat ulang tampilan.
onStoreEvent((evt) => {
  if (evt.type === 'conflict') {
    cart = [];
    closeModal();
    render();
    toast('Data sudah berubah di perangkat lain. Data terbaru sudah dimuat.', 'error');
  } else if (evt.type === 'merged') {
    cart = [];
    closeModal();
    render();
    toast('Data digabung dengan perubahan dari perangkat lain');
  } else if (evt.type === 'remote') {
    render();
    toast('Data diperbarui dari perangkat lain');
  } else if (evt.type === 'offline') {
    updateSyncBadge();
    if (appStarted) toast(isGuest()
      ? 'Koneksi putus. Data tidak bisa dimuat ulang sampai tersambung.'
      : 'Koneksi putus. Mode offline aktif: data tersimpan di perangkat ini.', 'error');
  } else if (evt.type === 'synced') {
    updateSyncBadge();
    render();
    toast('Perubahan offline sudah terkirim ke server');
  } else if (evt.type === 'pending') {
    updateSyncBadge();
  } else if (evt.type === 'online') {
    updateSyncBadge();
  } else if (evt.type === 'unauthorized') {
    cart = [];
    currentRole = 'guest';
    setReadOnly(false);
    setOfflineSession(false);
    showLogin('Sesi berakhir. Silakan masuk lagi.');
  } else if (evt.type === 'error') {
    toast('Gagal menyimpan ke server. Periksa koneksi internet.', 'error');
  }
});

const sessionState = await checkSession();
if (sessionState === 'ok' || sessionState === 'offline') {
  await bootApp();
} else {
  showLogin();
}
