# Kopi Pia — Web Jasa Order Kopi

*Beli kopi murah disini aja.* Roadmap bisnis: [`ROADMAP.md`](ROADMAP.md) · Deploy & domain sendiri: [`DEPLOY.md`](DEPLOY.md) · Strategi marketing: [MARKETING.md](MARKETING.md)

Situs statis (HTML + CSS + JS) yang terhubung ke **Supabase** untuk menu, outlet, akun, poin,
pesanan, dan admin. Tanpa Supabase, situs tetap jalan dalam mode lokal (data di browser saja).

---

## A. Hubungkan ke Supabase (±10 menit)

1. **Buat project** di <https://supabase.com> → *New project* (paket gratis cukup).
   Pilih region **Singapore** agar cepat dari Indonesia.
2. **Buat database:** buka *SQL Editor* → *New query* → tempel isi `supabase/schema.sql` → **Run**.
3. **Isi data awal:** *New query* lagi → tempel isi `supabase/seed.sql` → **Run**.
   (Berisi menu, outlet contoh, password WiFi, dan pengumuman contoh dari `data.js`.)
4. **Ambil kunci:** *Project Settings → API Keys* (atau tombol **Connect**). Salin:
   - **Project URL** → `https://xxxx.supabase.co`
   - **Publishable key** (`sb_publishable_...`) atau **anon public key**
   
   ⚠️ JANGAN pakai *secret* / *service_role* key — key itu tidak boleh ada di website.
5. **Isi di `data.js`:**
   ```js
   supabaseUrl: 'https://xxxx.supabase.co',
   supabaseKey: 'sb_publishable_xxxxxxxx',
   ```
6. **Buat akun admin:**
   - *Authentication → Users → Add user → Create new user* (isi email + password, centang *Auto Confirm User*).
   - Salin **User UID**-nya, lalu jalankan di SQL Editor:
     ```sql
     insert into public.admins (user_id) values ('TEMPEL-USER-UID-DI-SINI');
     ```
   - (Disarankan) *Authentication → Sign In / Providers* → matikan **Allow new users to sign up**.
7. Upload folder ini ke hosting statis (Netlify, Vercel, GitHub Pages, cPanel) dan buka situsnya.
   Admin Panel: menu sidebar **Admin Panel** atau `https://situsmu/?admin=1` → login email + password admin.

### Update: pilihan outlet dari daftar
Jika database dibuat sebelum update ini, jalankan **sekali** isi `supabase/update-outlet-list.sql`
di SQL Editor (aman, tidak menghapus data). File ini menambah kolom `city` ke tabel `outlets`.

### Menu resmi + harga jual sendiri
Jalankan `supabase/import-menu-resmi.sql` di SQL Editor → **Run**: memasukkan **77 menu Kopi Kenangan** dan
**79 menu Fore Coffee** lengkap dengan foto dan harga resmi (dari situs resmi brand), serta menghapus menu contoh
satuan (Paket Hemat & menu Tomoro tetap). Lalu buka **Admin Panel → Harga Menu**: isi harga jual Kopi Pia per menu
(atau pakai *Isi cepat: resmi − X%*), klik **Simpan**. Tombol **CSV** mengunduh tabel harga untuk dicek di Excel.
Aman dijalankan ulang: harga jual, stok, dan best seller yang sudah kamu atur tidak ditimpa.
Foto menu ditampilkan langsung dari server brand; jika suatu foto gagal dimuat, kartu menu menampilkan ikon.

### Outlet terdekat otomatis
Jalankan `supabase/outlet-koordinat.sql` di SQL Editor → **Run** (menambah kolom `lat`/`lng` dan mengisi koordinat
1.985 outlet). Saat web/aplikasi dibuka, browser meminta izin lokasi; jika diizinkan, outlet terdekat (maks. 30 km)
dipilih otomatis untuk brand yang aktif. Lokasi hanya diproses di HP pelanggan, tidak dikirim ke server.
Pelanggan tetap bisa mengganti outlet manual; pilihan manual dihormati selama 6 jam. Di jendela Pilih Outlet ada
tombol **Outlet terdekat** dan pilihan kota **📍 Terdekat dari lokasimu** (30 outlet terdekat beserta jaraknya).
Outlet baru yang ditambahkan tanpa koordinat tetap bisa dipilih manual.

### Aplikasi HP (PWA)
Web ini bisa dipasang seperti aplikasi di layar utama HP: `manifest.webmanifest`, ikon di `icons/`, `sw.js`
(service worker), dan `offline.html`. Pengunjung melihat banner **Pasang aplikasi Kopi Pia** (atau menu ☰ →
**Install Aplikasi Kopi Pia**): Android langsung install, iPhone diberi petunjuk *Bagikan → Tambahkan ke Layar Utama*.
Tekan lama ikon aplikasi untuk pintasan: Lacak Pesanan, Best Seller, Ganti Outlet, Check-in.
Data menu, harga, outlet, dan pesanan tidak disimpan oleh service worker, jadi selalu terbaru.
Jika suatu saat mengubah daftar file di `SHELL` pada `sw.js`, naikkan juga `VERSION` (mis. `kopipia-v2`).

### Kelola menu & jam buka outlet dari Admin Panel
Jalankan **sekali** `supabase/admin-editor.sql` di SQL Editor → **Run** (membuat nomor id otomatis untuk menu baru
dan tempat penyimpanan foto menu). Setelah itu di **Admin Panel**:
- **🍽️ Kelola Menu**: tambah menu baru, ubah nama/kategori/harga/deskripsi, upload foto (otomatis dikecilkan), tandai
  Best Seller/Tersedia, atau hapus menu.
- **🕒 Jam Buka Outlet**: ubah jam buka per outlet (format `07:00 - 22:00`), atau isi massal per brand/kota untuk outlet
  yang jamnya masih kosong.

### Import outlet seluruh Indonesia (disarankan)
Jalankan isi `supabase/import-outlets-indonesia.sql` di SQL Editor → **Run** (aman dijalankan ulang).
Berisi **1.416 outlet Kopi Kenangan** dan **417 outlet Fore Coffee** dari situs resmi masing-masing brand,
lengkap dengan kota, alamat, dan jam buka. Outlet yang sudah ada diperbarui; kolom `premium` (Outlet Mahal)
yang sudah kamu atur tidak diubah. Versi CSV: `data-outlet/outlets-indonesia.csv`.
Untuk **Tomoro Coffee** (situs resminya tidak memuat daftar outlet), jalankan `supabase/import-outlets-tomoro.sql`:
153 outlet dari [Overture Maps](https://overturemaps.org) (memuat data © kontributor OpenStreetMap, ODbL). Ini data
komunitas, jadi belum semua outlet Tomoro tercakup dan jam buka kosong. Lengkapi atau tambah manual di tabel `outlets` (ID 200001+).
File ini juga menghapus 5 outlet contoh Tomoro.

### Import daftar outlet asli (CSV)
File di folder `data-outlet/` (mis. `outlets-jakarta.csv`) sudah sesuai kolom tabel `outlets`.
*Table Editor → outlets → Insert → Import data from CSV* → pilih file → Import.
ID outlet: Kopi Kenangan 100001+, Tomoro Coffee 200001+, Fore Coffee 300001+ (tidak bentrok dengan outlet contoh 1–25).
Setelah outlet asli masuk, outlet contoh bisa dihapus: `delete from public.outlets where id between 1 and 25;`

## Cetak Pasfoto (`/pasfoto` dan `/pasfoto/admin`)

Pelanggan mengunggah foto, background diganti merah/biru otomatis, ukuran dan jumlah bebas, bayar QRIS, lalu dapat invoice.
Admin mengecek pembayaran, menyusun foto ke kertas (PDF/JPG/cetak langsung), lalu menekan **Pesanan sudah siap**.

1. Jalankan `supabase/pasfoto.sql` di SQL Editor (setelah `schema.sql`; aman diulang).
2. Buka `/pasfoto/admin`, login dengan akun admin yang sama, lalu isi harga dan kertas di **Pengaturan**.
3. Tes tanpa database: `/pasfoto?coba=1` dan `/pasfoto/admin?coba=1` di browser yang sama (keluar: `?coba=0`).

- Jika QRIS diganti, ganti juga `qrisPayload` di `pasfoto/config.js` (atau kosongkan agar memakai gambar `qris.jpg`).
- Pembayaran dicek manual oleh admin. Konfirmasi otomatis perlu payment gateway (mis. Midtrans/Xendit).
- Foto pelanggan ada di bucket privat `pasfoto`. Hapus lewat **Selesai → Hapus foto** agar penyimpanan tidak penuh.
- Mesin AI berjalan di perangkat pengguna dari `vendor/pasfoto/` (±30 MB, diunduh sekali). Lisensi: `vendor/pasfoto/LISENSI.txt`.

## B. Mengelola data sehari-hari (di Supabase → *Table Editor*)

| Yang ingin diubah | Tabel | Catatan |
|---|---|---|
| Menu, harga, foto, best seller | `products` | `image_url` = link foto; `bundle` = isi paket (JSON) |
| Stok habis/ready | `products.available` | atau lewat **Admin Panel → Stok Menu** |
| Outlet | `outlets` | Pelanggan pilih brand → kota → outlet. Kolom `city` = isi pilihan kota; `premium = true` → "Outlet Mahal" (+Rp2.000/item) |
| Password WiFi harian | `settings` key `wifi` | `{"Kopi Kenangan": ["pass1","pass2"], ...}` |
| Pengumuman / toko buka-tutup | `settings` key `announcement` | `status`: `"BUKA"` / `"TUTUP"` |
| Status pesanan | Admin Panel | **Selesai** → cashback poin otomatis masuk; **Batal** → poin yang dipakai dikembalikan |

Kategori menu baru otomatis muncul sebagai tab. Biaya (fee jasdor, ongkir, dll) ada di dua
tempat — **samakan keduanya** jika diubah: `CONFIG` di `data.js` (tampilan) dan bagian
*KONFIGURASI BIAYA* fungsi `place_order` di `supabase/schema.sql` (perhitungan resmi).
Setelah mengubah `schema.sql`, jalankan ulang file itu di SQL Editor (aman, tidak menghapus data).

## C. Keamanan (sudah diatur oleh `schema.sql`)

- Semua tabel memakai **Row Level Security**. Pengunjung hanya bisa *membaca* menu, outlet, dan settings.
- Data customer, pesanan, poin, dan bukti share **tidak bisa dibaca langsung** — hanya lewat fungsi
  server (login PIN, check-in, order, lacak) atau oleh admin.
- PIN disimpan sebagai hash bcrypt, bukan teks asli.
- Total harga, diskon loyalty, diskon poin, promo share, dan cashback **dihitung ulang di server**,
  jadi tidak bisa dimanipulasi dari browser.

## D. Pengaturan di `data.js`

Sudah diisi: Supabase URL/key, nomor WA admin (`waAdmin` = 085117787848), saluran WA (`waChannel`),
dan QRIS (`qris.jpg`, JASDOR PIA, NMID ID1026660209408). Nomor admin kedua (`waAdmin2`) opsional —
jika diisi, tombolnya muncul otomatis di "Cara Order". `adminPassword` hanya dipakai di mode lokal.

## E. Build ulang CSS (hanya jika menambah class Tailwind baru)

```bash
npx tailwindcss@3 -c tailwind.config.js -i tailwind.src.css -o tailwind.css --minify
```
