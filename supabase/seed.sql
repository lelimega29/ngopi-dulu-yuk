-- =====================================================================
--  NGOPI DULU YUK! — DATA AWAL (menu, outlet, wifi, pengumuman)
--  Dibuat dari data.js. Jalankan SETELAH schema.sql.
--  Menjalankan ulang akan menimpa data dengan id yang sama.
-- =====================================================================

insert into public.products (id, brand, category, name, price, description, bundle, shareable, best_seller, available, image_url, sort_order) values
(101, 'Kopi Kenangan', 'Paket Hemat', 'Couple Regular A', 30000, '2x Kopi Kenangan Mantan (R)', '[{"name":"Kopi Kenangan Mantan","size":"Regular"},{"name":"Kopi Kenangan Mantan","size":"Regular"}]'::jsonb, false, true, true, null, 1),
(102, 'Kopi Kenangan', 'Paket Hemat', 'Couple Regular B', 34000, '2x Butterscotch Aren Latte (R)', '[{"name":"Butterscotch Aren Latte","size":"Regular"},{"name":"Butterscotch Aren Latte","size":"Regular"}]'::jsonb, false, false, true, null, 2),
(103, 'Kopi Kenangan', 'Paket Hemat', 'Satnight Berdua', 42000, 'Butterscotch Aren Latte (L) | Creamy Aren Latte (L)', '[{"name":"Butterscotch Aren Latte","size":"Large"},{"name":"Creamy Aren Latte","size":"Large"}]'::jsonb, false, false, true, null, 3),
(104, 'Kopi Kenangan', 'Paket Hemat', 'Bundling Drink & Food 1', 38000, '2x Kopi Kenangan Mantan (R) | 2x Roti Susu Manis', '[{"name":"Kopi Kenangan Mantan","size":"Regular"},{"name":"Kopi Kenangan Mantan","size":"Regular"},{"name":"Roti Susu Manis"},{"name":"Roti Susu Manis"}]'::jsonb, true, false, true, null, 4),
(105, 'Kopi Kenangan', 'Paket Hemat', 'Bundling Drink & Food 2', 40000, '2x OG Thai Tea (R) | 2x Chocolate Choux Puff', '[{"name":"OG Thai Tea","size":"Regular"},{"name":"OG Thai Tea","size":"Regular"},{"name":"Chocolate Choux Puff"},{"name":"Chocolate Choux Puff"}]'::jsonb, true, false, true, null, 5),
(111, 'Kopi Kenangan', 'Kopi', 'Kopi Kenangan Mantan', 15000, null, null, false, true, true, null, 6),
(112, 'Kopi Kenangan', 'Kopi', 'Butterscotch Aren Latte', 18000, null, null, false, true, true, null, 7),
(113, 'Kopi Kenangan', 'Kopi', 'Creamy Aren Latte', 18000, null, null, false, false, true, null, 8),
(114, 'Kopi Kenangan', 'Kopi', 'Pistachio Aren Latte', 20000, null, null, false, false, true, null, 9),
(115, 'Kopi Kenangan', 'Kopi', 'Americano', 12000, null, null, false, false, true, null, 10),
(116, 'Kopi Kenangan', 'Kopi', 'Cafe Malt Latte', 18000, null, null, false, false, true, null, 11),
(117, 'Kopi Kenangan', 'Kopi', 'Kopi Kenangan Hanif', 17000, null, null, false, false, false, null, 12),
(121, 'Kopi Kenangan', 'Non-Kopi', 'OG Thai Tea', 14000, null, null, false, false, true, null, 13),
(122, 'Kopi Kenangan', 'Non-Kopi', 'Raspberry Hibiscus', 15000, null, null, false, false, true, null, 14),
(123, 'Kopi Kenangan', 'Non-Kopi', 'Dua Shot Chocolate', 18000, null, null, false, false, true, null, 15),
(124, 'Kopi Kenangan', 'Non-Kopi', 'Matcha Latte', 19000, null, null, false, false, true, null, 16),
(131, 'Kopi Kenangan', 'Snack', 'Roti Susu Manis', 8000, null, null, false, false, true, null, 17),
(132, 'Kopi Kenangan', 'Snack', 'Chocolate Choux Puff', 10000, null, null, false, false, true, null, 18),
(133, 'Kopi Kenangan', 'Snack', 'Salt Bread Choco Butter', 14000, null, null, false, false, true, null, 19),
(141, 'Kopi Kenangan', 'Korean Food', 'Tteokbokki Cheese', 22000, null, null, false, false, true, null, 20),
(151, 'Kopi Kenangan', 'Nasi', 'Nasi Ayam Sambal Matah', 25000, null, null, false, false, true, null, 21),
(161, 'Kopi Kenangan', 'Pasta', 'Spaghetti Bolognese', 24000, null, null, false, false, true, null, 22),
(171, 'Kopi Kenangan', 'Ayam Goreng', 'Ayam Goreng Crispy', 20000, null, null, false, false, true, null, 23),
(201, 'Tomoro Coffee', 'Tomoro Signature', 'Tomoro Signature Latte', 18000, null, null, false, true, true, null, 24),
(202, 'Tomoro Coffee', 'Tomoro Signature', 'Aren Latte', 17000, null, null, false, false, true, null, 25),
(203, 'Tomoro Coffee', 'Tomoro Signature', 'Pandan Latte', 19000, null, null, false, false, true, null, 26),
(211, 'Tomoro Coffee', 'Classic Coffee', 'Americano', 12000, null, null, false, false, true, null, 27),
(212, 'Tomoro Coffee', 'Classic Coffee', 'Cafe Latte', 16000, null, null, false, false, true, null, 28),
(213, 'Tomoro Coffee', 'Classic Coffee', 'Cappuccino', 16000, null, null, false, false, true, null, 29),
(221, 'Tomoro Coffee', 'Fruity Series', 'Orange Americano', 18000, null, null, false, false, true, null, 30),
(222, 'Tomoro Coffee', 'Fruity Series', 'Lychee Coffee', 19000, null, null, false, false, true, null, 31),
(231, 'Tomoro Coffee', 'Cloud Series', 'Cloud Caramel Latte', 21000, null, null, false, true, true, null, 32),
(232, 'Tomoro Coffee', 'Cloud Series', 'Cloud Vanilla Latte', 21000, null, null, false, false, true, null, 33),
(241, 'Tomoro Coffee', 'Non Coffee', 'Chocolate', 17000, null, null, false, false, true, null, 34),
(242, 'Tomoro Coffee', 'Non Coffee', 'Red Velvet', 18000, null, null, false, false, true, null, 35),
(251, 'Tomoro Coffee', 'Matcha Series', 'Matcha Latte', 20000, null, null, false, false, true, null, 36),
(252, 'Tomoro Coffee', 'Matcha Series', 'Cloud Matcha', 22000, null, null, false, false, false, null, 37),
(301, 'Fore Coffee', 'Americano Series', 'Americano', 18000, null, null, false, false, true, null, 38),
(302, 'Fore Coffee', 'Americano Series', 'Lemon Americano', 22000, null, null, false, false, true, null, 39),
(311, 'Fore Coffee', 'Coffee', 'Caffe Latte', 24000, null, null, false, false, true, null, 40),
(312, 'Fore Coffee', 'Coffee', 'Cappuccino', 24000, null, null, false, false, true, null, 41),
(321, 'Fore Coffee', 'Non Coffee', 'Chocolate', 24000, null, null, false, false, true, null, 42),
(331, 'Fore Coffee', 'Fore Signature', 'Butterscotch Sea Salt Latte', 28000, null, null, false, true, true, null, 43),
(332, 'Fore Coffee', 'Fore Signature', 'Aren Latte', 25000, null, null, false, false, true, null, 44),
(341, 'Fore Coffee', 'Fore Deli', 'Croissant Butter', 20000, null, null, false, false, true, null, 45),
(342, 'Fore Coffee', 'Fore Deli', 'Chicken Sandwich', 30000, null, null, false, false, true, null, 46),
(351, 'Fore Coffee', 'Fore Junior', 'Junior Chocolate', 18000, null, null, false, false, true, null, 47),
(361, 'Fore Coffee', 'Ice Blended', 'Mocha Blended', 30000, null, null, false, false, true, null, 48),
(371, 'Fore Coffee', 'Refresher', 'Strawberry Refresher', 24000, null, null, false, false, true, null, 49),
(381, 'Fore Coffee', 'Tea', 'Lychee Tea', 22000, null, null, false, false, true, null, 50),
(391, 'Fore Coffee', 'Foreveryone 1L', 'Aren Latte 1 Liter', 85000, null, null, false, false, true, null, 51)
on conflict (id) do update set brand = excluded.brand, category = excluded.category, name = excluded.name, price = excluded.price,
  description = excluded.description, bundle = excluded.bundle, shareable = excluded.shareable, best_seller = excluded.best_seller,
  available = excluded.available, image_url = excluded.image_url, sort_order = excluded.sort_order;

insert into public.outlets (id, brand, city, name, address, hours, premium) values
(1, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kemang Raya', 'Jl. Kemang Raya No. 12, Jakarta Selatan', '07:00 - 22:00', false),
(2, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Stasiun Sudirman', 'Stasiun Sudirman, Jakarta Pusat', '06:00 - 21:00', true),
(3, 'Kopi Kenangan', 'Depok', 'Kopi Kenangan Margonda', 'Jl. Margonda Raya No. 88, Depok', '07:00 - 22:00', false),
(4, 'Kopi Kenangan', 'Bandung', 'Kopi Kenangan Dago', 'Jl. Ir. H. Juanda No. 40, Bandung', '07:00 - 22:00', false),
(5, 'Kopi Kenangan', 'Surabaya', 'Kopi Kenangan Tunjungan Plaza', 'Tunjungan Plaza, Surabaya', '10:00 - 22:00', true),
(6, 'Kopi Kenangan', 'Yogyakarta', 'Kopi Kenangan Malioboro', 'Jl. Malioboro No. 5, Yogyakarta', '07:00 - 22:00', false),
(7, 'Kopi Kenangan', 'Tangerang Selatan', 'Kopi Kenangan BSD', 'Jl. Pahlawan Seribu, Tangerang Selatan', '07:00 - 22:00', false),
(8, 'Kopi Kenangan', 'Denpasar', 'Kopi Kenangan Sunset Road', 'Jl. Sunset Road, Kuta, Bali', '08:00 - 22:00', true),
(11, 'Tomoro Coffee', 'Jakarta Selatan', 'Tomoro Coffee Tebet', 'Jl. Tebet Raya No. 20, Jakarta Selatan', '07:00 - 22:00', false),
(12, 'Tomoro Coffee', 'Bekasi', 'Tomoro Coffee Bekasi Barat', 'Jl. KH Noer Ali, Bekasi', '07:00 - 22:00', false),
(13, 'Tomoro Coffee', 'Bandung', 'Tomoro Coffee Buah Batu', 'Jl. Buah Batu No. 101, Bandung', '07:00 - 22:00', false),
(14, 'Tomoro Coffee', 'Surabaya', 'Tomoro Coffee Darmo', 'Jl. Raya Darmo, Surabaya', '07:00 - 22:00', false),
(15, 'Tomoro Coffee', 'Makassar', 'Tomoro Coffee Panakkukang', 'Jl. Boulevard, Makassar', '08:00 - 22:00', true),
(21, 'Fore Coffee', 'Jakarta Selatan', 'Fore Coffee Senopati', 'Jl. Senopati No. 50, Jakarta Selatan', '07:00 - 22:00', false),
(22, 'Fore Coffee', 'Jakarta Pusat', 'Fore Coffee Grand Indonesia', 'Grand Indonesia Mall, Jakarta Pusat', '10:00 - 22:00', true),
(23, 'Fore Coffee', 'Bandung', 'Fore Coffee Riau Bandung', 'Jl. RE Martadinata, Bandung', '07:00 - 22:00', false),
(24, 'Fore Coffee', 'Surabaya', 'Fore Coffee Galaxy', 'Jl. Raya Galaxy, Surabaya', '07:00 - 22:00', false),
(25, 'Fore Coffee', 'Medan', 'Fore Coffee Medan Merdeka', 'Jl. Merdeka, Medan', '08:00 - 22:00', true)
on conflict (id) do update set brand = excluded.brand, city = excluded.city, name = excluded.name, address = excluded.address, hours = excluded.hours, premium = excluded.premium;

insert into public.settings (key, value) values
('wifi', '{"Kopi Kenangan":["NgopiSantuy#01","KenanganManis","MantanTerindah"],"Tomoro Coffee":["TerimaKasih","TomoroLovers"],"Fore Coffee":["Foreveryone","ForeTheWin"]}'::jsonb),
('announcement', '{"status":"BUKA","title":"Halo Sobat Pia! ☕","message":"Toko buka seperti biasa hari ini. Yuk pesan kopi favoritmu lebih hemat, tanpa antri!","schedule":"Senin - Minggu, 08:00 - 21:00","estimation":"Jika stok ready!"}'::jsonb)
on conflict (key) do update set value = excluded.value;
