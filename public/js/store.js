// Data toko: model, penyimpanan di server, data contoh, dan fungsi bantu.
// Data utama ada di server (Cloudflare D1 lewat /api/state). Salinan lokal
// di browser hanya dipakai sebagai cadangan sementara jika server tidak bisa dihubungi.

const STORAGE_KEY = 'away-fotocopy-v1';
const API_URL = '/api/state';

export const state = {};

let rev = 0;
let mode = 'server';
let pending = false; // ada perubahan di perangkat ini yang belum terkirim ke server
let baseState = null; // salinan data terakhir yang sudah sama dengan server (JSON)
let dirty = false;
let writing = false;
let chain = Promise.resolve();
let pollTimer = null;
let authLost = false;
let readOnly = false; // mode tamu: hanya baca, tidak pernah mengirim perubahan ke server
const listeners = [];

export function setReadOnly(on) {
  readOnly = !!on;
}

export function isReadOnly() {
  return readOnly;
}

export function onStoreEvent(fn) {
  listeners.push(fn);
}

function emit(evt) {
  listeners.forEach((fn) => {
    try { fn(evt); } catch (e) { console.error(e); }
  });
}

export function uid(prefix = 'id') {
  return prefix + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
}

export function todayStr(d = new Date()) {
  const dt = d instanceof Date ? d : new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const day = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Tanggal lokal dari string tanggal (YYYY-MM-DD) atau ISO.
export function dateOf(value) {
  if (!value) return '';
  const s = String(value);
  if (s.length === 10) return s;
  return todayStr(new Date(s));
}

export function rupiah(n) {
  return 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.round(Number(n) || 0));
}

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

export function fmtDate(dateStr) {
  if (!dateStr) return '-';
  const s = dateOf(dateStr);
  const d = new Date(s + 'T00:00:00');
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtDateTime(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  const time = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return `${fmtDate(todayStr(d))} ${time}`;
}

// Harga jual berlaku: grosir jika jumlah mencapai minimal pembelian grosir.
export function priceFor(product, qty) {
  const wh = Number(product.wholesale) || 0;
  const min = Number(product.wholesaleMin) || 0;
  if (wh > 0 && min > 0 && qty >= min) return { price: wh, type: 'Grosir' };
  return { price: Number(product.retail) || 0, type: 'Eceran' };
}

export function nextTrxCode() {
  state.counters = state.counters || {};
  state.counters.trx = (state.counters.trx || 0) + 1;
  return 'TRX-' + String(state.counters.trx).padStart(4, '0');
}

export function generateBarcode() {
  let code;
  do {
    code = 'AWY' + String(Math.floor(1000000 + Math.random() * 9000000));
  } while (state.products.some((p) => p.barcode === code));
  return code;
}

function buildSeed() {
  const cats = [
    { id: 'cat_atk', name: 'Alat Tulis', type: 'barang' },
    { id: 'cat_kertas', name: 'Kertas & Buku', type: 'barang' },
    { id: 'cat_fotocopy', name: 'Fotocopy & Cetak', type: 'barang' },
    { id: 'cat_kantor', name: 'Perlengkapan Kantor', type: 'barang' }
  ];

  const mk = (id, name, sku, barcode, categoryId, unit, cost, retail, wholesale, wholesaleMin, stock, minStock = 5) => ({
    id, name, type: 'barang', sku, barcode, categoryId, unit, cost, retail, wholesale, wholesaleMin, stock, minStock,
    createdAt: new Date().toISOString()
  });

  const products = [
    mk('p1', 'Pulpen Standard AE7', 'ATK-001', 'AWY1000001', 'cat_atk', 'pcs', 1800, 3000, 2500, 12, 48),
    mk('p2', 'Pensil 2B Faber-Castell', 'ATK-002', 'AWY1000002', 'cat_atk', 'pcs', 2500, 4000, 3400, 12, 36),
    mk('p3', 'Buku Tulis 38 Lembar', 'ATK-003', 'AWY1000003', 'cat_kertas', 'pcs', 3500, 5000, 4300, 10, 60),
    mk('p4', 'Kertas HVS A4 80gsm', 'ATK-004', 'AWY1000004', 'cat_kertas', 'rim', 47000, 55000, 52000, 3, 12),
    mk('p5', 'Map Plastik L-Folder', 'ATK-005', 'AWY1000005', 'cat_atk', 'pcs', 1500, 2500, 2000, 20, 75),
    mk('p6', 'Spidol Snowman Hitam', 'ATK-006', 'AWY1000006', 'cat_atk', 'pcs', 5500, 8000, 7000, 6, 24),
    mk('p7', 'Tipe-X Kenko', 'ATK-007', 'AWY1000007', 'cat_atk', 'pcs', 6000, 9000, 8000, 6, 4, 10),
    mk('p8', 'Stapler Joyko', 'ATK-008', 'AWY1000008', 'cat_kantor', 'pcs', 10000, 15000, 13500, 3, 9),
    mk('p9', 'Fotocopy A4 per Lembar', 'FCT-001', 'AWY1000009', 'cat_fotocopy', 'lembar', 250, 500, 400, 50, 480),
    mk('p10', 'Kertas HVS F4 70gsm', 'ATK-010', 'AWY1000010', 'cat_kertas', 'rim', 40000, 48000, 45000, 3, 3),
    mk('p11', 'Lakban Bening 1 Inch', 'ATK-011', 'AWY1000011', 'cat_kantor', 'pcs', 4000, 6500, 5500, 6, 18)
  ];

  const now = new Date();
  const at = (daysAgo, h, m) => {
    const d = new Date(now);
    d.setDate(d.getDate() - daysAgo);
    d.setHours(h, m, 0, 0);
    return d;
  };

  const transactions = [];
  const cashflows = [];

  // Urut dari yang paling lama ke terbaru.
  const trxDefs = [
    { daysAgo: 6, h: 9, m: 12, method: 'Tunai', items: [['p1', 12], ['p3', 10]] },
    { daysAgo: 5, h: 11, m: 40, method: 'QRIS', items: [['p4', 3], ['p9', 40]] },
    { daysAgo: 4, h: 14, m: 5, method: 'Tunai', items: [['p2', 12], ['p5', 20]] },
    { daysAgo: 3, h: 10, m: 22, method: 'Tunai', items: [['p6', 6], ['p7', 6]] },
    { daysAgo: 2, h: 15, m: 48, method: 'Transfer', items: [['p9', 100], ['p8', 3]] },
    { daysAgo: 1, h: 13, m: 15, method: 'Tunai', items: [['p1', 4], ['p3', 5], ['p10', 1]] },
    { daysAgo: 0, h: 9, m: 20, method: 'Tunai', items: [['p1', 12], ['p5', 20]] },
    { daysAgo: 0, h: 10, m: 45, method: 'QRIS', items: [['p9', 120], ['p2', 6]] }
  ];

  trxDefs.forEach((def, idx) => {
    const items = def.items.map(([pid, qty]) => {
      const p = products.find((x) => x.id === pid);
      const pr = priceFor(p, qty);
      return { productId: p.id, name: p.name, unit: p.unit, qty, price: pr.price, priceType: pr.type, cost: p.cost };
    });
    const total = items.reduce((a, it) => a + it.qty * it.price, 0);
    const code = 'TRX-' + String(idx + 1).padStart(4, '0');
    const d = at(def.daysAgo, def.h, def.m);
    let cash = 0;
    let change = 0;
    if (def.method === 'Tunai') {
      cash = Math.ceil(total / 5000) * 5000;
      change = cash - total;
    }
    const trx = {
      id: 'trx_seed_' + (idx + 1),
      code,
      date: d.toISOString(),
      method: def.method,
      items,
      total,
      cash,
      change,
      note: ''
    };
    transactions.unshift(trx);
    cashflows.unshift({
      id: 'cf_sale_' + (idx + 1),
      date: todayStr(d),
      direction: 'in',
      kind: 'sale',
      category: 'Penjualan',
      note: 'Penjualan ' + code,
      amount: total,
      ref: trx.id
    });
  });

  // Riwayat stok dari penjualan contoh (dari yang paling lama).
  const stockMoves = [];
  const running = {};
  products.forEach((p) => {
    running[p.id] = p.stock + trxDefs.reduce((a, def) => {
      const it = def.items.find(([pid]) => pid === p.id);
      return a + (it ? it[1] : 0);
    }, 0);
  });
  trxDefs.forEach((def, idx) => {
    const code = 'TRX-' + String(idx + 1).padStart(4, '0');
    const d = at(def.daysAgo, def.h, def.m);
    def.items.forEach(([pid, qty], j) => {
      const p = products.find((x) => x.id === pid);
      const before = running[pid];
      const after = before - qty;
      running[pid] = after;
      stockMoves.unshift({
        id: 'sm_sale_' + (idx + 1) + '_' + (j + 1),
        date: d.toISOString(),
        productId: pid,
        name: p.name,
        unit: p.unit,
        type: 'sale',
        qty: -qty,
        before,
        after,
        note: 'Penjualan ' + code,
        ref: 'trx_seed_' + (idx + 1)
      });
    });
  });

  // Pemasukan lain dan pengeluaran contoh.
  const extraFlows = [
    { id: 'cf_other_1', date: todayStr(at(3, 13, 0)), direction: 'in', kind: 'other_income', category: 'Jasa Laminating', note: 'Laminating 25 lembar', amount: 45000, ref: '' },
    { id: 'cf_other_2', date: todayStr(at(1, 15, 30)), direction: 'in', kind: 'other_income', category: 'Komisi Jual Pulsa', note: 'Titipan pelanggan', amount: 25000, ref: '' },
    { id: 'cf_out_1', date: todayStr(at(5, 8, 30)), direction: 'out', kind: 'manual', category: 'Pembelian Stok ATK', note: 'Restock pulpen dan buku', amount: 350000, ref: '' },
    { id: 'cf_out_2', date: todayStr(at(2, 10, 0)), direction: 'out', kind: 'manual', category: 'Listrik & Internet', note: 'Token listrik dan wifi', amount: 120000, ref: '' }
  ];
  cashflows.push(...extraFlows);

  const customers = [
    { id: 'cust_seed_1', name: 'Bu Ani', phone: '0812-3456-7890', note: 'Langganan kertas HVS. Biasanya bayar awal bulan.', createdAt: now.toISOString() },
    { id: 'cust_seed_2', name: 'Pak Budi', phone: '', note: 'Pelanggan kantor desa.', createdAt: now.toISOString() }
  ];

  return {
    version: 1,
    categories: cats,
    products,
    transactions,
    cashflows,
    stockMoves,
    customers,
    debtPayments: [],
    counters: { trx: trxDefs.length }
  };
}

function applyData(data) {
  const d = data || {};
  state.version = d.version || 1;
  state.categories = Array.isArray(d.categories) ? d.categories : [];
  state.products = Array.isArray(d.products) ? d.products : [];
  state.transactions = Array.isArray(d.transactions) ? d.transactions : [];
  state.cashflows = Array.isArray(d.cashflows) ? d.cashflows : [];
  state.stockMoves = Array.isArray(d.stockMoves) ? d.stockMoves : [];
  state.customers = Array.isArray(d.customers) ? d.customers : [];
  state.debtPayments = Array.isArray(d.debtPayments) ? d.debtPayments : [];
  // Data lama belum punya jenis: anggap barang. Data lama juga belum punya
  // stok minimal: pakai 5 seperti aturan sebelumnya.
  state.products.forEach((p) => {
    p.type = p.type === 'jasa' ? 'jasa' : 'barang';
    if (p.type === 'jasa') {
      p.stock = 0;
      p.minStock = 0;
      p.wholesale = 0;
      p.wholesaleMin = 0;
      p.barcode = p.barcode || '';
      p.sku = p.sku || '';
      p.note = p.note || '';
    } else {
      const n = Number(p.minStock);
      p.minStock = p.minStock == null || p.minStock === '' || !isFinite(n) ? 5 : Math.max(0, Math.floor(n));
    }
  });
  state.categories.forEach((c) => {
    c.type = c.type === 'jasa' ? 'jasa' : 'barang';
  });
  state.counters = d.counters || { trx: state.transactions.length };
}

function writeCache() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('Gagal menulis salinan lokal', e);
  }
}

function readCache() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) return parsed;
  } catch (e) {
    console.warn('Gagal membaca salinan lokal', e);
  }
  return null;
}

function unauthorizedError() {
  const e = new Error('unauthorized');
  e.unauthorized = true;
  return e;
}

async function fetchServer(full) {
  const res = await fetch(API_URL + (full ? '?full=1' : ''), {
    cache: 'no-store',
    headers: { Accept: 'application/json' }
  });
  if (res.status === 401) throw unauthorizedError();
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
}

async function putState(snapshot, baseRev) {
  const res = await fetch(API_URL, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ data: JSON.parse(snapshot), baseRev })
  });
  if (res.status === 401) throw unauthorizedError();
  const json = await res.json().catch(() => ({}));
  if (res.status === 409) {
    return { conflict: true, rev: json.rev || 0, data: json.data || null };
  }
  if (!res.ok) throw new Error(json.error || ('HTTP ' + res.status));
  return { conflict: false, rev: json.rev || 0 };
}

// ---------- Mode offline & penggabungan data ----------
const META_KEY = 'away-fotocopy-meta-v1';

function saveMeta() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify({ rev, baseState, pending }));
  } catch (e) {
    console.warn('Gagal menulis info sinkronisasi', e);
  }
}

function readMeta() {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return null;
    const m = JSON.parse(raw);
    if (!m || typeof m !== 'object') return null;
    return {
      rev: Number(m.rev) || 0,
      baseState: typeof m.baseState === 'string' ? m.baseState : '',
      pending: !!m.pending
    };
  } catch (e) {
    return null;
  }
}

function safeParse(text) {
  try { return text ? JSON.parse(text) : null; } catch (e) { return null; }
}

const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Catat bahwa ada perubahan lokal yang belum terkirim ke server.
function markPending() {
  if (!baseState) baseState = JSON.stringify(state);
  pending = true;
  writeCache();
  saveMeta();
  emit({ type: 'pending' });
}

function markOffline() {
  if (mode !== 'offline') {
    mode = 'offline';
    emit({ type: 'offline' });
  }
}

function mergeProduct(b, l, s) {
  const out = { ...l };
  const bStock = Number(b.stock) || 0;
  const lStock = Number(l.stock) || 0;
  const sStock = Number(s.stock) || 0;
  // Stok: gabungkan perubahan stok dari kedua sisi.
  out.stock = lStock !== bStock ? Math.max(0, sStock + (lStock - bStock)) : sStock;
  return out;
}

const TIME_KEYS = new Set(['transactions', 'cashflows', 'stockMoves', 'debtPayments']);
const MERGE_KEYS = ['categories', 'products', 'transactions', 'cashflows', 'stockMoves', 'customers', 'debtPayments'];
const trxNum = (code) => {
  const m = /^TRX-(\d+)$/.exec(String(code || ''));
  return m ? Number(m[1]) : 0;
};

// Gabungkan tiga versi data: dasar (base), perubahan perangkat ini (local), dan server.
// Perubahan dari kedua sisi dipertahankan; item yang hanya diubah satu sisi memakai versi sisi itu.
function mergeStates(base, local, server) {
  const b = base || {};
  const out = { ...server };

  for (const key of MERGE_KEYS) {
    const bArr = Array.isArray(b[key]) ? b[key] : [];
    const lArr = Array.isArray(local[key]) ? local[key] : [];
    const sArr = Array.isArray(server[key]) ? server[key] : [];
    const bMap = new Map(bArr.map((x) => [x.id, x]));
    const lMap = new Map(lArr.map((x) => [x.id, x]));
    const sMap = new Map(sArr.map((x) => [x.id, x]));
    const additions = [];
    const kept = [];

    for (const sItem of sArr) {
      const lItem = lMap.get(sItem.id);
      const bItem = bMap.get(sItem.id);
      if (!lItem) {
        // Dihapus di perangkat ini: tetap terhapus bila server tidak mengubah item itu.
        if (bItem && sameJSON(bItem, sItem)) continue;
        kept.push(sItem);
      } else if (bItem && sameJSON(bItem, lItem)) {
        // Tidak diubah di perangkat ini: pakai versi server.
        kept.push(sItem);
      } else if (key === 'products' && bItem) {
        kept.push(mergeProduct(bItem, lItem, sItem));
      } else {
        kept.push(lItem);
      }
    }
    for (const lItem of lArr) {
      if (sMap.has(lItem.id)) continue;
      if (bMap.has(lItem.id)) continue; // sudah dihapus di server
      additions.push(lItem);
    }
    out[key] = TIME_KEYS.has(key) ? additions.concat(kept) : kept.concat(additions);
  }

  // Nomor transaksi baru yang dibuat offline bisa sama dengan nomor dari perangkat lain.
  // Kode dari server dipertahankan; transaksi offline yang bentrok diberi nomor berikutnya.
  let maxTrx = Math.max(
    Number((b.counters || {}).trx) || 0,
    Number((local.counters || {}).trx) || 0,
    Number((server.counters || {}).trx) || 0
  );
  out.transactions.forEach((t) => { maxTrx = Math.max(maxTrx, trxNum(t.code)); });
  const serverIds = new Set((server.transactions || []).map((t) => t.id));
  const baseIds = new Set((b.transactions || []).map((t) => t.id));
  const usedCodes = new Set((server.transactions || []).map((t) => t.code));
  for (const t of out.transactions) {
    if (serverIds.has(t.id) || baseIds.has(t.id)) continue;
    if (usedCodes.has(t.code)) {
      maxTrx += 1;
      const oldCode = t.code;
      const newCode = 'TRX-' + String(maxTrx).padStart(4, '0');
      t.code = newCode;
      usedCodes.add(newCode);
      ['cashflows', 'stockMoves'].forEach((k) => {
        (out[k] || []).forEach((x) => {
          if (x.ref === t.id && typeof x.note === 'string') x.note = x.note.split(oldCode).join(newCode);
        });
      });
    } else {
      usedCodes.add(t.code);
    }
  }
  out.counters = { ...(server.counters || {}), ...(local.counters || {}), trx: maxTrx };
  return out;
}

// Kirim data lokal ke server. Bila server sudah berubah, gabungkan dulu lalu kirim lagi.
async function pushLocal() {
  if (readOnly) throw new Error('Mode tamu hanya bisa melihat data.');
  for (let attempt = 0; attempt < 5; attempt++) {
    const snapshot = JSON.stringify(state);
    const r = await putState(snapshot, rev);
    if (!r.conflict) {
      rev = r.rev || 0;
      baseState = snapshot;
      pending = false;
      saveMeta();
      emit({ type: 'saved' });
      return;
    }
    // Data server berubah sejak sinkron terakhir: gabungkan perubahan kedua sisi.
    const server = r.data;
    rev = r.rev || 0;
    if (!server) continue;
    const base = safeParse(baseState) || JSON.parse(snapshot);
    const merged = mergeStates(base, JSON.parse(snapshot), server);
    applyData(merged);
    writeCache();
    baseState = JSON.stringify(server);
    emit({ type: 'merged' });
  }
  throw new Error('Data server sedang sibuk. Coba lagi.');
}

// Muat data dari server saat aplikasi dibuka. Bila ada perubahan offline dari
// sesi sebelumnya, gabungkan dulu dengan data server lalu kirim.
export async function initStore() {
  try {
    const json = await fetchServer(true);
    const serverRev = json.rev || 0;
    if (readOnly) {
      // Mode tamu: muat data server saja. Jangan menulis ke server dan jangan
      // mencampuri perubahan offline milik akun admin di perangkat ini.
      applyData(json.data || buildSeed());
      rev = serverRev;
      baseState = json.data ? JSON.stringify(json.data) : null;
      pending = false;
      mode = 'server';
      authLost = false;
      return mode;
    }
    const meta = readMeta();
    const local = readCache();

    if (json.data) {
      if (meta && meta.pending && local && meta.baseState) {
        const base = safeParse(meta.baseState) || local;
        applyData(mergeStates(base, local, json.data));
        rev = serverRev;
        baseState = JSON.stringify(json.data);
        pending = true;
        mode = 'server';
        authLost = false;
        writeCache();
        saveMeta();
        try {
          await pushLocal();
        } catch (e) {
          if (e && e.unauthorized) throw e;
          mode = 'offline';
        }
        return mode;
      }
      applyData(json.data);
      rev = serverRev;
      baseState = JSON.stringify(json.data);
      pending = false;
      mode = 'server';
      authLost = false;
      writeCache();
      saveMeta();
      return mode;
    }

    // Server masih kosong.
    if (meta && meta.pending && local) {
      applyData(local);
      rev = 0;
      baseState = null;
      pending = true;
      mode = 'server';
      authLost = false;
      writeCache();
      try {
        await pushLocal();
      } catch (e) {
        if (e && e.unauthorized) throw e;
        mode = 'offline';
      }
      return mode;
    }
    applyData(buildSeed());
    const r = await putState(JSON.stringify(state), 0);
    if (r.conflict && r.data) applyData(r.data);
    rev = r.rev || 0;
    baseState = JSON.stringify(state);
    pending = false;
    mode = 'server';
    authLost = false;
    writeCache();
    saveMeta();
    return mode;
  } catch (e) {
    if (e && e.unauthorized) throw e;
    if (readOnly) {
      applyData(readCache() || buildSeed());
      pending = false;
      mode = 'offline';
      return mode;
    }
    console.warn('Server tidak dapat dihubungi, memakai data di perangkat ini', e);
    const meta = readMeta();
    const local = readCache();
    applyData(local || buildSeed());
    if (meta) {
      rev = meta.rev || 0;
      baseState = meta.baseState || JSON.stringify(state);
      pending = !!meta.pending;
    } else {
      rev = 0;
      baseState = JSON.stringify(state);
      pending = false;
    }
    mode = 'offline';
    saveMeta();
    return mode;
  }
}

// Simpan perubahan. Saat tersambung langsung dikirim ke server; saat offline
// data tetap tersimpan di perangkat dan dikirim otomatis setelah tersambung.
export function save() {
  if (readOnly) return Promise.resolve();
  writeCache();
  dirty = true;
  return flush();
}

function flush() {
  if (writing) return chain;
  writing = true;
  chain = chain.then(async () => {
    try {
      if (readOnly) { dirty = false; return; }
      if (mode === 'offline' || !navigator.onLine) {
        if (dirty) { dirty = false; markPending(); }
        return;
      }
      while (dirty) {
        dirty = false;
        await pushLocal();
      }
    } catch (e) {
      if (e && e.unauthorized) {
        dirty = false;
        if (!authLost) { authLost = true; emit({ type: 'unauthorized' }); }
      } else {
        console.warn('Gagal menyimpan ke server, data disimpan di perangkat', e);
        dirty = false;
        markPending();
        markOffline();
      }
    } finally {
      writing = false;
    }
  });
  return chain;
}

// Ganti seluruh data dengan isi file cadangan, lalu simpan ke server.
// Dipakai hanya dari menu Cadangan setelah pengguna mengonfirmasi.
export async function restoreState(data) {
  await chain.catch(() => {});
  if (readOnly) throw new Error('Mode tamu hanya bisa melihat data.');
  if (mode === 'offline' || pending || !navigator.onLine) {
    throw new Error('Pulihkan data hanya bisa saat tersambung ke server.');
  }
  writing = true;
  const prevState = JSON.stringify(state);
  const prevBase = baseState;
  const prevRev = rev;
  const prevPending = pending;
  try {
    applyData(data);
    writeCache();
    const snapshot = JSON.stringify(state);
    for (let i = 0; i < 5; i++) {
      let r;
      try {
        r = await putState(snapshot, rev);
      } catch (e) {
        if (e && e.unauthorized) throw e;
        // Koneksi putus: batalkan dan kembalikan data seperti sebelumnya.
        applyData(JSON.parse(prevState));
        baseState = prevBase;
        rev = prevRev;
        pending = prevPending;
        writeCache();
        saveMeta();
        markOffline();
        throw new Error('Tidak ada koneksi ke server. Pulihkan data dibatalkan.');
      }
      if (r.conflict) {
        // Data server berubah saat proses: coba lagi dengan revisi terbaru
        // agar data cadangan tetap menimpa data server.
        rev = r.rev || 0;
        continue;
      }
      rev = r.rev;
      baseState = snapshot;
      pending = false;
      saveMeta();
      emit({ type: 'saved' });
      return;
    }
    applyData(JSON.parse(prevState));
    baseState = prevBase;
    rev = prevRev;
    pending = prevPending;
    writeCache();
    saveMeta();
    throw new Error('Data server sedang sibuk. Coba lagi.');
  } finally {
    writing = false;
  }
}

// Kirim perubahan offline atau ambil data baru dari perangkat lain.
async function syncNow() {
  if (writing || dirty) return;
  const wasOffline = mode === 'offline';
  try {
    if (pending && !readOnly) {
      writing = true;
      try {
        await pushLocal();
      } finally {
        writing = false;
      }
      if (wasOffline || mode === 'offline') {
        mode = 'server';
        emit({ type: 'synced' });
      }
      return;
    }
    if (mode === 'offline' && navigator.onLine === false) return;
    const meta = await fetchServer(false);
    if (meta.rev !== rev && !writing && !dirty && !pending) {
      const full = await fetchServer(true);
      if (full.data && !writing && !dirty && !pending) {
        applyData(full.data);
        rev = full.rev || 0;
        baseState = JSON.stringify(full.data);
        if (!readOnly) {
          writeCache();
          saveMeta();
        }
        if (wasOffline || mode === 'offline') {
          mode = 'server';
          emit({ type: 'online' });
        }
        emit({ type: 'remote' });
        return;
      }
    }
    if (wasOffline || mode === 'offline') {
      mode = 'server';
      emit({ type: 'online' });
    }
  } catch (e) {
    if (e && e.unauthorized) {
      if (!authLost) { authLost = true; emit({ type: 'unauthorized' }); }
      return;
    }
    // Gangguan jaringan: masuk mode offline dan coba lagi pada pemeriksaan berikutnya.
    markOffline();
  }
}

// Cek data baru dari perangkat lain dan kirim perubahan offline bila sudah tersambung.
export async function checkForUpdates() {
  return syncNow();
}

// Status untuk indikator di layar.
export function getSyncStatus() {
  return { mode, pending, rev };
}

// Periksa data baru secara berkala hanya saat tab terlihat, dan langsung saat tab
// aktif lagi, jendela difokuskan, atau koneksi kembali. Saat tab tersembunyi timer
// berhenti agar kuota permintaan tidak terpakai.
let syncStarted = false;
let lastSyncCheck = 0;

function requestSync(force = false) {
  const now = Date.now();
  if (!force && now - lastSyncCheck < 3000) return;
  lastSyncCheck = now;
  checkForUpdates();
}

export function startSync(intervalMs = 60000) {
  if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
  const startTimer = () => {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
    if (document.hidden) return;
    pollTimer = setInterval(() => {
      if (!document.hidden) requestSync(true);
    }, intervalMs);
  };
  startTimer();
  if (syncStarted) return;
  syncStarted = true;
  window.addEventListener('focus', () => { if (!document.hidden) requestSync(); });
  window.addEventListener('online', () => {
    lastSyncCheck = 0;
    checkForUpdates();
  });
  window.addEventListener('offline', () => { markOffline(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    } else {
      requestSync();
      startTimer();
    }
  });
}
