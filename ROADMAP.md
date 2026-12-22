# Kopi Pia — Roadmap Bisnis Jasa Order Kopi
**Slogan:** *Beli kopi murah disini aja*

Dokumen ini adalah rencana kerja dari nol sampai 12 bulan untuk menjalankan Kopi Pia,
layanan jasa order (jasdor) kopi dari brand populer (Kopi Kenangan, Tomoro, Fore, dll)
dengan harga lebih hemat, pesan lewat website, bayar QRIS, ambil sendiri atau diantar.

---

## 1. Model Bisnis Singkat

| Komponen | Penjelasan |
|---|---|
| **Masalah pelanggan** | Harga kopi brand di aplikasi resmi terasa mahal, promo ribet, antri lama. |
| **Solusi Kopi Pia** | Pelanggan pilih outlet + menu di web, admin memesan memakai promo / voucher / paket hemat, pelanggan bayar lebih murah dari harga normal. |
| **Sumber pendapatan** | 1) Fee jasdor per item (Rp500–750) · 2) Selisih harga promo vs harga jual · 3) Ongkir Tim Kopi Pia · 4) Surcharge outlet premium · 5) (nanti) membership / langganan. |
| **Biaya utama** | Modal talangan pesanan, pulsa/kuota & langganan app, gaji admin & kurir, hosting/domain, iklan, biaya QRIS (MDR ±0,3%). |
| **Keunggulan** | Harga lebih murah, proses cepat via WhatsApp, poin & cashback, check-in harian, program share. |

> ⚠️ **Risiko terbesar:** model ini bergantung pada promo brand. Promo bisa berubah atau dihentikan,
> dan syarat & ketentuan aplikasi brand bisa melarang pembelian untuk dijual kembali.
> Selalu baca S&K, jangan pakai akun palsu atau bug promo, dan tampilkan disclaimer
> *"Kopi Pia adalah jasa order independen, tidak berafiliasi dengan brand yang tercantum"* (sudah ada di footer web).
> Siapkan rencana B: kemitraan resmi B2B atau brand kopi sendiri (lihat Fase 4).

---

## 2. Timeline Besar

| Fase | Waktu | Fokus | Target |
|---|---|---|---|
| 0. Persiapan | Minggu 1–2 | Legal, brand, akun, modal | Semua siap jualan |
| 1. Soft Launch | Minggu 3–6 | Jualan ke lingkar terdekat, uji alur | 10–30 order/hari |
| 2. Growth | Bulan 2–4 | Marketing, loyalty, delivery | 50–100 order/hari |
| 3. Scale | Bulan 5–8 | Tim, kota baru, otomasi | 150–300 order/hari |
| 4. Diversifikasi | Bulan 9–12 | Membership, B2B kantor, produk sendiri | Pendapatan tidak 100% bergantung promo |

---

## 3. Langkah Detail per Fase

### FASE 0 — Persiapan (Minggu 1–2)

**Legal & Administrasi**
- [ ] Buat **NIB** di oss.go.id (gratis). KBLI usulan: *47919 – Perdagangan eceran melalui media lain* dan/atau *56303 – Rumah minum/kafe* (pilih yang paling sesuai, konsultasikan di OSS).
- [ ] Buat NPWP pribadi/usaha; pelajari **PPh Final UMKM 0,5%** (PP 55/2022). Omzet sampai Rp500 juta/tahun untuk orang pribadi tidak kena pajak.
- [ ] Cek & daftarkan merek **"Kopi Pia"** di DJKI (pdki-indonesia.dgip.go.id), kelas 43 (jasa penyediaan makanan & minuman) dan/atau 35 (jasa perdagangan).
- [ ] Buka **rekening bisnis terpisah** dan QRIS atas nama usaha (sudah ada: JASDOR PIA).
- [ ] Siapkan Syarat & Ketentuan, Kebijakan Refund, dan Kebijakan Privasi (data nomor HP & alamat pelanggan sesuai UU PDP No. 27/2022).

**Brand & Aset Digital**
- [x] Nama, logo, warna (Noir · Champagne · Ivory), slogan — **sudah di website ini**.
- [ ] Beli domain (mis. `kopipia.id` / `kopipia.com`), sambungkan ke hosting (Netlify/Vercel gratis).
- [ ] WhatsApp Business + katalog, Saluran WA, Instagram, TikTok, Google Business Profile.
- [ ] Template konten: menu harian, testimoni, promo, "WiFi hari ini".

**Teknis (website ini)**
- [ ] Ikuti `README.md` bagian A: hubungkan Supabase, buat akun admin, matikan pendaftaran publik Supabase Auth.
- [ ] Ganti `adminPassword` di `data.js`, isi nomor WA admin, upload QRIS asli.
- [ ] Import outlet asli (CSV di `data-outlet/`), cek harga menu & biaya di `data.js` **dan** `supabase/schema.sql`.
- [ ] Uji coba 10 order palsu dari awal sampai status *Selesai* (cek poin & cashback masuk).

**Modal awal (estimasi minimum)**

| Pos | Estimasi |
|---|---|
| Modal talangan pesanan (perputaran 1–2 hari) | Rp2–5 juta |
| Domain + hosting | Rp150–300 rb/tahun (hosting statis bisa gratis) |
| Supabase | Gratis (paket Free) → $25/bln saat ramai |
| Iklan awal (IG/TikTok Ads) | Rp500 rb – 1 juta |
| Kuota, HP admin, ATK | Rp300–500 rb |
| **Total** | **± Rp3–7 juta** |

### FASE 1 — Soft Launch (Minggu 3–6)
- [ ] Jual ke teman, kampus, kantor, grup WA perumahan sekitar outlet.
- [ ] Promo pembuka: *gratis fee jasdor* 7 hari pertama + bonus 50 poin pendaftaran.
- [ ] Tetapkan SOP admin: jam buka, respon WA maks 5 menit, konfirmasi bayar → order → update status di Admin Panel.
- [ ] Catat setiap order di spreadsheet / ekspor JSON dari Admin Panel: modal, harga jual, margin, waktu proses.
- [ ] Kumpulkan 30+ testimoni (screenshot chat & foto kopi) untuk konten.

**KPI:** waktu proses < 15 menit, komplain < 3%, repeat order ≥ 30%.

### FASE 2 — Growth (Bulan 2–4)
**Marketing**
- [ ] Konten harian TikTok/Reels: "Harga di app vs harga Kopi Pia", unboxing pesanan, menu baru.
- [ ] Program **share link** (sudah ada di web): diskon Rp2.000 untuk yang share.
- [ ] **Referral**: ajak teman → poin untuk keduanya.
- [ ] Kolaborasi micro-influencer kampus/kantor (barter kopi).
- [ ] Broadcast WA Channel: password WiFi outlet harian + menu promo (bikin orang balik tiap hari).

**Loyalty (sudah ada di web)**
- [ ] Pia Loyalty Card: level cashback, check-in harian, bonus streak 7 hari.
- [ ] Tinjau aturan poin tiap bulan agar margin tetap aman (poin = biaya marketing).

**Operasional**
- [ ] Rekrut 1 admin paruh waktu (shift pagi/sore) + 1–2 kurir "Tim Kopi Pia".
- [ ] SOP delivery: radius, ongkir, foto bukti antar.

**KPI:** 50–100 order/hari, CAC < Rp5.000/pelanggan baru, margin bersih ≥ 10–15%.

### FASE 3 — Scale (Bulan 5–8)
- [ ] Buka area/kota baru (cukup tambah outlet di tabel `outlets` + admin lokal).
- [ ] Otomasi: notifikasi WA otomatis (WhatsApp Business API), dashboard omzet harian, laporan mingguan.
- [ ] Tambah metode bayar (e-wallet, transfer VA) bila volume tinggi.
- [ ] Buat SOP tertulis & checklist pelatihan admin baru.
- [ ] Mulai pembukuan rapi (aplikasi akuntansi UMKM) & lapor pajak.

**KPI:** 150–300 order/hari, NPS ≥ 50, rasio admin : order = 1 : 80/hari.

### FASE 4 — Diversifikasi (Bulan 9–12)
- [ ] **Membership bulanan** (mis. Rp29rb/bln: gratis fee jasdor + diskon ongkir).
- [ ] **B2B kantor/event**: paket kopi rapat, coffee break, langganan mingguan.
- [ ] Ajukan **kemitraan resmi** dengan brand/outlet (corporate order) supaya tidak bergantung promo konsumen.
- [ ] Uji **produk sendiri**: "Kopi Pia Signature" (kopi literan/botolan) dengan izin PIRT/BPOM & sertifikasi halal.
- [ ] Evaluasi: jadikan Kopi Pia aplikasi PWA/Android.

---

## 4. Struktur Tim

| Tahap | Tim |
|---|---|
| Awal | Owner (marketing + keuangan) + 1 admin |
| Growth | + 1 admin shift, 1–2 kurir, 1 content creator freelance |
| Scale | + Koordinator operasional, admin per kota, staf keuangan paruh waktu |

## 5. Kontrol Keuangan (wajib sejak hari 1)
- Pisahkan uang pribadi & usaha.
- Hitung **margin per item** = harga jual − (harga beli promo + fee app + biaya QRIS + diskon poin).
- Jangan jual di bawah modal kecuali promo yang direncanakan.
- Sisihkan **dana cadangan** 10% omzet untuk refund / pesanan gagal.
- Rekap harian (omzet, modal, margin), mingguan (CAC, repeat), bulanan (laba bersih, pajak 0,5%).

## 6. Checklist Website Kopi Pia (status)
- [x] Rebranding nama, logo, warna, font, slogan
- [x] Pilih brand → kota → outlet, menu & keranjang
- [x] Order via WhatsApp + QRIS, pickup / delivery ojol / Tim Kopi Pia
- [x] Akun PIN, poin, check-in, loyalty, share promo, lacak pesanan
- [x] Admin Panel (status pesanan, stok menu) + Supabase dengan RLS
- [x] Domain sendiri: kopipia.my.id (panduan: `DEPLOY.md`)
- [ ] Google Analytics/Meta Pixel
- [x] Halaman S&K / Privasi lengkap (`syarat-ketentuan.html`, `kebijakan-privasi.html`)
- [ ] Data pengumuman di Supabase (`settings` → `announcement`) diganti salam "Sobat Pia"

---
*Disclaimer: angka modal, margin & target adalah estimasi awal. Sesuaikan dengan kondisi lapangan.
Ketentuan pajak & perizinan bisa berubah, jadi cek kembali di situs resmi (OSS, DJP, DJKI) sebelum mendaftar.*
