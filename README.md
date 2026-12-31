# Away Fotocopy

Aplikasi toko ATK & fotocopy untuk **Away Fotocopy**. Tampilannya bersih, berbahasa Indonesia, dan bisa dipasang seperti aplikasi di layar utama HP. Aplikasi bisa dipakai saat internet putus.

Repo ini menyediakan **versi demo statis untuk GitHub Pages**. Semua data di demo disimpan di browser masing-masing pengunjung, jadi siapa pun bisa mencoba semua fitur tanpa mengubah data toko asli.

## Demo online (GitHub Pages)

**Coba di sini:** https://anwarib17.github.io/away-fotocopy-app/

Versi demo berjalan tanpa server. Data disimpan di browser Anda sendiri (<em>localStorage</em>) dan tidak terbagi dengan pengunjung lain.

### Akun demo

| Peran | Username | Password | Bisa apa |
| --- | --- | --- | --- |
| Admin demo | `admin` | `demo123` | Melihat dan mengubah semua data |
| Tamu (baca-saja) | `tamu` | `awaytamu` | Hanya melihat data |

Akun di atas hanya untuk demo, bukan akun toko asli. Di menu **Kelola Pengguna**, admin demo juga bisa menambah, mengubah, atau menghapus akun demo lain. Akun disimpan di browser yang dipakai.

### Memuat data dummy

1. Masuk sebagai admin demo (`admin` / `demo123`).
2. Buka tombol **Data Demo** di sidebar kiri.
3. Pilih **Muat Data Contoh**. Data contoh berisi 10 barang, 5 jasa, 9 transaksi (termasuk transaksi utang), 3 pelanggan, pembayaran utang, kategori, riwayat stok, dan catatan kas.
4. Ingin mulai dari nol? Pilih **Mulai dari Data Kosong** di jendela yang sama.

## Fitur

- **Dashboard** — ringkasan penjualan, kas, dan stok hari ini.
- **Kasir** — catat penjualan, harga grosir/eceran, hitung kembalian, pilih pelanggan, dan cetak struk.
- **Transaksi** — cari dan saring riwayat penjualan, lihat detail transaksi.
- **Barang dan jasa** — stok, harga, barcode, kategori, dan item jasa (misalnya fotocopy, print, laminating).
- **Stok** — barang masuk, barang keluar, riwayat stok, dan stok opname.
- **Kategori** — kelola kategori barang dan jasa.
- **Alur Kas** — catat uang masuk dan uang keluar.
- **Laporan** — laba kotor serta barang dan jasa terlaris.
- **Pelanggan dan utang** — catatan pelanggan, utang, dan pembayaran bertahap.
- **Cadangan** — ekspor data (CSV), cadangan penuh (JSON), dan pulihkan dari cadangan.
- **Kelola pengguna** (khusus demo) — tambah, ubah, dan hapus akun demo di browser.
- **Mode offline (PWA)** — service worker menyimpan tampilan agar aplikasi tetap terbuka saat internet putus.

## Teknologi

- **Halaman statis** — HTML, CSS, dan JavaScript biasa.
- **Service worker** — cache tampilan untuk mode offline dan pemasangan PWA.
- **Penyimpanan demo** — `localStorage` browser untuk data, akun, dan sesi demo.
- **Aplikasi lengkap (opsional)** — Cloudflare Worker (`server/worker.js`) dan database Cloudflare D1 untuk data toko asli. Bagian ini tidak dipakai oleh demo GitHub Pages.

## Struktur folder

- `index.html` — halaman masuk versi demo statis untuk GitHub Pages.
- `demo/demo-runtime.js` — tiruan server demo di browser: login, sesi, dan simpan/muat data.
- `demo/demo-setup.js` — data contoh, mulai dari data kosong, kelola pengguna demo, dan petunjuk akun demo.
- `demo-sw.js` — service worker versi demo.
- `manifest.webmanifest` — data PWA versi demo.
- `public/` — aplikasi utama (dipakai demo maupun Cloudflare):
  - `index.html` — halaman utama aplikasi.
  - `css/style.css` — gaya tampilan.
  - `js/app.js` — logika aplikasi dan semua halaman menu.
  - `js/store.js` — penyimpanan data dan sinkronisasi dengan server.
  - `js/barcode.js` — pembuatan dan pembacaan barcode.
  - `icons/` — logo dan ikon aplikasi.
  - `sw.js`, `manifest.webmanifest` — service worker dan data PWA versi aplikasi utama.
- `server/worker.js` — Worker untuk aplikasi lengkap: melayani file statis, login, sesi, dan API `/api/state`.
- `wrangler.local.jsonc` — konfigurasi uji lokal Worker dengan Wrangler.
- `freebuff-site.json` — manifest deploy Worker dan folder `public/`.
- `LICENSE` — lisensi MIT.

## Jalankan di lokal

### Versi demo (tanpa server)

Butuh server file statis sederhana karena aplikasi memakai modul JavaScript. Dari folder utama proyek:

```
python3 -m http.server 8000
```

Atau, bila punya Node.js:

```
npx serve .
```

Lalu buka `http://localhost:8000`. Versi demo tidak butuh akun Cloudflare atau database.

### Versi aplikasi lengkap (opsional)

Versi dengan Cloudflare Worker dan D1 membutuhkan akun Cloudflare sendiri:

1. Buat database D1, lalu hubungkan ke Worker dengan binding bernama `DB`.
2. Isi nilai rahasia `SESSION_SECRET`, `ADMIN_SALT`, dan `ADMIN_HASH` di lingkungan Cloudflare atau berkas `.dev.vars` (berkas ini tidak ikut ke git). Nilai asli tidak disimpan di repo ini.
3. Jalankan lokal:

   ```
   npx wrangler dev -c wrangler.local.jsonc
   ```

4. Buka alamat yang ditampilkan (biasanya `http://localhost:8787`), lalu masuk dengan akun admin yang Anda buat sendiri.

## Catatan

- Data demo (barang, transaksi, akun, dan sesi) tersimpan di browser masing-masing pengunjung. Membersihkan data situs di browser akan mengembalikan demo ke kondisi kosong.
- Demo GitHub Pages tidak terhubung ke data toko asli. Perubahan di demo tidak memengaruhi toko asli.
- GitHub Pages hanya menyajikan file statis. Login, sesi, dan data demo ditangani di browser, bukan oleh Worker.
- Jangan menulis password atau rahasia asli di repo ini.

## Lisensi

Proyek ini memakai lisensi MIT. Lihat berkas [LICENSE](LICENSE).
