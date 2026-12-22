// =====================================================================
//  KOPI PIA — KONFIGURASI & DATA
//  Ubah semua isi file ini sesuai usahamu (nomor WA, menu, outlet, dll)
// =====================================================================

const CONFIG = {
    // ===== SUPABASE =====
    // Isi dari Supabase Dashboard → Project Settings → API (atau tombol "Connect").
    // Pakai Project URL + publishable/anon key (JANGAN service_role / secret key!).
    // Jika dikosongkan, website berjalan dalam mode lokal (data di browser saja).
    supabaseUrl: 'https://fefyubkxylvqpfoxfyfg.supabase.co',
    supabaseKey: 'sb_publishable_5qB89lzREyNXmH3FOhA78A_oxzLoNzU',

    brandName: 'Kopi Pia',
    tagline: 'Beli kopi murah disini aja',
    // Nomor WhatsApp admin (format internasional tanpa +). GANTI dengan nomormu!
    waAdmin: '6285117787848',
    waAdmin2: '',              // nomor admin kedua (opsional, kosongkan jika tidak ada)
    waAdminDisplay: '+62 851-1778-7848',
    waAdmin2Display: '',
    waChannel: 'https://whatsapp.com/channel/0029Vb9ruocLo4hb9n6dhH2u',
    // Data QRIS (gambar qris.jpg)
    qrisImage: 'qris.jpg',
    qrisMerchant: 'JASDOR PIA',
    qrisNmid: 'NMID: ID1026660209408',
    // Password admin panel untuk MODE LOKAL saja (ganti!).
    // Dengan Supabase, admin login memakai email + password akun Supabase Auth.
    adminPassword: 'ngopidulu123',
    // Biaya — jika memakai Supabase, samakan juga dengan KONFIGURASI BIAYA di supabase/schema.sql (fungsi place_order)
    feeJasdorItem: 500,
    feeJasdorPaket: 750,
    feeDeliveryOjol: 17000,
    feeDeliveryTim: 8000,
    premiumOutletSurcharge: 2000,
    sizeLargeUpcharge: 7000,
    sharePromoDiscount: 2000,
    // Poin
    checkinPoints: 15,
    streakBonusPoints: 50,
    pointExpiryMonths: 2,
    // Info operasional (popup pengumuman)
    announcement: {
        status: 'BUKA',
        title: 'Halo Sobat Pia! ☕',
        message: 'Toko buka seperti biasa hari ini. Yuk pesan kopi favoritmu lebih hemat, tanpa antri!',
        schedule: 'Senin - Minggu, 08:00 - 21:00',
        estimation: 'Jika stok ready!'
    }
};

// Password WiFi harian per brand (diputar berdasarkan tanggal)
const BRAND_WIFI = {
    'Kopi Kenangan': ['NgopiSantuy#01', 'KenanganManis', 'MantanTerindah'],
    'Tomoro Coffee': ['TerimaKasih', 'TomoroLovers'],
    'Fore Coffee': ['Foreveryone', 'ForeTheWin']
};

const BRANDS = [
    { name: 'Kopi Kenangan', short: 'KK', color: '#C0392B', emoji: '☕' },
    { name: 'Tomoro Coffee', short: 'TC', color: '#E67E22', emoji: '🧋' },
    { name: 'Fore Coffee', short: 'FC', color: '#2E7D5B', emoji: '🌿' }
];

const BRAND_CATEGORIES = {
    'Kopi Kenangan': ['Semua', 'Paket Hemat', 'Kopi', 'Non-Kopi', 'Frappe', 'Toast', 'Makanan', 'Manual Brew', 'Snack', 'Korean Food', 'Nasi', 'Pasta', 'Ayam Goreng'],
    'Fore Coffee': ['Semua', 'Favorite Choice', 'Fore Signature', 'Coffee', 'Americano Series', 'Coffee of The Day', 'Non Coffee', 'Tea', 'Refresher', 'Ice Blended', 'Fore Junior', 'Fore Deli', 'Foreveryone 1L'],
    'Tomoro Coffee': ['Semua', 'Tomoro Signature', 'Classic Coffee', 'Fruity Series', 'Cloud Series', 'Non Coffee', 'Matcha Series']
};

// image: isi URL gambar produk jika ada. Jika kosong, tampil ikon emoji.
// available: false => menu tampil "HABIS"
// bestSeller: true => muncul di modal Best Seller
let PRODUCTS = [
    // ---------- KOPI KENANGAN ----------
    { id: 101, brand: 'Kopi Kenangan', category: 'Paket Hemat', name: 'Couple Regular A', price: 30000, desc: '2x Kopi Kenangan Mantan (R)', bundle: [{ name: 'Kopi Kenangan Mantan', size: 'Regular' }, { name: 'Kopi Kenangan Mantan', size: 'Regular' }], bestSeller: true },
    { id: 102, brand: 'Kopi Kenangan', category: 'Paket Hemat', name: 'Couple Regular B', price: 34000, desc: '2x Butterscotch Aren Latte (R)', bundle: [{ name: 'Butterscotch Aren Latte', size: 'Regular' }, { name: 'Butterscotch Aren Latte', size: 'Regular' }] },
    { id: 103, brand: 'Kopi Kenangan', category: 'Paket Hemat', name: 'Satnight Berdua', price: 42000, desc: 'Butterscotch Aren Latte (L) | Creamy Aren Latte (L)', bundle: [{ name: 'Butterscotch Aren Latte', size: 'Large' }, { name: 'Creamy Aren Latte', size: 'Large' }] },
    { id: 104, brand: 'Kopi Kenangan', category: 'Paket Hemat', name: 'Bundling Drink & Food 1', price: 38000, desc: '2x Kopi Kenangan Mantan (R) | 2x Roti Susu Manis', bundle: [{ name: 'Kopi Kenangan Mantan', size: 'Regular' }, { name: 'Kopi Kenangan Mantan', size: 'Regular' }, { name: 'Roti Susu Manis' }, { name: 'Roti Susu Manis' }], shareable: true },
    { id: 105, brand: 'Kopi Kenangan', category: 'Paket Hemat', name: 'Bundling Drink & Food 2', price: 40000, desc: '2x OG Thai Tea (R) | 2x Chocolate Choux Puff', bundle: [{ name: 'OG Thai Tea', size: 'Regular' }, { name: 'OG Thai Tea', size: 'Regular' }, { name: 'Chocolate Choux Puff' }, { name: 'Chocolate Choux Puff' }], shareable: true },
    { id: 111, brand: 'Kopi Kenangan', category: 'Kopi', name: 'Kopi Kenangan Mantan', price: 15000, bestSeller: true },
    { id: 112, brand: 'Kopi Kenangan', category: 'Kopi', name: 'Butterscotch Aren Latte', price: 18000, bestSeller: true },
    { id: 113, brand: 'Kopi Kenangan', category: 'Kopi', name: 'Creamy Aren Latte', price: 18000 },
    { id: 114, brand: 'Kopi Kenangan', category: 'Kopi', name: 'Pistachio Aren Latte', price: 20000 },
    { id: 115, brand: 'Kopi Kenangan', category: 'Kopi', name: 'Americano', price: 12000 },
    { id: 116, brand: 'Kopi Kenangan', category: 'Kopi', name: 'Cafe Malt Latte', price: 18000 },
    { id: 117, brand: 'Kopi Kenangan', category: 'Kopi', name: 'Kopi Kenangan Hanif', price: 17000, available: false },
    { id: 121, brand: 'Kopi Kenangan', category: 'Non-Kopi', name: 'OG Thai Tea', price: 14000 },
    { id: 122, brand: 'Kopi Kenangan', category: 'Non-Kopi', name: 'Raspberry Hibiscus', price: 15000 },
    { id: 123, brand: 'Kopi Kenangan', category: 'Non-Kopi', name: 'Dua Shot Chocolate', price: 18000 },
    { id: 124, brand: 'Kopi Kenangan', category: 'Non-Kopi', name: 'Matcha Latte', price: 19000 },
    { id: 131, brand: 'Kopi Kenangan', category: 'Snack', name: 'Roti Susu Manis', price: 8000 },
    { id: 132, brand: 'Kopi Kenangan', category: 'Snack', name: 'Chocolate Choux Puff', price: 10000 },
    { id: 133, brand: 'Kopi Kenangan', category: 'Snack', name: 'Salt Bread Choco Butter', price: 14000 },
    { id: 141, brand: 'Kopi Kenangan', category: 'Korean Food', name: 'Tteokbokki Cheese', price: 22000 },
    { id: 151, brand: 'Kopi Kenangan', category: 'Nasi', name: 'Nasi Ayam Sambal Matah', price: 25000 },
    { id: 161, brand: 'Kopi Kenangan', category: 'Pasta', name: 'Spaghetti Bolognese', price: 24000 },
    { id: 171, brand: 'Kopi Kenangan', category: 'Ayam Goreng', name: 'Ayam Goreng Crispy', price: 20000 },

    // ---------- TOMORO COFFEE ----------
    { id: 201, brand: 'Tomoro Coffee', category: 'Tomoro Signature', name: 'Tomoro Signature Latte', price: 18000, bestSeller: true },
    { id: 202, brand: 'Tomoro Coffee', category: 'Tomoro Signature', name: 'Aren Latte', price: 17000 },
    { id: 203, brand: 'Tomoro Coffee', category: 'Tomoro Signature', name: 'Pandan Latte', price: 19000 },
    { id: 211, brand: 'Tomoro Coffee', category: 'Classic Coffee', name: 'Americano', price: 12000 },
    { id: 212, brand: 'Tomoro Coffee', category: 'Classic Coffee', name: 'Cafe Latte', price: 16000 },
    { id: 213, brand: 'Tomoro Coffee', category: 'Classic Coffee', name: 'Cappuccino', price: 16000 },
    { id: 221, brand: 'Tomoro Coffee', category: 'Fruity Series', name: 'Orange Americano', price: 18000 },
    { id: 222, brand: 'Tomoro Coffee', category: 'Fruity Series', name: 'Lychee Coffee', price: 19000 },
    { id: 231, brand: 'Tomoro Coffee', category: 'Cloud Series', name: 'Cloud Caramel Latte', price: 21000, bestSeller: true },
    { id: 232, brand: 'Tomoro Coffee', category: 'Cloud Series', name: 'Cloud Vanilla Latte', price: 21000 },
    { id: 241, brand: 'Tomoro Coffee', category: 'Non Coffee', name: 'Chocolate', price: 17000 },
    { id: 242, brand: 'Tomoro Coffee', category: 'Non Coffee', name: 'Red Velvet', price: 18000 },
    { id: 251, brand: 'Tomoro Coffee', category: 'Matcha Series', name: 'Matcha Latte', price: 20000 },
    { id: 252, brand: 'Tomoro Coffee', category: 'Matcha Series', name: 'Cloud Matcha', price: 22000, available: false },

    // ---------- FORE COFFEE ----------
    { id: 301, brand: 'Fore Coffee', category: 'Americano Series', name: 'Americano', price: 18000 },
    { id: 302, brand: 'Fore Coffee', category: 'Americano Series', name: 'Lemon Americano', price: 22000 },
    { id: 311, brand: 'Fore Coffee', category: 'Coffee', name: 'Caffe Latte', price: 24000 },
    { id: 312, brand: 'Fore Coffee', category: 'Coffee', name: 'Cappuccino', price: 24000 },
    { id: 321, brand: 'Fore Coffee', category: 'Non Coffee', name: 'Chocolate', price: 24000 },
    { id: 331, brand: 'Fore Coffee', category: 'Fore Signature', name: 'Butterscotch Sea Salt Latte', price: 28000, bestSeller: true },
    { id: 332, brand: 'Fore Coffee', category: 'Fore Signature', name: 'Aren Latte', price: 25000 },
    { id: 341, brand: 'Fore Coffee', category: 'Fore Deli', name: 'Croissant Butter', price: 20000 },
    { id: 342, brand: 'Fore Coffee', category: 'Fore Deli', name: 'Chicken Sandwich', price: 30000 },
    { id: 351, brand: 'Fore Coffee', category: 'Fore Junior', name: 'Junior Chocolate', price: 18000 },
    { id: 361, brand: 'Fore Coffee', category: 'Ice Blended', name: 'Mocha Blended', price: 30000 },
    { id: 371, brand: 'Fore Coffee', category: 'Refresher', name: 'Strawberry Refresher', price: 24000 },
    { id: 381, brand: 'Fore Coffee', category: 'Tea', name: 'Lychee Tea', price: 22000 },
    { id: 391, brand: 'Fore Coffee', category: 'Foreveryone 1L', name: 'Aren Latte 1 Liter', price: 85000 }
];

// Outlet contoh (mode lokal tanpa Supabase). Di mode Supabase, daftar outlet diambil dari tabel `outlets`.
// city = nama kota yang muncul di pilihan "Pilih Kota".
const OUTLETS = {
    'Kopi Kenangan': [
        { id: 1, city: 'Jakarta Selatan', name: 'Kopi Kenangan Kemang Raya', address: 'Jl. Kemang Raya No. 12, Jakarta Selatan', hours: '07:00 - 22:00' },
        { id: 2, city: 'Jakarta Pusat', name: 'Kopi Kenangan Stasiun Sudirman', address: 'Stasiun Sudirman, Jakarta Pusat', hours: '06:00 - 21:00', premium: true },
        { id: 3, city: 'Depok', name: 'Kopi Kenangan Margonda', address: 'Jl. Margonda Raya No. 88, Depok', hours: '07:00 - 22:00' },
        { id: 4, city: 'Bandung', name: 'Kopi Kenangan Dago', address: 'Jl. Ir. H. Juanda No. 40, Bandung', hours: '07:00 - 22:00' },
        { id: 5, city: 'Surabaya', name: 'Kopi Kenangan Tunjungan Plaza', address: 'Tunjungan Plaza, Surabaya', hours: '10:00 - 22:00', premium: true },
        { id: 6, city: 'Yogyakarta', name: 'Kopi Kenangan Malioboro', address: 'Jl. Malioboro No. 5, Yogyakarta', hours: '07:00 - 22:00' },
        { id: 7, city: 'Tangerang Selatan', name: 'Kopi Kenangan BSD', address: 'Jl. Pahlawan Seribu, Tangerang Selatan', hours: '07:00 - 22:00' },
        { id: 8, city: 'Denpasar', name: 'Kopi Kenangan Sunset Road', address: 'Jl. Sunset Road, Kuta, Bali', hours: '08:00 - 22:00', premium: true }
    ],
    'Tomoro Coffee': [
        { id: 11, city: 'Jakarta Selatan', name: 'Tomoro Coffee Tebet', address: 'Jl. Tebet Raya No. 20, Jakarta Selatan', hours: '07:00 - 22:00' },
        { id: 12, city: 'Bekasi', name: 'Tomoro Coffee Bekasi Barat', address: 'Jl. KH Noer Ali, Bekasi', hours: '07:00 - 22:00' },
        { id: 13, city: 'Bandung', name: 'Tomoro Coffee Buah Batu', address: 'Jl. Buah Batu No. 101, Bandung', hours: '07:00 - 22:00' },
        { id: 14, city: 'Surabaya', name: 'Tomoro Coffee Darmo', address: 'Jl. Raya Darmo, Surabaya', hours: '07:00 - 22:00' },
        { id: 15, city: 'Makassar', name: 'Tomoro Coffee Panakkukang', address: 'Jl. Boulevard, Makassar', hours: '08:00 - 22:00', premium: true }
    ],
    'Fore Coffee': [
        { id: 21, city: 'Jakarta Selatan', name: 'Fore Coffee Senopati', address: 'Jl. Senopati No. 50, Jakarta Selatan', hours: '07:00 - 22:00' },
        { id: 22, city: 'Jakarta Pusat', name: 'Fore Coffee Grand Indonesia', address: 'Grand Indonesia Mall, Jakarta Pusat', hours: '10:00 - 22:00', premium: true },
        { id: 23, city: 'Bandung', name: 'Fore Coffee Riau Bandung', address: 'Jl. RE Martadinata, Bandung', hours: '07:00 - 22:00' },
        { id: 24, city: 'Surabaya', name: 'Fore Coffee Galaxy', address: 'Jl. Raya Galaxy, Surabaya', hours: '07:00 - 22:00' },
        { id: 25, city: 'Medan', name: 'Fore Coffee Medan Merdeka', address: 'Jl. Merdeka, Medan', hours: '08:00 - 22:00', premium: true }
    ]
};

// Level akun berdasarkan total belanja (spend) — dipakai untuk cashback poin
const SPEND_LEVELS = [
    { icon: '🌱', name: 'Anak Baru Ngopi', min: 0, max: 149999, cashback: 0 },
    { icon: '🐣', name: 'Ngopers Amatir', min: 150000, max: 299999, cashback: 0.01 },
    { icon: '🔥', name: 'Ngopers Addict', min: 300000, max: 499999, cashback: 0.03 },
    { icon: '👑', name: 'Ngopers Holic', min: 500000, max: Infinity, cashback: 0.05 }
];

// Loyalty card berdasarkan jumlah order — diskon per transaksi
const LOYALTY_LEVELS = [
    { icon: '🌱', level: 'Anak Baru Ngopi', minOrders: 0, discount: 0 },
    { icon: '🐣', level: 'Ngopers Amatir', minOrders: 15, discount: 200 },
    { icon: '🔥', level: 'Ngopers Addict', minOrders: 30, discount: 400 },
    { icon: '👑', level: 'Ngopers Holic', minOrders: 50, discount: 600 }
];
