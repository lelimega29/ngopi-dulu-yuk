# Toko v2 — tampilan baru (gaya katalog multi-brand)

Versi baru website **Ngopi Dulu Yuk!** dengan struktur menu seperti refood.store, tapi desainnya
lebih simpel: satu halaman, ramah HP, warna aksen otomatis ikut brand yang dipilih, plus mode gelap.
Buka `toko/index.html` (atau `https://situsmu/toko/`). Tidak perlu build/instal apa pun.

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

## File yang perlu diubah
| File | Isi |
|---|---|
| `config.js` | Nomor WA admin, jam buka, biaya, voucher, aturan, ulasan, QRIS |
| `catalog.js` | Semua brand, kategori, menu & harga (harga di sini **contoh**, sesuaikan) |
| `outlets.js` | Daftar outlet per brand. Kopi Kenangan = 320 outlet dari `data-outlet/outlets-jakarta.csv` |

Data keranjang, riwayat & leaderboard disimpan di browser pembeli (localStorage).
