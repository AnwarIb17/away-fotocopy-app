# Away Fotocopy

Aplikasi web toko ATK & fotocopy dengan gaya bersih. Fiturnya: kasir, stok, barcode, kategori, harga grosir/eceran, kas (alur kas), transaksi, laporan, pelanggan dan utang, ekspor CSV, cadangan, mode offline (PWA), login admin, mode tamu baca-saja, serta data barang dan jasa.

Aplikasi berjalan di Cloudflare Workers. File tampilan (HTML/CSS/JS) adalah file statis, dan data toko disimpan sebagai satu dokumen JSON di Cloudflare D1 (tabel `app_state`).

## Struktur folder

- `server/worker.js` — Worker: melayani file statis, login, sesi, dan API `/api/state`.
- `public/` — file statis: `index.html`, `css/`, `js/`, `icons/`, `sw.js`, `manifest.webmanifest`.
- `freebuff-site.json` — manifest deploy Cloudflare Sites (entrypoint, folder aset).
- `wrangler.local.jsonc` — konfigurasi untuk uji lokal dengan Wrangler.
- `tools/` — alat bantu gambar logo (tidak ikut ke git).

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

## Lisensi

Proyek ini memakai lisensi MIT. Lihat berkas [LICENSE](LICENSE).
