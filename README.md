# Away Fotocopy

Aplikasi toko ATK & fotocopy untuk **Away Fotocopy**. Tampilannya bersih, berbahasa Indonesia, dan bisa dipasang seperti aplikasi di layar utama HP. Data toko disimpan di Cloudflare D1, dan aplikasi tetap bisa dibuka saat internet putus.

## Fitur utama

- **Dashboard** — ringkasan toko hari ini.
- **Kasir** — catat penjualan, hitung kembalian, dan cetak struk.
- **Transaksi** — cari dan saring riwayat penjualan, lihat detail transaksi.
- **Barang dan jasa** — stok, harga grosir/eceran, barcode, foto/logo, dan item jasa (misalnya fotocopy).
- **Stok** — barang masuk, barang keluar, riwayat stok, dan stok opname.
- **Kategori** — kelola kategori barang.
- **Alur Kas** — catat uang masuk dan uang keluar.
- **Laporan** — laba kotor serta barang dan jasa terlaris.
- **Pelanggan dan utang** — catatan pelanggan dan utang.
- **Cadangan** — ekspor data (CSV) dan cadangan penuh, serta pulihkan dari cadangan.
- **Mode offline (PWA)** — service worker menyimpan tampilan di perangkat; data tetap diambil dari server.
- **Login** — admin (bisa mengubah data) dan mode tamu (baca-saja).

## Alamat aplikasi

- **Produksi:** https://away-fotocopy-w3si1e.freebuff.site
- **Preview (untuk coba/demo):** https://away-fotocopy-w3si1e-preview.freebuff.site — masih aktif saat README ini ditulis (31 Desember 2026). Preview memakai database D1 terpisah dari produksi, jadi data di preview tidak memengaruhi data produksi.

## Cara coba

**Tanpa login:** buka alamat aplikasi. Halaman login tampil lebih dulu; data toko baru terlihat setelah masuk.

**Masuk sebagai tamu (baca-saja):** gunakan akun tamu publik di bagian [Akun tamu](#akun-tamu). Semua menu bisa dilihat, tetapi perubahan data ditolak.

**Masuk sebagai admin:**

1. Buka alamat aplikasi, lalu isi username `admin` dan password admin yang Anda tentukan sendiri.
2. Password admin tidak ada di kode. Di Cloudflare, password dicocokkan dengan nilai hash di secret `ADMIN_HASH` (lihat [Mengatur secret Cloudflare](#mengatur-secret-cloudflare)).
3. Setelah masuk, coba menu Kasir, Barang, Stok, Alur Kas, Laporan, dan Cadangan.

Password admin tidak ditulis di README ini dan tidak boleh dibagikan.

## Teknologi

- **Halaman statis** — HTML, CSS, dan JavaScript biasa di folder `public/`.
- **Cloudflare Worker** — `server/worker.js`: melayani file statis, login, sesi, dan API `/api/state`.
- **Cloudflare D1** — database SQL. Data toko disimpan sebagai satu dokumen JSON di tabel `app_state`.
- **Service worker** — `public/sw.js`: cache tampilan agar aplikasi bisa dibuka offline dan dipasang sebagai PWA.
- **Wrangler** — alat Cloudflare untuk menjalankan dan menerbitkan Worker.

## Struktur folder

- `server/worker.js` — Worker: melayani file statis, login, sesi, dan API `/api/state`.
- `public/` — file statis:
  - `index.html` — halaman utama.
  - `css/style.css` — gaya tampilan.
  - `js/app.js` — logika aplikasi dan semua halaman menu.
  - `js/store.js` — penyimpanan data dan sinkronisasi dengan server.
  - `js/barcode.js` — pembuatan dan pembacaan barcode.
  - `icons/` — logo dan ikon aplikasi.
  - `sw.js` — service worker (cache offline).
  - `manifest.webmanifest` — data PWA.
- `freebuff-site.json` — manifest deploy Cloudflare Sites (entrypoint, folder aset).
- `wrangler.local.jsonc` — konfigurasi untuk uji lokal dengan Wrangler.
- `LICENSE` — lisensi MIT.
- `.gitignore` — daftar berkas yang tidak ikut ke git (termasuk `.dev.vars`).
- `tools/`, `backups/`, `shots/` — alat bantu dan hasil uji lokal (tidak ikut ke git).

## Cara pasang (lokal)

Butuh Node.js 18 atau lebih baru. Wrangler dijalankan lewat `npx`, jadi tidak perlu dipasang global.

1. Ambil kode proyek ini.
2. Buat berkas `.dev.vars` di folder utama (berkas ini tidak ikut ke git). Isinya tiga baris variabel rahasia, lihat bagian [Membuat nilai secret](#membuat-nilai-secret):

   ```
   SESSION_SECRET=<hasil openssl rand -hex 32>
   ADMIN_SALT=<hasil openssl rand -hex 16>
   ADMIN_HASH=<hash PBKDF2 dari password admin>
   ```

3. Jalankan server lokal:

   ```
   npx wrangler dev -c wrangler.local.jsonc
   ```

   Buka alamat yang ditampilkan (biasanya `http://localhost:8787`). Database D1 lokal dibuat otomatis dan tabel `app_state` dibuat saat pertama kali dipakai.

4. Masuk sebagai admin dengan username `admin` dan password yang hash-nya Anda isi di `ADMIN_HASH`.

Catatan: `wrangler.local.jsonc` memakai `database_id` contoh (`00000000-...`). Untuk lokal itu cukup. Untuk produksi, buat database D1 sendiri lalu pakai `database_id` aslinya.

## Cara pasang di Cloudflare (produksi)

1. Buat database D1:

   ```
   npx wrangler d1 create away-fotocopy
   ```

   Catat `database_id` yang ditampilkan.

2. Hubungkan database ke Worker dengan binding bernama **`DB`**. Worker membaca data lewat `env.DB`. Tabel `app_state` dibuat otomatis oleh Worker saat pertama kali dipakai.

3. Pasang kode Worker dan folder `public/` sebagai aset statis. Proyek ini memakai `freebuff-site.json`:

   ```json
   {
     "entrypoint": "worker.js",
     "compatibilityDate": "2026-12-01",
     "modules": [{ "name": "worker.js", "type": "esm", "path": "server/worker.js" }],
     "assetsDirectory": "public",
     "spa": false
   }
   ```

   Binding `DB` diatur di pengaturan situs/Worker (bukan di berkas manifest).

4. Atur tiga secret Cloudflare, lihat bagian berikut.

5. Buka alamat situs, lalu login sebagai `admin`.

## Mengatur secret Cloudflare

Worker ini membaca tiga nilai rahasia dari variabel lingkungan (secret) Cloudflare. Nilainya **tidak** disimpan di kode. Jika `ADMIN_SALT`/`ADMIN_HASH` kosong, login admin selalu ditolak. Jika `SESSION_SECRET` kosong, login gagal dengan pesan "Kunci sesi belum diatur di server".

| Nama secret | Isi | Panjang |
| --- | --- | --- |
| `SESSION_SECRET` | kunci acak untuk menandatangani cookie sesi (HMAC-SHA256) | 32 byte acak, ditulis hex (64 karakter) |
| `ADMIN_SALT` | salt acak untuk hash password admin | 16 byte acak, ditulis hex (32 karakter) |
| `ADMIN_HASH` | hash password admin, PBKDF2-SHA256, 100000 iterasi | 32 byte, ditulis hex (64 karakter) |

### Membuat nilai secret

Jalankan perintah ini di komputer Anda sendiri. Jangan simpan hasilnya di kode atau di git.

```
openssl rand -hex 32
```

Hasilnya untuk `SESSION_SECRET`.

```
openssl rand -hex 16
```

Hasilnya untuk `ADMIN_SALT`.

Untuk `ADMIN_HASH`, ganti `passwordAnda` dengan password admin yang Anda inginkan dan `SALT` dengan hasil `ADMIN_SALT`:

```
SALT=<isi ADMIN_SALT> PASS='passwordAnda' node -e "const c=require('crypto');console.log(c.pbkdf2Sync(process.env.PASS,Buffer.from(process.env.SALT,'hex'),100000,32,'sha256').toString('hex'))"
```

Simpan password admin di tempat aman. Password tidak bisa dibaca dari hash.

### Memasang secret lewat Wrangler

Jalankan satu per satu, lalu tempel nilainya saat diminta:

```
npx wrangler secret put SESSION_SECRET
npx wrangler secret put ADMIN_SALT
npx wrangler secret put ADMIN_HASH
```

Ulangi untuk setiap lingkungan yang dipakai (misalnya preview dan production).

### Memasang secret lewat dashboard Cloudflare

1. Buka dashboard Cloudflare → Workers & Pages → pilih Worker/situs Anda.
2. Buka Settings → Variables and Secrets.
3. Tambahkan tiga variabel di atas dengan tipe **Secret** (terenkripsi), untuk lingkungan yang diinginkan.
4. Simpan, lalu terbitkan ulang bila perlu.

Setelah secret diubah, semua sesi login lama otomatis tidak berlaku karena tanda tangannya memakai `SESSION_SECRET`.

### Akun tamu

Akun tamu untuk peninjau porto ada di kode (`server/worker.js`), yaitu username `tamu` dan password `awaytamu`. Akun ini sengaja publik dan hanya bisa membaca data: `PUT /api/state` ditolak dengan kode 403. Bagian ini tidak perlu diatur lewat secret.

## Catatan penting

- **Secret dan database untuk login admin.** Di Cloudflare, login admin membutuhkan secret `ADMIN_HASH`, `ADMIN_SALT`, `SESSION_SECRET`, dan database D1 dengan binding `DB`. Tanpa itu, halaman tampil tetapi login admin dan data tidak berjalan. Lihat bagian [Mengatur secret Cloudflare](#mengatur-secret-cloudflare) dan [Cara pasang di Cloudflare (produksi)](#cara-pasang-di-cloudflare-produksi).
- **GitHub Pages belum aktif.** Repositori GitHub proyek ini masih private, dan paket GitHub saat ini tidak mendukung GitHub Pages untuk repositori private. GitHub Pages juga hanya bisa menyajikan file statis `public/`. Jika nanti Pages dipakai, halaman depan bisa tampil, tetapi login, sesi, dan data tidak akan berjalan karena butuh Cloudflare Worker dan D1.

## Lisensi

Proyek ini memakai lisensi MIT. Lihat berkas [LICENSE](LICENSE).
