// =====================================================================
//  KATALOG MENU — 10 brand, sama seperti struktur refood.store
//  Format baris menu:  [kategori, nama, hargaPromo, hargaNormal, emoji, flag, deskripsi]
//    flag: 'best' = Best Seller, 'habis' = stok habis, 'best habis' = keduanya, '' = biasa
//  Harga di sini CONTOH — sesuaikan dengan harga promo kamu.
//  Opsi (ukuran/es/gula) otomatis dari `opt` di tiap section.
//
//  ⚠️ Jika Supabase aktif (config.js), menu diambil dari tabel `products` di Supabase
//  dan file ini hanya dipakai sebagai cadangan (offline / brand yang belum ada di database).
//  `db` = nama brand di kolom products.brand / outlets.brand.
//  `id0` = awal nomor id produk brand ini di supabase/toko-v2.sql.
// =====================================================================

const OPTION_SETS = {
  drink: [
    { id: 'size', label: 'Ukuran', choices: [['Regular', 0], ['Large', 5000]] },
    { id: 'ice', label: 'Es', choices: [['Normal ice', 0], ['Less ice', 0], ['Hot', 0]] },
    { id: 'sugar', label: 'Gula', choices: [['Normal sugar', 0], ['Less sugar', 0], ['No sugar', 0]] }
  ],
  tea: [
    { id: 'size', label: 'Ukuran', choices: [['Regular', 0], ['Large', 6000]] },
    { id: 'ice', label: 'Es', choices: [['Normal ice', 0], ['Less ice', 0]] },
    { id: 'sugar', label: 'Gula', choices: [['100%', 0], ['70%', 0], ['50%', 0], ['30%', 0], ['0%', 0]] }
  ],
  liter: [
    { id: 'sugar', label: 'Gula', choices: [['Normal sugar', 0], ['Less sugar', 0]] }
  ],
  food: [],
  none: []
};

// Helper: ubah baris ringkas jadi objek item
function rows(opt, list) {
  return list.map(([cat, name, price, normal, emoji, flag = '', desc = '']) => ({
    cat, name, price, normal: normal || 0, emoji, desc, opt,
    best: flag.includes('best'), soldout: flag.includes('habis')
  }));
}

const BRANDS = {
  // -------------------------------------------------------------- KOPI KENANGAN
  kopken: {
    name: 'Kopi Kenangan', db: 'Kopi Kenangan', id0: 1000, short: 'KK', color: '#C8102E', soft: '#FFE3E7', emoji: '☕',
    wifi: ['NgopiSantuy#01', 'KenanganManis', 'MantanTerindah'],
    modes: {
      menu: [
        ...rows('drink', [
          ['Kopi Susu', 'Kopi Kenangan Mantan', 15000, 22000, '☕', 'best', 'Kopi susu gula aren legendaris.'],
          ['Kopi Susu', 'Kopi Kenangan Hanif', 17000, 24000, '☕', '', 'Kopi susu creamy, lebih bold.'],
          ['Kopi Susu', 'Butterscotch Aren Latte', 18000, 28000, '🧈', 'best'],
          ['Kopi Susu', 'Creamy Aren Latte', 18000, 27000, '🥛'],
          ['Kopi Susu', 'Pistachio Aren Latte', 20000, 30000, '💚'],
          ['Kopi Susu', 'Cafe Malt Latte', 18000, 27000, '🍫'],
          ['Kopi Susu', 'Black Aren', 16000, 23000, '🖤', 'habis'],
          ['Kopi Hitam', 'Americano', 12000, 19000, '⚫'],
          ['Kopi Hitam', 'Lemon Americano', 15000, 23000, '🍋'],
          ['Kopi Hitam', 'Espresso Tonic', 17000, 25000, '🫧']
        ]),
        ...rows('tea', [
          ['Non Kopi', 'OG Thai Tea', 14000, 21000, '🧡', 'best'],
          ['Non Kopi', 'Dua Shot Chocolate', 18000, 26000, '🍫'],
          ['Non Kopi', 'Matcha Latte', 19000, 28000, '🍵'],
          ['Non Kopi', 'Raspberry Hibiscus', 15000, 22000, '🌺'],
          ['Non Kopi', 'Strawberry Milk', 17000, 25000, '🍓']
        ]),
        ...rows('food', [
          ['Roti & Snack', 'Roti Susu Manis', 8000, 12000, '🍞', 'best'],
          ['Roti & Snack', 'Chocolate Choux Puff', 10000, 15000, '🥐'],
          ['Roti & Snack', 'Salt Bread Choco Butter', 14000, 20000, '🥖'],
          ['Roti & Snack', 'Cheese Croissant', 15000, 22000, '🥐'],
          ['Makanan Berat', 'Nasi Ayam Sambal Matah', 25000, 35000, '🍛'],
          ['Makanan Berat', 'Spaghetti Bolognese', 24000, 33000, '🍝'],
          ['Makanan Berat', 'Ayam Goreng Crispy', 20000, 28000, '🍗'],
          ['Makanan Berat', 'Tteokbokki Cheese', 22000, 30000, '🌶️']
        ])
      ],
      seliter: rows('liter', [
        ['Seliter', 'Kopi Kenangan Mantan 1L', 75000, 99000, '🫙', 'best', 'Pas buat 5–6 gelas.'],
        ['Seliter', 'Butterscotch Aren Latte 1L', 85000, 115000, '🫙'],
        ['Seliter', 'OG Thai Tea 1L', 65000, 89000, '🫙'],
        ['Seliter', 'Black Aren 1L', 70000, 95000, '🫙']
      ]),
      bundling: [
        { name: 'Couple Hemat', price: 29000, normal: 44000, emoji: '💑', pick: 2, from: ['Kopi Susu'], desc: 'Pilih 2 kopi susu ukuran Regular.', best: true },
        { name: 'Ngopi + Roti', price: 21000, normal: 34000, emoji: '🥐', pick: 2, from: ['Kopi Susu', 'Roti & Snack'], desc: 'Pilih 1 kopi susu + 1 roti.', slots: [['Kopi Susu'], ['Roti & Snack']] },
        { name: 'Bertiga Lebih Seru', price: 45000, normal: 66000, emoji: '👯', pick: 3, from: ['Kopi Susu', 'Kopi Hitam', 'Non Kopi'], desc: 'Pilih 3 minuman bebas.' },
        { name: 'Paket Kantor (5 cup)', price: 72000, normal: 110000, emoji: '💼', pick: 5, from: ['Kopi Susu', 'Kopi Hitam', 'Non Kopi'], desc: 'Pilih 5 minuman untuk satu tim.' }
      ]
    }
  },

  // -------------------------------------------------------------- FORE
  fore: {
    name: 'Fore', db: 'Fore Coffee', id0: 2000, short: 'FC', color: '#0E7A4F', soft: '#DDF5EA', emoji: '🌿',
    wifi: ['Foreveryone', 'ForeTheWin'],
    modes: {
      menu: [
        ...rows('drink', [
          ['Signature', 'Butterscotch Sea Salt Latte', 26000, 36000, '🧈', 'best'],
          ['Signature', 'Aren Latte', 23000, 32000, '🍯', 'best'],
          ['Signature', 'Pandan Latte', 24000, 33000, '🌿'],
          ['Signature', 'Hazelnut Latte', 25000, 34000, '🌰'],
          ['Americano Series', 'Americano', 17000, 25000, '⚫'],
          ['Americano Series', 'Lemon Americano', 20000, 29000, '🍋'],
          ['Americano Series', 'Orange Americano', 21000, 30000, '🍊'],
          ['Coffee', 'Caffe Latte', 22000, 31000, '☕'],
          ['Coffee', 'Cappuccino', 22000, 31000, '☕'],
          ['Coffee', 'Spanish Latte', 25000, 34000, '🇪🇸'],
          ['Ice Blended', 'Mocha Blended', 28000, 38000, '🧊'],
          ['Ice Blended', 'Caramel Blended', 28000, 38000, '🧊', 'habis']
        ]),
        ...rows('tea', [
          ['Non Coffee', 'Chocolate', 22000, 31000, '🍫'],
          ['Non Coffee', 'Matcha Latte', 25000, 34000, '🍵'],
          ['Tea & Refresher', 'Lychee Tea', 19000, 27000, '🍈'],
          ['Tea & Refresher', 'Strawberry Refresher', 22000, 30000, '🍓'],
          ['Fore Junior', 'Junior Chocolate', 16000, 22000, '🧒']
        ]),
        ...rows('food', [
          ['Fore Deli', 'Croissant Butter', 18000, 25000, '🥐'],
          ['Fore Deli', 'Chicken Sandwich', 28000, 38000, '🥪'],
          ['Fore Deli', 'Banana Bread', 20000, 27000, '🍌'],
          ['Fore Deli', 'Choco Cookie', 14000, 19000, '🍪']
        ])
      ],
      seliter: rows('liter', [
        ['Foreveryone 1L', 'Aren Latte 1 Liter', 82000, 110000, '🫙', 'best'],
        ['Foreveryone 1L', 'Butterscotch 1 Liter', 88000, 118000, '🫙'],
        ['Foreveryone 1L', 'Pandan Latte 1 Liter', 85000, 112000, '🫙']
      ]),
      bundling: [
        { name: 'Fore Berdua', price: 42000, normal: 64000, emoji: '💚', pick: 2, from: ['Signature', 'Coffee'], desc: 'Pilih 2 kopi Signature/Coffee.', best: true },
        { name: 'Morning Set', price: 36000, normal: 54000, emoji: '🌅', pick: 2, from: ['Signature', 'Coffee', 'Fore Deli'], slots: [['Signature', 'Coffee'], ['Fore Deli']], desc: '1 kopi + 1 Fore Deli.' },
        { name: 'Squad Fore (4 cup)', price: 79000, normal: 124000, emoji: '👥', pick: 4, from: ['Signature', 'Americano Series', 'Coffee', 'Non Coffee'], desc: 'Pilih 4 minuman.' }
      ]
    }
  },

  // -------------------------------------------------------------- TOMORO
  tomoro: {
    name: 'Tomoro', db: 'Tomoro Coffee', id0: 3000, short: 'TC', color: '#EF6C00', soft: '#FFEBD6', emoji: '🧡',
    wifi: ['TerimaKasih', 'TomoroLovers'],
    modes: {
      menu: [
        ...rows('drink', [
          ['Signature', 'Tomoro Signature Latte', 17000, 25000, '✨', 'best'],
          ['Signature', 'Aren Latte', 16000, 23000, '🍯'],
          ['Signature', 'Pandan Latte', 18000, 26000, '🌿'],
          ['Cloud Series', 'Cloud Caramel Latte', 20000, 29000, '☁️', 'best'],
          ['Cloud Series', 'Cloud Vanilla Latte', 20000, 29000, '☁️'],
          ['Classic Coffee', 'Americano', 11000, 18000, '⚫'],
          ['Classic Coffee', 'Cafe Latte', 15000, 22000, '☕'],
          ['Classic Coffee', 'Cappuccino', 15000, 22000, '☕'],
          ['Fruity Series', 'Orange Americano', 17000, 25000, '🍊'],
          ['Fruity Series', 'Lychee Coffee', 18000, 26000, '🍈']
        ]),
        ...rows('tea', [
          ['Non Coffee', 'Chocolate', 16000, 23000, '🍫'],
          ['Non Coffee', 'Red Velvet', 17000, 24000, '❤️'],
          ['Matcha Series', 'Matcha Latte', 19000, 27000, '🍵'],
          ['Matcha Series', 'Cloud Matcha', 21000, 30000, '🍵', 'habis']
        ]),
        ...rows('food', [
          ['Snack', 'Croffle Original', 14000, 20000, '🧇'],
          ['Snack', 'Cinnamon Roll', 16000, 22000, '🌀']
        ])
      ],
      seliter: rows('liter', [
        ['Seliter', 'Signature Latte 1L', 72000, 98000, '🫙', 'best'],
        ['Seliter', 'Aren Latte 1L', 68000, 92000, '🫙']
      ]),
      bundling: [
        { name: 'Tomoro Couple', price: 30000, normal: 46000, emoji: '🧡', pick: 2, from: ['Signature', 'Cloud Series', 'Classic Coffee'], desc: 'Pilih 2 kopi.', best: true },
        { name: 'Coffee & Croffle', price: 28000, normal: 42000, emoji: '🧇', pick: 2, from: ['Signature', 'Classic Coffee', 'Snack'], slots: [['Signature', 'Classic Coffee'], ['Snack']], desc: '1 kopi + 1 snack.' }
      ]
    }
  },

  // -------------------------------------------------------------- JANJI JIWA
  jiwa: {
    name: 'Janji Jiwa', db: 'Janji Jiwa', id0: 4000, short: 'JJ', color: '#9C2A2A', soft: '#F8E1DF', emoji: '🤎',
    wifi: [],
    modes: {
      menu: [
        ...rows('drink', [
          ['Kopi', 'Kopi Susu Jiwa', 15000, 22000, '☕', 'best'],
          ['Kopi', 'Es Kopi Susu Gula Aren', 17000, 24000, '🍯'],
          ['Kopi', 'Avocado Coffee', 22000, 30000, '🥑'],
          ['Kopi', 'Coffee Butterscotch', 19000, 27000, '🧈'],
          ['Kopi', 'Americano', 12000, 18000, '⚫']
        ]),
        ...rows('tea', [
          ['Non Kopi', 'Choco Hazelnut', 18000, 25000, '🍫'],
          ['Non Kopi', 'Matcha Latte', 19000, 27000, '🍵'],
          ['Jiwa Toast', 'Toast Cokelat Keju', 18000, 25000, '🍞']
        ])
      ],
      seliter: rows('liter', [
        ['Seliter', 'Kopi Susu Jiwa 1L', 70000, 95000, '🫙', 'best']
      ]),
      bundling: [
        { name: 'Jiwa Berdua', price: 28000, normal: 44000, emoji: '🤎', pick: 2, from: ['Kopi'], desc: 'Pilih 2 kopi.', best: true }
      ]
    }
  },

  // -------------------------------------------------------------- CHAGEE
  chagee: {
    name: 'CHAGEE', db: 'CHAGEE', id0: 5000, short: 'CG', color: '#A0702A', soft: '#F6ECDC', emoji: '🍵',
    wifi: [],
    modes: {
      menu: rows('tea', [
        ['Milk Tea', 'Bo Ya Jue Xian', 27000, 36000, '🍵', 'best', 'Signature jasmine milk tea.'],
        ['Milk Tea', 'Xue Rong Bo Ya', 30000, 39000, '🍵'],
        ['Milk Tea', 'Fu Yun Qing Ming', 28000, 37000, '🍵'],
        ['Milk Tea', 'Gu Xiang Gui Wu', 29000, 38000, '🍵'],
        ['Fresh Tea', 'Jasmine Green Tea', 20000, 27000, '🌼'],
        ['Fresh Tea', 'Oolong Tea', 21000, 28000, '🍂']
      ]),
      bundling: [
        { name: 'CHAGEE Berdua', price: 50000, normal: 72000, emoji: '🍵', pick: 2, from: ['Milk Tea'], desc: 'Pilih 2 milk tea.', best: true }
      ]
    }
  },

  // -------------------------------------------------------------- CHATIME
  chatime: {
    name: 'Chatime', db: 'Chatime', id0: 6000, short: 'CT', color: '#6A2C91', soft: '#EFE2F7', emoji: '🧋',
    wifi: [],
    modes: {
      menu: rows('tea', [
        ['Milk Tea', 'Pearl Milk Tea', 22000, 30000, '🧋', 'best'],
        ['Milk Tea', 'Chatime Milk Tea', 20000, 27000, '🧋'],
        ['Milk Tea', 'Brown Sugar Pearl Milk Tea', 26000, 34000, '🟤', 'best'],
        ['Fruit Tea', 'Mango Green Tea', 21000, 29000, '🥭'],
        ['Fruit Tea', 'Passion Fruit Green Tea', 21000, 29000, '💛'],
        ['Smoothie', 'Taro Smoothie', 25000, 33000, '💜'],
        ['Smoothie', 'Mango Smoothie', 25000, 33000, '🥭', 'habis']
      ]),
      bundling: [
        { name: 'Boba Date', price: 38000, normal: 56000, emoji: '💜', pick: 2, from: ['Milk Tea', 'Fruit Tea'], desc: 'Pilih 2 minuman.', best: true }
      ]
    }
  },

  // -------------------------------------------------------------- STARBUCKS
  starbucks: {
    name: 'Starbucks', db: 'Starbucks', id0: 7000, short: 'SB', color: '#00704A', soft: '#D9F1E6', emoji: '⭐',
    wifi: [],
    modes: {
      menu: [
        ...rows('drink', [
          ['Espresso', 'Caffe Latte', 38000, 49000, '☕'],
          ['Espresso', 'Caramel Macchiato', 42000, 55000, '🍮', 'best'],
          ['Espresso', 'Americano', 33000, 42000, '⚫'],
          ['Espresso', 'Aren Latte', 40000, 52000, '🍯', 'best'],
          ['Frappuccino', 'Java Chip Frappuccino', 45000, 59000, '🧊'],
          ['Frappuccino', 'Caramel Frappuccino', 44000, 57000, '🧊']
        ]),
        ...rows('tea', [
          ['Non Kopi', 'Green Tea Latte', 41000, 53000, '🍵'],
          ['Non Kopi', 'Signature Chocolate', 40000, 51000, '🍫']
        ]),
        ...rows('food', [
          ['Bakery', 'Butter Croissant', 26000, 33000, '🥐'],
          ['Bakery', 'Chocolate Muffin', 28000, 35000, '🧁']
        ])
      ],
      bundling: [
        { name: 'Starbucks Duo', price: 72000, normal: 98000, emoji: '⭐', pick: 2, from: ['Espresso', 'Frappuccino'], desc: 'Pilih 2 minuman.', best: true }
      ]
    }
  },

  // -------------------------------------------------------------- CGV
  cgv: {
    name: 'CGV Cinemas', db: 'CGV Cinemas', id0: 8000, short: 'CGV', color: '#E1261C', soft: '#FDE2E0', emoji: '🎬', cinema: true,
    wifi: [],
    modes: {
      tiket: rows('none', [
        ['Tiket Film', 'Tiket 2D Regular (Weekday)', 35000, 45000, '🎟️', 'best', 'Pilih kursi setelah tambah.'],
        ['Tiket Film', 'Tiket 2D Regular (Weekend)', 45000, 55000, '🎟️'],
        ['Tiket Film', 'Tiket Gold Class', 110000, 150000, '🥇'],
        ['Tiket Film', 'Tiket 4DX', 75000, 95000, '💥']
      ]).map(i => ({ ...i, seat: true })),
      menu: rows('food', [
        ['Snack', 'Popcorn Salt (L)', 40000, 52000, '🍿', 'best'],
        ['Snack', 'Popcorn Caramel (L)', 45000, 58000, '🍿'],
        ['Snack', 'Hotdog', 35000, 45000, '🌭'],
        ['Minuman', 'Coca-Cola (L)', 22000, 30000, '🥤']
      ]),
      bundling: [
        { name: 'Combo Nonton Berdua', price: 70000, normal: 96000, emoji: '🍿', pick: 2, from: ['Snack', 'Minuman'], slots: [['Snack'], ['Minuman']], desc: '1 snack + 1 minuman.', best: true }
      ]
    }
  },

  // -------------------------------------------------------------- CINEPOLIS
  cinepolis: {
    name: 'Cinépolis', db: 'Cinepolis', id0: 9000, short: 'CP', color: '#1A3D8F', soft: '#E0E8F8', emoji: '🎥', cinema: true,
    wifi: [],
    modes: {
      tiket: rows('none', [
        ['Tiket Film', 'Tiket Regular (Weekday)', 30000, 40000, '🎟️', 'best'],
        ['Tiket Film', 'Tiket Regular (Weekend)', 40000, 50000, '🎟️'],
        ['Tiket Film', 'Tiket VIP', 95000, 125000, '👑']
      ]).map(i => ({ ...i, seat: true })),
      menu: rows('food', [
        ['Snack', 'Popcorn Sweet (L)', 42000, 55000, '🍿'],
        ['Snack', 'Nachos', 38000, 48000, '🧀'],
        ['Minuman', 'Mineral Water', 12000, 16000, '💧']
      ])
    }
  },

  // -------------------------------------------------------------- XXI
  xxi: {
    name: 'Cinema XXI', db: 'Cinema XXI', id0: 10000, short: 'XXI', color: '#B08A2E', soft: '#F7EFD9', emoji: '🎞️', cinema: true,
    wifi: [],
    modes: {
      tiket: rows('none', [
        ['Tiket Film', 'Tiket Regular (Weekday)', 35000, 45000, '🎟️', 'best'],
        ['Tiket Film', 'Tiket Regular (Weekend)', 45000, 55000, '🎟️'],
        ['Tiket Film', 'Tiket The Premiere', 120000, 160000, '🛋️'],
        ['Tiket Film', 'Tiket IMAX', 70000, 90000, '🔭']
      ]).map(i => ({ ...i, seat: true })),
      menu: rows('food', [
        ['Snack', 'Popcorn Butter (L)', 45000, 58000, '🍿', 'best'],
        ['Snack', 'French Fries', 35000, 45000, '🍟'],
        ['Minuman', 'Lemon Tea', 22000, 29000, '🍋']
      ]),
      bundling: [
        { name: 'Combo XXI', price: 62000, normal: 87000, emoji: '🎞️', pick: 2, from: ['Snack', 'Minuman'], slots: [['Snack'], ['Minuman']], desc: '1 snack + 1 minuman.' }
      ]
    }
  }
};

const MODE_LABELS = {
  menu: { label: 'Menu', icon: '🥤', note: '' },
  seliter: { label: 'Seliter', icon: '🫙', note: 'Pesanan Seliter diantar ke alamatmu. Ongkir flat ditambahkan di keranjang.' },
  bundling: { label: 'Bundling', icon: '🎁', note: 'Pilih isi paket sesuai selera, harga paket lebih hemat.' },
  tiket: { label: 'Tiket', icon: '🎟️', note: 'Pilih tiket lalu tentukan kursimu. Jadwal film dikonfirmasi admin via WhatsApp.' }
};

// Beri id & key unik tiap item (id sama dengan id produk di supabase/toko-v2.sql)
Object.values(BRANDS).forEach(b => {
  let n = 0;
  ['menu', 'seliter', 'bundling', 'tiket'].forEach(mode => {
    (b.modes[mode] || []).forEach(it => {
      it.id = b.id0 + (++n);
      it.key = 'p' + it.id;
      it.mode = mode;
      if (mode === 'tiket') it.seat = true;
      if (mode === 'bundling') { it.cat = 'Bundling'; it.bundle = true; it.opt = 'none'; }
    });
  });
});
