// Tambahan khusus versi demo statis (GitHub Pages).
// Menyediakan data contoh, mulai dari data kosong, kelola pengguna demo,
// dan petunjuk akun demo di layar masuk. Tidak dimuat di produksi.
(function () {
  'use strict';

  var Demo = window.AWAY_DEMO;
  if (!Demo) return;

  function el(id) { return document.getElementById(id); }

  function toast(msg, type) {
    var root = el('toastRoot');
    if (!root) { window.alert(msg); return; }
    var box = document.createElement('div');
    box.className = 'toast ' + (type || 'success');
    box.textContent = msg;
    root.appendChild(box);
    setTimeout(function () { box.remove(); }, 2800);
  }

  function closeDemoModal() {
    var root = el('modalRoot');
    if (!root) return;
    root.classList.remove('open');
    root.innerHTML = '';
    document.body.classList.remove('no-scroll');
  }

  function openDemoModal(title, html, onMount, wide) {
    var root = el('modalRoot');
    if (!root) return;
    root.innerHTML =
      '<div class="modal-backdrop" data-demo-close></div>' +
      '<div class="modal ' + (wide ? 'wide' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="modal-head"><h3>' + title + '</h3>' +
          '<button class="icon-btn" type="button" data-demo-close aria-label="Tutup">&times;</button>' +
        '</div>' +
        '<div class="modal-body">' + html + '</div>' +
      '</div>';
    root.classList.add('open');
    document.body.classList.add('no-scroll');
    root.querySelectorAll('[data-demo-close]').forEach(function (b) {
      b.addEventListener('click', closeDemoModal);
    });
    if (onMount) onMount(root.querySelector('.modal-body'));
  }

  function fetchState() {
    return fetch('api/state', { cache: 'no-store', headers: { Accept: 'application/json' } })
      .then(function (res) { return res.json(); });
  }

  async function replaceState(newData) {
    for (var attempt = 0; attempt < 5; attempt++) {
      var res = await fetch('api/state', { cache: 'no-store', headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error('Data demo tidak bisa dibaca');
      var current = await res.json();
      var put = await fetch('api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ data: newData, baseRev: current.rev || 0 })
      });
      if (put.ok) {
        window.location.reload();
        return;
      }
      if (put.status !== 409) {
        var err = await put.json().catch(function () { return {}; });
        throw new Error(err.error || 'Gagal menyimpan data demo');
      }
    }
    throw new Error('Data demo sedang sibuk. Coba lagi.');
  }

  // ---------- Data contoh ----------
  function buildSampleData() {
    var now = new Date();
    var created = now.toISOString();

    function iso(daysAgo, h, m) {
      var d = new Date(now);
      d.setDate(d.getDate() - daysAgo);
      d.setHours(h, m, 0, 0);
      return d.toISOString();
    }
    function day(daysAgo) {
      var d = new Date(now);
      d.setDate(d.getDate() - daysAgo);
      var y = d.getFullYear();
      var mo = String(d.getMonth() + 1).padStart(2, '0');
      var da = String(d.getDate()).padStart(2, '0');
      return y + '-' + mo + '-' + da;
    }

    var categories = [
      { id: 'cat_atk', name: 'Alat Tulis', type: 'barang' },
      { id: 'cat_kertas', name: 'Kertas & Buku', type: 'barang' },
      { id: 'cat_kantor', name: 'Perlengkapan Kantor', type: 'barang' },
      { id: 'cat_fotocopy', name: 'Kertas Fotocopy', type: 'barang' },
      { id: 'cat_jasa', name: 'Jasa Fotocopy & Cetak', type: 'jasa' }
    ];

    function mkGood(id, name, sku, barcode, categoryId, unit, cost, retail, wholesale, wholesaleMin, stock, minStock) {
      return {
        id: id, name: name, type: 'barang', sku: sku, barcode: barcode, categoryId: categoryId,
        unit: unit, cost: cost, retail: retail, wholesale: wholesale, wholesaleMin: wholesaleMin,
        stock: stock, minStock: minStock == null ? 5 : minStock, createdAt: created
      };
    }
    function mkService(id, name, sku, unit, cost, retail, note) {
      return {
        id: id, name: name, type: 'jasa', sku: sku, barcode: '', categoryId: 'cat_jasa',
        unit: unit, cost: cost, retail: retail, wholesale: 0, wholesaleMin: 0,
        stock: 0, minStock: 0, note: note, createdAt: created
      };
    }

    var goods = [
      mkGood('p1', 'Pulpen Standard AE7', 'ATK-001', 'AWY1000001', 'cat_atk', 'pcs', 1800, 3000, 2500, 12, 48),
      mkGood('p2', 'Pensil 2B Faber-Castell', 'ATK-002', 'AWY1000002', 'cat_atk', 'pcs', 2500, 4000, 3400, 12, 36),
      mkGood('p3', 'Buku Tulis 38 Lembar', 'ATK-003', 'AWY1000003', 'cat_kertas', 'pcs', 3500, 5000, 4300, 10, 60),
      mkGood('p4', 'Kertas HVS A4 80gsm', 'ATK-004', 'AWY1000004', 'cat_fotocopy', 'rim', 47000, 55000, 52000, 3, 12),
      mkGood('p5', 'Map Plastik L-Folder', 'ATK-005', 'AWY1000005', 'cat_atk', 'pcs', 1500, 2500, 2000, 20, 75),
      mkGood('p6', 'Spidol Snowman Hitam', 'ATK-006', 'AWY1000006', 'cat_atk', 'pcs', 5500, 8000, 7000, 6, 24),
      mkGood('p7', 'Tipe-X Kenko', 'ATK-007', 'AWY1000007', 'cat_atk', 'pcs', 6000, 9000, 8000, 6, 4, 10),
      mkGood('p8', 'Stapler Joyko', 'ATK-008', 'AWY1000008', 'cat_kantor', 'pcs', 10000, 15000, 13500, 3, 9),
      mkGood('p10', 'Kertas HVS F4 70gsm', 'ATK-010', 'AWY1000010', 'cat_kertas', 'rim', 40000, 48000, 45000, 3, 3),
      mkGood('p11', 'Lakban Bening 1 Inch', 'ATK-011', 'AWY1000011', 'cat_kantor', 'pcs', 4000, 6500, 5500, 6, 18)
    ];
    var services = [
      mkService('j1', 'Fotocopy A4 per Lembar', 'JSA-001', 'lembar', 250, 500, 'Hitam putih, kertas HVS 70gsm.'),
      mkService('j2', 'Fotocopy F4 per Lembar', 'JSA-002', 'lembar', 300, 600, 'Hitam putih, kertas F4.'),
      mkService('j3', 'Print Warna A4 per Lembar', 'JSA-003', 'lembar', 1200, 2500, 'Print warna tinta, kertas A4.'),
      mkService('j4', 'Laminating Kartu', 'JSA-004', 'pcs', 1500, 3000, 'Laminating KTP, kartu nama, dan kartu kecil lain.'),
      mkService('j5', 'Jilid Spiral', 'JSA-005', 'pcs', 3000, 6000, 'Jilid spiral dengan sampul plastik.')
    ];
    var products = goods.concat(services);

    function priceFor(p, qty) {
      var wh = Number(p.wholesale) || 0;
      var min = Number(p.wholesaleMin) || 0;
      if (wh > 0 && min > 0 && qty >= min) return { price: wh, type: 'Grosir' };
      return { price: Number(p.retail) || 0, type: 'Eceran' };
    }

    var customers = [
      { id: 'cust_1', name: 'Bu Ani', phone: '0812-3456-7890', note: 'Langganan kertas HVS. Biasanya bayar awal bulan.', createdAt: created },
      { id: 'cust_2', name: 'Pak Budi', phone: '0813-2222-1100', note: 'Pelanggan kantor desa.', createdAt: created },
      { id: 'cust_3', name: 'Toko Sinar Jaya', phone: '0857-9988-7766', note: 'Ambil barang untuk dijual lagi.', createdAt: created }
    ];

    // Urut dari yang paling lama ke terbaru.
    var trxDefs = [
      { daysAgo: 6, h: 9, m: 12, method: 'Tunai', items: [['p1', 12], ['p3', 10]] },
      { daysAgo: 5, h: 11, m: 40, method: 'QRIS', items: [['j1', 40], ['p4', 3]] },
      { daysAgo: 4, h: 14, m: 5, method: 'Utang', customerId: 'cust_1', note: 'Belanja bulanan, bayar bertahap', items: [['p2', 12], ['p5', 20]] },
      { daysAgo: 3, h: 10, m: 22, method: 'Tunai', items: [['j5', 2], ['j4', 3]] },
      { daysAgo: 2, h: 15, m: 48, method: 'Transfer', customerId: 'cust_2', note: 'Pesanan kantor desa', items: [['j2', 100], ['p8', 3]] },
      { daysAgo: 1, h: 13, m: 15, method: 'Tunai', items: [['p1', 4], ['p3', 5], ['p10', 1]] },
      { daysAgo: 1, h: 16, m: 30, method: 'Utang', customerId: 'cust_3', note: 'Pesanan untuk dijual lagi', items: [['p4', 3], ['p8', 3]] },
      { daysAgo: 0, h: 9, m: 20, method: 'Tunai', items: [['p1', 12], ['p5', 20]] },
      { daysAgo: 0, h: 10, m: 45, method: 'QRIS', items: [['j1', 120], ['p2', 6]] }
    ];

    var transactions = [];
    var cashflows = [];
    var trxByCode = {};

    trxDefs.forEach(function (def, idx) {
      var items = def.items.map(function (pair) {
        var p = products.filter(function (x) { return x.id === pair[0]; })[0];
        var pr = priceFor(p, pair[1]);
        return {
          productId: p.id, name: p.name, unit: p.unit,
          type: p.type === 'jasa' ? 'jasa' : 'barang',
          qty: pair[1], price: pr.price, priceType: pr.type, cost: p.cost
        };
      });
      var total = items.reduce(function (a, it) { return a + it.qty * it.price; }, 0);
      var code = 'TRX-' + String(idx + 1).padStart(4, '0');
      var d = iso(def.daysAgo, def.h, def.m);
      var customer = def.customerId ? customers.filter(function (c) { return c.id === def.customerId; })[0] : null;
      var cash = 0;
      var change = 0;
      if (def.method === 'Tunai') {
        cash = Math.ceil(total / 5000) * 5000;
        change = cash - total;
      }
      var trx = {
        id: 'trx_seed_' + (idx + 1),
        code: code,
        date: d,
        method: def.method,
        customerId: customer ? customer.id : '',
        customerName: customer ? customer.name : '',
        items: items,
        total: total,
        cash: cash,
        change: change,
        note: def.note || ''
      };
      transactions.unshift(trx);
      trxByCode[code] = trx;
      if (def.method !== 'Utang') {
        cashflows.unshift({
          id: 'cf_sale_' + (idx + 1),
          date: day(def.daysAgo),
          direction: 'in',
          kind: 'sale',
          category: 'Penjualan',
          note: 'Penjualan ' + code + (trx.note ? ' · ' + trx.note : ''),
          amount: total,
          ref: trx.id
        });
      }
    });

    // Riwayat stok dari penjualan contoh.
    var stockMoves = [];
    var running = {};
    goods.forEach(function (p) {
      var sold = trxDefs.reduce(function (a, def) {
        var it = def.items.filter(function (pair) { return pair[0] === p.id; })[0];
        return a + (it ? it[1] : 0);
      }, 0);
      running[p.id] = p.stock + sold;
    });
    trxDefs.forEach(function (def, idx) {
      var code = 'TRX-' + String(idx + 1).padStart(4, '0');
      var d = iso(def.daysAgo, def.h, def.m);
      def.items.forEach(function (pair, j) {
        var p = products.filter(function (x) { return x.id === pair[0]; })[0];
        if (p.type === 'jasa') return;
        var before = running[p.id];
        var after = before - pair[1];
        running[p.id] = after;
        stockMoves.unshift({
          id: 'sm_sale_' + (idx + 1) + '_' + (j + 1),
          date: d,
          productId: p.id,
          name: p.name,
          unit: p.unit,
          type: 'sale',
          qty: -pair[1],
          before: before,
          after: after,
          note: 'Penjualan ' + code,
          ref: 'trx_seed_' + (idx + 1)
        });
      });
    });

    // Pembayaran sebagian untuk utang Bu Ani (TRX-0003).
    var trxAni = trxByCode['TRX-0003'];
    var debtPayments = [];
    if (trxAni) {
      debtPayments.push({
        id: 'dp_seed_1',
        date: iso(2, 10, 0),
        customerId: 'cust_1',
        customerName: 'Bu Ani',
        trxId: trxAni.id,
        trxCode: trxAni.code,
        amount: 50000,
        note: 'Cicilan pertama'
      });
      cashflows.unshift({
        id: 'cf_debt_1',
        date: day(2),
        direction: 'in',
        kind: 'debt',
        category: 'Pelunasan Utang',
        note: 'Pelunasan TRX-0003 · Bu Ani · Cicilan pertama',
        amount: 50000,
        ref: trxAni.id
      });
    }

    // Pemasukan lain dan pengeluaran contoh.
    cashflows.push(
      { id: 'cf_other_1', date: day(3), direction: 'in', kind: 'other_income', category: 'Jasa Laminating', note: 'Laminating 25 lembar', amount: 45000, ref: '' },
      { id: 'cf_other_2', date: day(1), direction: 'in', kind: 'other_income', category: 'Komisi Jual Pulsa', note: 'Titipan pelanggan', amount: 25000, ref: '' },
      { id: 'cf_out_1', date: day(5), direction: 'out', kind: 'manual', category: 'Pembelian Stok ATK', note: 'Restock pulpen dan buku', amount: 350000, ref: '' },
      { id: 'cf_out_2', date: day(2), direction: 'out', kind: 'manual', category: 'Listrik & Internet', note: 'Token listrik dan wifi', amount: 120000, ref: '' }
    );

    return {
      version: 1,
      categories: categories,
      products: products,
      transactions: transactions,
      cashflows: cashflows,
      stockMoves: stockMoves,
      customers: customers,
      debtPayments: debtPayments,
      counters: { trx: trxDefs.length }
    };
  }

  // ---------- Modal Data Demo ----------
  function openDemoDataModal() {
    openDemoModal(
      'Data Demo',
      '<p style="margin-top:0">Versi demo ini berjalan tanpa server. Semua data disimpan di browser Anda sendiri (<em>localStorage</em>), jadi data tidak memengaruhi toko asli dan tidak terbagi dengan pengunjung lain.</p>' +
      '<div class="list-row"><span class="muted">Data saat ini</span><span id="demoCounts">Memuat...</span></div>' +
      '<div class="form-actions" style="margin-top:14px">' +
        '<button type="button" class="btn" id="demoEmptyBtn">Mulai dari Data Kosong</button>' +
        '<button type="button" class="btn primary" id="demoSeedBtn">Muat Data Contoh</button>' +
      '</div>' +
      '<p class="muted small" style="margin-bottom:0">Data contoh berisi barang, jasa, transaksi, pelanggan, utang, kategori, dan catatan kas.</p>',
      function (body) {
        fetchState().then(function (json) {
          var d = (json && json.data) || {};
          var counts = el('demoCounts');
          if (!counts) return;
          var goodsCount = (d.products || []).filter(function (p) { return p.type !== 'jasa'; }).length;
          var serviceCount = (d.products || []).filter(function (p) { return p.type === 'jasa'; }).length;
          counts.textContent = (d.products || []).length
            ? goodsCount + ' barang, ' + serviceCount + ' jasa, ' + (d.transactions || []).length + ' transaksi, ' + (d.customers || []).length + ' pelanggan'
            : 'Kosong';
        }).catch(function () {
          var counts = el('demoCounts');
          if (counts) counts.textContent = '-';
        });

        body.querySelector('#demoSeedBtn').addEventListener('click', async function () {
          if (!window.confirm('Muat data contoh? Data demo di browser ini akan diganti dengan data contoh.')) return;
          try {
            await replaceState(buildSampleData());
          } catch (e) {
            toast(e && e.message ? e.message : 'Gagal memuat data contoh', 'error');
          }
        });

        body.querySelector('#demoEmptyBtn').addEventListener('click', async function () {
          if (!window.confirm('Mulai dari data kosong? Semua data demo di browser ini akan dihapus.')) return;
          try {
            await replaceState(Demo.emptyState());
          } catch (e) {
            toast(e && e.message ? e.message : 'Gagal mengosongkan data', 'error');
          }
        });
      }
    );
  }

  // ---------- Kelola Pengguna Demo ----------
  function openUsersModal() {
    var session = Demo.getSession();
    if (!session || session.role !== 'admin') {
      toast('Hanya admin yang bisa mengelola pengguna', 'error');
      return;
    }
    var users = Demo.getUsers();
    var rows = users.map(function (u) {
      var roleLabel = u.role === 'admin' ? 'Admin' : 'Tamu (baca-saja)';
      var isSelf = u.username === session.username;
      return '<tr>' +
        '<td><strong>' + escapeHTML(u.username) + '</strong>' + (isSelf ? ' <span class="muted small">(akun aktif)</span>' : '') + '</td>' +
        '<td><span class="badge ' + (u.role === 'admin' ? '' : 'warn') + '">' + roleLabel + '</span></td>' +
        '<td class="right">' +
          '<button type="button" class="btn sm" data-edit-user="' + escapeHTML(u.username) + '">Ubah</button> ' +
          (isSelf ? '' : '<button type="button" class="btn sm ghost" data-del-user="' + escapeHTML(u.username) + '">Hapus</button>') +
        '</td></tr>';
    }).join('');

    openDemoModal(
      'Kelola Pengguna Demo',
      '<p style="margin-top:0" class="muted small">Akun demo disimpan di browser ini. Jangan pakai password asli.</p>' +
      '<div class="table-wrap"><table class="table">' +
        '<thead><tr><th>Username</th><th>Peran</th><th></th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table></div>' +
      '<h3 style="font-size:14px;margin:16px 0 8px">Tambah Pengguna</h3>' +
      '<form id="addUserForm" class="form-grid">' +
        '<div class="field"><label>Username *</label><input class="input" name="username" maxlength="30" autocomplete="off" required></div>' +
        '<div class="field"><label>Password *</label><input class="input" name="password" type="text" maxlength="60" autocomplete="off" required></div>' +
        '<div class="field"><label>Peran</label><select class="select" name="role"><option value="admin">Admin (bisa mengubah data)</option><option value="guest">Tamu (baca-saja)</option></select></div>' +
        '<div class="field" style="display:flex;align-items:flex-end"><button type="submit" class="btn primary">Tambah Pengguna</button></div>' +
      '</form>',
      function (body) {
        body.querySelector('#addUserForm').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var username = String(fd.get('username') || '').trim();
          var password = String(fd.get('password') || '');
          var role = fd.get('role') === 'guest' ? 'guest' : 'admin';
          if (!username || /\s/.test(username)) { toast('Username tidak boleh kosong atau mengandung spasi', 'error'); return; }
          if (password.length < 4) { toast('Password minimal 4 karakter', 'error'); return; }
          var list = Demo.getUsers();
          if (list.some(function (u) { return u.username === username; })) {
            toast('Username sudah dipakai', 'error');
            return;
          }
          list.push({ username: username, password: password, role: role });
          Demo.saveUsers(list);
          toast('Pengguna ditambahkan');
          openUsersModal();
        });

        body.querySelectorAll('[data-edit-user]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            openUserEditModal(btn.dataset.editUser);
          });
        });

        body.querySelectorAll('[data-del-user]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            deleteUser(btn.dataset.delUser);
          });
        });
      },
      true
    );
  }

  function openUserEditModal(username) {
    var list = Demo.getUsers();
    var target = list.filter(function (u) { return u.username === username; })[0];
    if (!target) { toast('Pengguna tidak ditemukan', 'error'); openUsersModal(); return; }
    var session = Demo.getSession();
    var isSelf = session && session.username === username;

    openDemoModal(
      'Ubah Pengguna',
      '<form id="editUserForm" class="form-grid">' +
        '<div class="field"><label>Username</label><input class="input" name="username" value="' + escapeHTML(target.username) + '" ' + (isSelf ? 'disabled' : '') + ' required></div>' +
        '<div class="field"><label>Password baru (kosongkan bila tidak diubah)</label><input class="input" name="password" type="text" maxlength="60" autocomplete="off" placeholder="Password baru"></div>' +
        '<div class="field"><label>Peran</label><select class="select" name="role" ' + (isSelf ? 'disabled' : '') + '>' +
          '<option value="admin" ' + (target.role === 'admin' ? 'selected' : '') + '>Admin (bisa mengubah data)</option>' +
          '<option value="guest" ' + (target.role === 'guest' ? 'selected' : '') + '>Tamu (baca-saja)</option>' +
        '</select></div>' +
        '<div class="form-actions span-2">' +
          '<button type="button" class="btn" id="cancelEditUser">Batal</button>' +
          '<button type="submit" class="btn primary">Simpan Perubahan</button>' +
        '</div>' +
      '</form>' +
      (isSelf ? '<p class="muted small">Untuk akun yang sedang dipakai, username dan peran tidak bisa diubah. Password tetap bisa diganti.</p>' : ''),
      function (body) {
        body.querySelector('#cancelEditUser').addEventListener('click', openUsersModal);
        body.querySelector('#editUserForm').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          var newUsername = isSelf ? target.username : String(fd.get('username') || '').trim();
          var newPassword = String(fd.get('password') || '');
          var newRole = isSelf ? target.role : (fd.get('role') === 'guest' ? 'guest' : 'admin');
          if (!newUsername || /\s/.test(newUsername)) { toast('Username tidak boleh kosong atau mengandung spasi', 'error'); return; }
          if (newPassword && newPassword.length < 4) { toast('Password minimal 4 karakter', 'error'); return; }
          var users = Demo.getUsers();
          var idx = users.findIndex(function (u) { return u.username === username; });
          if (idx < 0) { toast('Pengguna tidak ditemukan', 'error'); openUsersModal(); return; }
          if (newUsername !== username && users.some(function (u) { return u.username === newUsername; })) {
            toast('Username sudah dipakai', 'error');
            return;
          }
          var adminCount = users.filter(function (u) { return u.role === 'admin'; }).length;
          if (target.role === 'admin' && newRole !== 'admin' && adminCount <= 1) {
            toast('Harus ada minimal satu admin', 'error');
            return;
          }
          var updated = {
            username: newUsername,
            password: newPassword || target.password,
            role: newRole
          };
          users[idx] = updated;
          Demo.saveUsers(users);
          toast('Pengguna diperbarui');
          openUsersModal();
        });
      }
    );
  }

  function deleteUser(username) {
    var session = Demo.getSession();
    if (session && session.username === username) {
      toast('Tidak bisa menghapus akun yang sedang dipakai', 'error');
      return;
    }
    var users = Demo.getUsers();
    var target = users.filter(function (u) { return u.username === username; })[0];
    if (!target) return;
    if (target.role === 'admin' && users.filter(function (u) { return u.role === 'admin'; }).length <= 1) {
      toast('Harus ada minimal satu admin', 'error');
      return;
    }
    if (!window.confirm('Hapus pengguna "' + username + '"?')) return;
    Demo.saveUsers(users.filter(function (u) { return u.username !== username; }));
    toast('Pengguna dihapus');
    openUsersModal();
  }

  function escapeHTML(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---------- Tombol di sidebar ----------
  function syncDemoButtons() {
    var dataBtn = el('demoDataBtn');
    var usersBtn = el('demoUsersBtn');
    if (!dataBtn) return;
    var session = Demo.getSession();
    var appBox = document.querySelector('.app');
    var appVisible = appBox && appBox.style.display !== 'none';
    var show = !!(session && appVisible);
    dataBtn.hidden = !show;
    dataBtn.style.display = show ? '' : 'none';
    usersBtn.hidden = !(show && session.role === 'admin');
    usersBtn.style.display = (show && session.role === 'admin') ? '' : 'none';
  }

  var dataBtn = el('demoDataBtn');
  if (dataBtn) {
    dataBtn.addEventListener('click', function () {
      var session = Demo.getSession();
      if (!session || session.role !== 'admin') {
        toast('Hanya admin yang bisa memuat data contoh', 'error');
        return;
      }
      openDemoDataModal();
    });
  }
  var usersBtn = el('demoUsersBtn');
  if (usersBtn) {
    usersBtn.addEventListener('click', openUsersModal);
  }
  setInterval(syncDemoButtons, 500);
  window.addEventListener('hashchange', syncDemoButtons);

  // ---------- Petunjuk akun demo & logo di layar masuk ----------
  function fixLoginScreen() {
    var screen = el('loginScreen');
    if (!screen) return;
    var hint = screen.querySelector('.login-guest-hint');
    if (hint && !hint.dataset.demoPatched) {
      hint.dataset.demoPatched = '1';
      hint.innerHTML = 'Akun demo: username <strong>admin</strong>, password <strong>demo123</strong> (bisa mengubah data). ' +
        'Tamu baca-saja: username <strong>tamu</strong>, password <strong>awaytamu</strong>. ' +
        'Data demo tersimpan di browser ini saja.';
    }
    screen.querySelectorAll('img').forEach(function (img) {
      var src = img.getAttribute('src') || '';
      if (src.indexOf('/icons/') === 0) {
        img.setAttribute('src', 'public' + src);
      }
    });
  }

  new MutationObserver(fixLoginScreen).observe(document.body, { childList: true, subtree: true });
  fixLoginScreen();
})();
