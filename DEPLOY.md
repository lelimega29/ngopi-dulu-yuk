# Panduan Deploy & Domain Mandiri — Kopi Pia

Panduan ini menjelaskan cara web Kopi Pia tayang (deploy) dan cara memasang domain sendiri,
misalnya `kopipia.id`, menggantikan alamat `ngopi-dulu-yuk.vercel.app`.

---

## 1. Status saat ini

| Hal | Status |
|---|---|
| Hosting | **Vercel** (paket Hobby, gratis), sudah tersambung ke repo GitHub ini |
| Deploy otomatis | Setiap ada perubahan di branch `main`, Vercel memasang ulang web dalam ±1 menit |
| Preview | Setiap Pull Request mendapat link preview sendiri (muncul di bagian *checks* PR) |
| Alamat sekarang | https://www.kopipia.my.id (domain utama; kopipia.my.id dialihkan ke www) · cadangan: https://ngopi-dulu-yuk.vercel.app |
| Database | Supabase (tidak perlu diubah saat pindah domain) |

Kamu **tidak perlu** menjalankan perintah apa pun di komputer. Cukup merge ke `main`, lalu web otomatis ter-update.

## 2. Apa isi konfigurasi deploy

| File | Fungsi |
|---|---|
| `vercel.json` | Alamat pendek tanpa `.html` (mis. `/syarat-ketentuan`), shortcut (`/privasi`, `/sk`, `/admin`), header keamanan (CSP, HSTS, anti-clickjacking), dan aturan cache |
| `.vercelignore` | File yang **tidak ikut tayang**: `README.md`, `ROADMAP.md`, `DEPLOY.md`, folder `supabase/` dan `data-outlet/`. Strategi bisnis dan skema database jadi tidak bisa dibuka orang lain lewat web |
| `404.html` | Halaman "tidak ditemukan" dengan gaya Kopi Pia |
| `robots.txt`, `sitemap.xml` | Membantu Google mengindeks web. **Ganti domainnya** setelah domain sendiri aktif (langkah 6) |

**Aturan cache:** file HTML, JS, CSS, dan JSON selalu dicek ulang oleh browser, jadi perubahan langsung terlihat.
Gambar di-cache 1 hari, dan file di `vendor/` 30 hari.

> ⚠️ **Kalau nanti menambah layanan luar** (misalnya Google Analytics, Meta Pixel, atau gambar dari CDN tertentu),
> tambahkan domainnya ke `Content-Security-Policy` di `vercel.json`. Kalau tidak, browser akan memblokirnya.
> Gambar dari alamat `https://` mana pun sudah diizinkan.

Alamat pendek yang bisa dibagikan:
- `domainmu/privasi` → Kebijakan Privasi
- `domainmu/sk` atau `/syarat` → Syarat & Ketentuan
- `domainmu/admin` → Admin Panel

---

## 3. (Opsional) Ganti nama alamat Vercel

Kalau belum mau beli domain, kamu bisa mengganti `ngopi-dulu-yuk.vercel.app` menjadi `kopi-pia.vercel.app`:
1. Buka **vercel.com** → project **ngopi-dulu-yuk** → **Settings** → **Domains**.
2. Klik **Add Domain**, ketik `kopi-pia.vercel.app` (jika masih tersedia), lalu klik **Add**.
3. Jadikan alamat utama dengan klik **Edit** pada `ngopi-dulu-yuk.vercel.app` → **Redirect to** `kopi-pia.vercel.app`.

---

## 4. Beli domain

### Pilihan ekstensi

| Ekstensi | Perkiraan harga/tahun | Syarat | Catatan |
|---|---|---|---|
| `.id` | ± Rp200–300 rb | KTP WNI | Paling cocok untuk brand Indonesia, pendek |
| `.com` | ± Rp150–250 rb | – | Dikenal semua orang |
| `.my.id` / `.biz.id` | ± Rp10–50 rb | KTP | Murah, cocok untuk uji coba, tapi kurang profesional |
| `.co.id` | ± Rp300–400 rb | NIB/akta usaha + KTP | Terlihat paling resmi, cocok setelah NIB jadi |

*Harga hanya perkiraan dan sering ada promo tahun pertama. Perhatikan juga **harga perpanjangan**, yang biasanya lebih mahal.*

### Tempat beli
Pilih registrar resmi PANDI (untuk domain `.id`), misalnya Rumahweb, IDCloudHost, Domainesia, Jagoan Hosting,
atau Hostinger/Niagahoster. **Cukup beli domain saja, tidak perlu beli hosting**, karena hosting sudah gratis di Vercel.

### Tips memilih nama
- Pendek dan mudah diucapkan: `kopipia.id`, `kopipia.com`, `belikopipia.id`.
- Hindari memakai nama brand lain (misalnya "kenangan", "fore", "tomoro") di domain, supaya tidak bermasalah secara merek.
- Aktifkan **perpanjangan otomatis** dan **kunci domain** (domain lock) di panel registrar.
- Pakai email yang aktif saat daftar. Selesaikan verifikasi email dan KTP agar domain tidak ditangguhkan.

---

## 5. Sambungkan domain ke Vercel

### Langkah A — Tambahkan domain di Vercel
1. Buka **vercel.com** → project **ngopi-dulu-yuk** → **Settings** → **Domains**.
2. Klik **Add Domain** → ketik `kopipia.id` → **Add**.
3. Vercel akan menawarkan untuk menambahkan `www.kopipia.id` juga. Pilih opsi yang **me-redirect `www` ke `kopipia.id`**
   (atau sebaliknya, yang penting satu alamat utama).
4. Vercel lalu menampilkan **catatan DNS** yang harus dipasang. Biarkan halaman ini terbuka.

### Langkah B — Pasang DNS di panel registrar
Ada dua cara. Pilih **salah satu**.

**Cara 1: tambah record DNS (disarankan, email domain tetap bisa dipakai)**

Buka panel registrar → menu **DNS Management / Kelola DNS / Zona DNS**, lalu:

| Type | Name / Host | Value / Target |
|---|---|---|
| `A` | `@` (kosong / `kopipia.id`) | IP yang ditampilkan Vercel (umumnya `76.76.21.21`) |
| `CNAME` | `www` | target yang ditampilkan Vercel (umumnya `cname.vercel-dns.com`) |

- **Selalu pakai nilai yang tertulis di dashboard Vercel**, karena bisa berbeda per project.
- **Hapus** record `A`, `AAAA`, atau `CNAME` lama untuk `@` dan `www` yang mengarah ke "parking page" atau hosting registrar.
- TTL biarkan default (atau 3600).

**Cara 2: ganti nameserver ke Vercel**

Di panel registrar, menu **Nameserver**, ganti menjadi:
```
ns1.vercel-dns.com
ns2.vercel-dns.com
```
Setelah itu, semua DNS diatur di Vercel. Kalau nanti memakai email domain, record MX juga harus ditambahkan di Vercel.

### Langkah C — Tunggu aktif
- Biasanya aktif dalam **5–60 menit**, tapi paling lama bisa **24–48 jam**.
- Di Vercel → Domains, status berubah menjadi **Valid Configuration** ✅.
- **SSL/HTTPS dipasang otomatis dan gratis** oleh Vercel. Gembok 🔒 muncul tanpa perlu beli sertifikat.
- Cek dari HP dengan data seluler (bukan WiFi) supaya tidak terkena cache DNS.

---

## 6. Setelah domain aktif (checklist)

- [x] Ganti alamat di **`robots.txt`** dan **`sitemap.xml`** menjadi `https://www.kopipia.my.id`.
- [ ] Jadikan domain baru sebagai **alamat utama** di Vercel → Domains, dan atur `ngopi-dulu-yuk.vercel.app` agar **redirect** ke domain baru.
- [ ] **Supabase** → Authentication → **URL Configuration** → isi **Site URL** dengan `https://kopipia.id`
      (agar link dari email Supabase, misalnya reset password admin, mengarah ke domain baru).
- [ ] Daftarkan ke **Google Search Console** (search.google.com/search-console) → pilih **Domain** → verifikasi lewat record **TXT** di DNS → kirim `sitemap.xml`.
- [ ] Ganti link web di **Instagram, TikTok, WhatsApp Business, Saluran WA, dan Google Business Profile**.
- [ ] Buat **QR code** ke domain baru untuk stiker, struk, dan bag.
- [ ] Coba order dari awal sampai selesai di domain baru, lalu buka Admin Panel di `kopipia.id/admin`.

### (Opsional) Email dengan domain sendiri
Supaya terlihat profesional (misalnya `halo@kopipia.id`):
- **Gratis, hanya meneruskan email** ke Gmail: ImprovMX atau Cloudflare Email Routing (Cloudflare butuh nameserver Cloudflare).
- **Kotak masuk sendiri:** Zoho Mail (ada paket gratis terbatas) atau Google Workspace (berbayar).

Layanan email akan memberi record **MX** dan **TXT** untuk dipasang di DNS. Record ini tidak bentrok dengan record web di atas.

---

## 6b. Daftarkan ke Google Search Console
1. Buka **search.google.com/search-console** → login Google → **Tambahkan properti**.
2. Pilih jenis **Domain** (kiri), isi `kopipia.my.id` → **Lanjutkan**.
3. Google menampilkan record **TXT** (`google-site-verification=...`). Salin.
4. Rumahweb → Domain → `kopipia.my.id` → **Manajemen DNS** → **Tambah Record Baru**:
   Domain **kosong**, TTL `3600`, Tipe **TXT**, isi = teks dari Google → **Tambah Record**.
   Jangan hapus record A dan CNAME yang sudah ada.
5. Kembali ke Search Console → **Verifikasi**. Jika belum berhasil, tunggu 15–60 menit lalu coba lagi.
6. Menu **Peta Situs** → isi `https://www.kopipia.my.id/sitemap.xml` → **Kirim**.
7. Menu **Pemeriksaan URL** → isi `https://www.kopipia.my.id/` → **Minta Pengindeksan**.

Web baru biasanya mulai muncul di Google dalam beberapa hari sampai 2 minggu. Alamat `ngopi-dulu-yuk.vercel.app`
diberi header `noindex` agar Google tidak menganggapnya duplikat.

## 7. Mengatasi masalah

| Masalah | Penyebab & solusi |
|---|---|
| Vercel menulis **Invalid Configuration** | Record DNS belum benar atau belum menyebar. Cocokkan lagi dengan nilai di Vercel, hapus record lama, lalu tunggu |
| Domain masih menampilkan **halaman parkir registrar** | Masih ada record `A` lama. Hapus, sisakan hanya yang dari Vercel |
| **"Not secure"** / sertifikat error | SSL sedang dibuat Vercel setelah DNS valid. Tunggu hingga 1 jam |
| `www` bisa dibuka, tapi tanpa `www` tidak (atau sebaliknya) | Salah satu record (`A` untuk `@` atau `CNAME` untuk `www`) belum dipasang |
| Tampilan web masih versi lama | Tekan **Ctrl+Shift+R** atau buka di tab Incognito |
| Font, gambar, atau script luar tidak muncul | Diblokir CSP. Tambahkan domainnya di `Content-Security-Policy` di `vercel.json` |
| Domain `.id` ditangguhkan | Verifikasi KTP atau email di registrar belum selesai |
| Deploy gagal di Vercel | Buka Vercel → **Deployments** → klik deploy yang merah → baca log. Biasanya karena `vercel.json` tidak valid |

---

## 8. Kalau ingin pindah hosting (cadangan)

Web ini adalah **situs statis** (HTML + CSS + JS), jadi bisa dipindah ke hosting statis mana pun tanpa build:
- **Netlify / Cloudflare Pages:** sambungkan repo GitHub, kosongkan *build command*, *publish directory* = `/`.
  Aturan di `vercel.json` (header dan redirect) perlu ditulis ulang dalam format masing-masing.
- **cPanel / hosting biasa:** upload semua file (kecuali yang ada di `.vercelignore`) ke folder `public_html`.

Database tetap di Supabase, jadi tidak ada data yang perlu dipindah.
