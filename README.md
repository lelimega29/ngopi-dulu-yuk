# Ngopi Dulu Yuk! — website toko (katalog multi-brand)

Versi baru website **Ngopi Dulu Yuk!** dengan struktur menu seperti refood.store, tapi desainnya
lebih simpel: satu halaman, ramah HP, warna aksen otomatis ikut brand yang dipilih, plus mode gelap.
Halaman utama = `index.html` di root. Tidak perlu build/instal apa pun, cukup upload ke hosting statis.

Jam buka admin: **07:00–20:00 WIB** (ubah di Supabase → `settings` → `toko`; tanpa Supabase di `config.js`).

> Website versi lama (terhubung Supabase, akun, poin, Admin Panel) dipindah ke folder `lama/`:
> buka `https://situsmu/lama/` dan Admin Panel di `https://situsmu/lama/?admin=1`. Panduan Supabase ada di `lama/README.md`.

## Fitur
- **10 brand**: Kopi Kenangan, Fore, Tomoro, Janji Jiwa, CHAGEE, Chatime, Starbucks, CGV, Cinépolis, Cinema XXI
  (link langsung per brand: `?b=fore`, `?b=tomoro`, `?b=cgv`, …)
- **Mode menu**: Menu satuan · Seliter (diantar) · Bundling (pilih isi paket) · Tiket bioskop (pilih kursi)
- Cari menu, urutkan (populer/termurah/termahal/A–Z/paling hemat), filter kategori & Best Seller, badge diskon, stok habis
- Pilih outlet: cari nama/daerah, dikelompokkan per kota, tombol **Pakai lokasi saya**; outlet premium +Rp2.000/item
- Opsi minuman (ukuran, es, gula), catatan, jumlah
- Keranjang: nama, WA, alamat (Seliter), waktu pickup (WIB/WITA/WIT), kantung belanja, **voucher**, ringkasan biaya
- Checkout → pesan rapi ke **WhatsApp admin** + kode pesanan + **QRIS**
- Password **Wi-Fi** harian, **Leaderboard**, **Riwayat pesanan**, ulasan, popup aturan, status **toko tutup** otomatis

## Hubungkan ke Supabase (sekali saja, ±5 menit)
Website sudah memakai project Supabase yang sama dengan versi lama (`config.js` → `supabaseUrl` / `supabaseKey`).
Agar semua fitur toko baru tersimpan di database:

1. Buka **Supabase Dashboard → SQL Editor → New query**.
2. Tempel **seluruh isi** `supabase/toko-v2.sql` → **Run**. (Aman dijalankan ulang; jika ada error, tidak ada yang berubah.)
   ⚠️ File ini **mengganti menu contoh lama (id 101–999)** dengan menu 10 brand toko baru, dan menambah
   320 outlet Kopi Kenangan Jakarta + outlet contoh brand baru.
3. Selesai. Buka website → menu, stok, outlet, jam buka, voucher & leaderboard sekarang dari database.

Sebelum langkah di atas dijalankan pun website tetap jalan: menu & stok dibaca dari database yang ada,
dan pesanan tetap terkirim ke WhatsApp (hanya belum tersimpan di tabel `orders`).

### Mengelola toko dari Supabase
| Yang ingin diubah | Di mana |
|---|---|
| Stok habis / ready | **Admin Panel** (`/lama/?admin=1` → Stok Menu) atau tabel `products` → `available` |
| Menu, harga, harga coret, foto, Best Seller | Tabel `products` (`price`, `normal_price`, `image_url`, `best_seller`, `emoji`) |
| Jenis menu | `products.mode`: `menu` · `seliter` · `bundling` · `tiket` |
| Opsi minuman | `products.options`: `drink` (ukuran/es/gula) · `tea` (gula %) · `liter` · `food` · `none` |
| Isi paket bundling | `products.pick` (jumlah), `pick_from` (`["Kopi Susu"]`), atau `pick_slots` (`[["Kopi Susu"],["Roti & Snack"]]`) |
| Outlet | Tabel `outlets` (`brand` harus sama dengan `products.brand`, `premium` = +Rp2.000/item) |
| **Jam buka / tutup paksa / biaya** | Tabel `settings` → baris `toko` (`open`, `close`, `closed`, `fees`) |
| Password Wi-Fi | Tabel `settings` → baris `wifi` (`{"Kopi Kenangan": ["pass1", "pass2"]}`) |
| Voucher | Tabel `vouchers` (`code` huruf besar, `cut`, `min_order`, `active`, `expires_at`) — tidak terlihat publik |
| Pesanan masuk & status | **Admin Panel** → Pesanan (atau tabel `orders`) |

Nama brand di database: `Kopi Kenangan`, `Fore Coffee`, `Tomoro Coffee`, `Janji Jiwa`, `CHAGEE`, `Chatime`,
`Starbucks`, `CGV Cinemas`, `Cinepolis`, `Cinema XXI`.
Semua harga dihitung ulang di server (fungsi `place_order_v2`), jadi harga tidak bisa diakali dari browser.

## File yang perlu diubah
| File | Isi |
|---|---|
| `config.js` | Kunci Supabase, nomor WA admin, aturan, ulasan, QRIS (jam buka & biaya di sini hanya cadangan) |
| `catalog.js` | Tampilan brand (warna, emoji) + menu **cadangan** jika database tidak bisa dihubungi |
| `outlets.js` | Outlet **cadangan** jika database tidak bisa dihubungi |

Keranjang & riwayat pesanan pembeli disimpan di browser mereka (localStorage).
