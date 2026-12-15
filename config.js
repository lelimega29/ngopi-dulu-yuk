// =====================================================================
//  NGOPI DULU YUK! — TOKO v2 · KONFIGURASI
//  Ubah file ini untuk nomor WA, jam buka, biaya, voucher, dll.
//
//  SUPABASE AKTIF → menu, stok, outlet, jam buka, biaya, voucher, Wi-Fi & leaderboard
//  diambil dari database, dan pesanan tersimpan di tabel `orders` (lihat Admin Panel).
//  Nilai di file ini (dan catalog.js / outlets.js) hanya CADANGAN jika database tidak bisa dihubungi.
//  Jalankan supabase/toko-v2.sql sekali di Supabase SQL Editor (lihat README).
// =====================================================================

const SITE = {
  // Supabase: Project URL + publishable/anon key (JANGAN service_role / secret key!).
  // Kosongkan keduanya untuk mode lokal tanpa database.
  supabaseUrl: 'https://fefyubkxylvqpfoxfyfg.supabase.co',
  supabaseKey: 'sb_publishable_5qB89lzREyNXmH3FOhA78A_oxzLoNzU',

  name: 'Ngopi Dulu Yuk!',
  tagline: 'Your daily dose of coffee & savings',
  logo: 'logo.svg',

  // WhatsApp admin (format internasional tanpa +)
  admins: [
    { name: 'MinKo', wa: '6285117787848', display: '+62 851-1778-7848' }
    // { name: 'MinJa', wa: '62xxxxxxxxxx', display: '+62 ...' }
  ],
  waChannel: 'https://whatsapp.com/channel/0029Vb9ruocLo4hb9n6dhH2u',

  // Jam operasional (WIB). Di luar jam ini toko tampil "tutup" (menu tetap bisa dilihat).
  // Dengan Supabase: ubah di Table Editor → settings → key 'toko' (open / close / closed).
  openHour: '07:00',
  closeHour: '20:00',
  forceClosed: false,           // true = paksa tutup (mis. libur)
  closedMessage: 'Admin sedang istirahat. Kamu tetap bisa lihat-lihat menu dulu ya!',

  // Pembayaran QRIS
  qris: { image: 'qris.jpg', merchant: 'JASDOR PIA', nmid: 'NMID: ID1026660209408' },

  // Biaya (dengan Supabase: settings → 'toko' → fees)
  fees: {
    servicePerCup: 1000,        // fee jasa per item minuman/makanan
    singleCupFee: 2000,         // tambahan jika pesanan hanya 1 cup
    bag: 2000,                  // kantung belanja (opsional)
    seliterDelivery: 10000      // ongkir pesanan Seliter (wajib alamat)
  },

  // Voucher HANYA untuk mode lokal (tanpa Supabase). Kode di sini terlihat publik.
  // Dengan Supabase, voucher diatur di tabel `vouchers` (rahasia, dicek lewat server).
  vouchers: {},

  // Aturan yang muncul di popup selamat datang
  rules: [
    'Pilih brand & outlet terdekat dulu, harga bisa beda tiap outlet.',
    'Pesanan dikirim ke WhatsApp admin, tunggu konfirmasi stok ya.',
    'Bayar via QRIS setelah admin konfirmasi, kirim bukti bayar di chat.',
    'Pickup sesuai jam yang kamu pilih. Tunjukkan kode pesanan ke barista.',
    'Pesanan Seliter diantar ke alamatmu (ongkir flat).'
  ],

  // Ulasan pembeli (tampil di bawah menu)
  reviews: [
    { name: 'Nadia', stars: 5, text: 'Murah banget, kopi Kenangan cuma segini. Admin fast respon!', brand: 'Kopi Kenangan' },
    { name: 'Raka', stars: 5, text: 'Paket bundling Fore-nya worth it buat ngopi bareng tim.', brand: 'Fore' },
    { name: 'Sinta', stars: 4, text: 'Pickup tinggal ambil, gak perlu antri. Mantap.', brand: 'Tomoro' },
    { name: 'Bima', stars: 5, text: 'Seliter Aren Latte buat arisan, semua suka.', brand: 'Janji Jiwa' },
    { name: 'Laras', stars: 5, text: 'Tiket nonton + popcorn lebih hemat dari beli langsung.', brand: 'CGV' }
  ],

  // Contoh data leaderboard (digabung dengan pesanan dari browser ini)
  leaderboardSeed: [
    { name: 'Nadia', cups: 42 }, { name: 'Raka', cups: 37 }, { name: 'Bima', cups: 30 },
    { name: 'Sinta', cups: 26 }, { name: 'Laras', cups: 21 }, { name: 'Dimas', cups: 18 },
    { name: 'Ayu', cups: 15 }, { name: 'Fajar', cups: 12 }, { name: 'Putri', cups: 9 }, { name: 'Yoga', cups: 7 }
  ]
};
