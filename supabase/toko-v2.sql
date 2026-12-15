-- =====================================================================
--  UPDATE: TOKO BARU (halaman utama) ⇄ SUPABASE
--  Jalankan SEKALI di Supabase Dashboard → SQL Editor → New query → tempel SELURUH file → Run.
--  Aman dijalankan ulang. Jalankan SETELAH schema.sql.
--
--  Isi file ini:
--   1. Kolom baru di products (mode, harga coret, emoji, opsi, aturan bundling) & orders (voucher, cup, kantung)
--   2. Kolom kota di outlets
--   3. Tabel vouchers (rahasia, hanya admin) + pengaturan toko (jam buka & biaya) di tabel settings
--   4. Fungsi: place_order_v2, check_voucher, leaderboard
--   5. Data awal: menu 10 brand (137 produk) + outlet (320 Kopi Kenangan Jakarta + contoh brand baru)
--
--  ⚠️ Bagian 5 MENGHAPUS menu contoh lama (id 101–999) dan menggantinya dengan menu toko baru.
--     Menu yang sudah ada dengan id sama TIDAK ditimpa (aman untuk perubahan harga/stok kamu).
--  Seluruh file berjalan dalam satu transaksi: jika ada error, tidak ada yang berubah.
-- =====================================================================

begin;

-- ---------------------------------------------------------------------
-- 1) KOLOM BARU
-- ---------------------------------------------------------------------
alter table public.products add column if not exists mode         text;     -- menu | seliter | bundling | tiket
alter table public.products add column if not exists normal_price integer;  -- harga coret (harga normal di outlet)
alter table public.products add column if not exists emoji        text;     -- ikon jika image_url kosong
alter table public.products add column if not exists options      text;     -- drink | tea | liter | food | none
alter table public.products add column if not exists pick         integer;  -- bundling: jumlah item yang dipilih
alter table public.products add column if not exists pick_from    jsonb;    -- bundling: kategori yang boleh dipilih ["Kopi Susu", ...]
alter table public.products add column if not exists pick_slots   jsonb;    -- bundling: kategori per slot [["Kopi Susu"], ["Roti & Snack"]]

alter table public.orders add column if not exists voucher_code text;
alter table public.orders add column if not exists voucher_disc integer not null default 0;
alter table public.orders add column if not exists bag          integer not null default 0;
alter table public.orders add column if not exists cups         integer not null default 0;

-- ---------------------------------------------------------------------
-- 2) KOTA OUTLET
-- ---------------------------------------------------------------------
alter table public.outlets add column if not exists city text;
create index if not exists outlets_brand_city_idx on public.outlets (brand, city);
update public.outlets o set city = v.city from (values
  (1, 'Jakarta Selatan'), (2, 'Jakarta Pusat'), (3, 'Depok'), (4, 'Bandung'), (5, 'Surabaya'),
  (6, 'Yogyakarta'), (7, 'Tangerang Selatan'), (8, 'Denpasar'),
  (11, 'Jakarta Selatan'), (12, 'Bekasi'), (13, 'Bandung'), (14, 'Surabaya'), (15, 'Makassar'),
  (21, 'Jakarta Selatan'), (22, 'Jakarta Pusat'), (23, 'Bandung'), (24, 'Surabaya'), (25, 'Medan')
) as v(id, city) where o.id = v.id and o.city is null;

-- ---------------------------------------------------------------------
-- 3) VOUCHER & PENGATURAN TOKO
-- ---------------------------------------------------------------------
create table if not exists public.vouchers (
    code        text primary key,               -- HURUF BESAR, mis. NGOPIHEMAT
    cut         integer not null check (cut > 0),   -- potongan (Rp)
    min_order   integer not null default 0,     -- minimal subtotal (Rp)
    label       text,
    active      boolean not null default true,
    expires_at  timestamptz
);
alter table public.vouchers enable row level security;
drop policy if exists "admin all" on public.vouchers;
create policy "admin all" on public.vouchers for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.vouchers from anon;
grant select, insert, update, delete on public.vouchers to authenticated;
insert into public.vouchers (code, cut, min_order, label) values
  ('NGOPIHEMAT', 2000, 30000, 'Hemat 2rb'),
  ('TEMANNGOPI', 5000, 75000, 'Hemat 5rb')
on conflict (code) do nothing;

-- Jam buka & biaya toko (dibaca website DAN fungsi pesanan, jadi cukup ubah di sini).
-- Ubah lewat Table Editor → settings → baris key = 'toko'.  "closed": true = paksa tutup.
insert into public.settings (key, value) values ('toko', '{
  "open": "07:00",
  "close": "20:00",
  "closed": false,
  "closed_message": "Admin sedang istirahat. Kamu tetap bisa lihat-lihat menu dulu ya!",
  "fees": { "service_per_cup": 1000, "single_cup": 2000, "bag": 2000, "seliter_delivery": 10000,
            "premium": 2000, "large": { "drink": 5000, "tea": 6000 } }
}'::jsonb) on conflict (key) do nothing;

-- ---------------------------------------------------------------------
-- 4) FUNGSI
-- ---------------------------------------------------------------------
create or replace function public._product_mode(p public.products) returns text
language sql immutable as $$
    select coalesce(p.mode, case when p.bundle is not null then 'bundling'
                                 when p.category ~* '(1l|liter|seliter)' then 'seliter' else 'menu' end);
$$;

create or replace function public._product_options(p public.products) returns text
language sql immutable as $$
    select coalesce(p.options, case
        when public._product_mode(p) in ('bundling', 'tiket') then 'none'
        when public._product_mode(p) = 'seliter' then 'liter'
        when p.category ~* '(snack|roti|food|deli|makan|nasi|pasta|ayam|korean|bakery|toast)' then 'food'
        else 'drink' end);
$$;

-- Cek voucher dari website (tanpa membuka daftar voucher ke publik)
create or replace function public.check_voucher(p_code text, p_subtotal integer)
returns jsonb language plpgsql stable security definer set search_path = public, extensions as $$
declare v record;
begin
    select * into v from public.vouchers
    where code = upper(trim(p_code)) and active and (expires_at is null or expires_at > now());
    if not found then return jsonb_build_object('ok', false, 'message', 'Kode voucher tidak ditemukan.'); end if;
    return jsonb_build_object('ok', coalesce(p_subtotal, 0) >= v.min_order, 'code', v.code, 'cut', v.cut,
        'min', v.min_order, 'label', coalesce(v.label, 'Hemat ' || v.cut));
end $$;

-- Buat pesanan dari toko baru. SEMUA harga & biaya dihitung ulang di server.
-- p_order: { brand, outlet_id, name, phone, address, pickup, bag: bool, voucher, note,
--            items: [{ product_id, qty, size, ice, sugar, note, seats: ["A1"], film, slots: [product_id, ...] }] }
create or replace function public.place_order_v2(p_order jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
    cfg jsonb := coalesce((select value from public.settings where key = 'toko'), '{}'::jsonb);
    f   jsonb := coalesce(cfg->'fees', '{}'::jsonb);
    c_service int := coalesce((f->>'service_per_cup')::int, 1000);
    c_single  int := coalesce((f->>'single_cup')::int, 2000);
    c_bag     int := coalesce((f->>'bag')::int, 2000);
    c_deliv   int := coalesce((f->>'seliter_delivery')::int, 10000);
    c_premium int := coalesce((f->>'premium')::int, 2000);
    now_t time := (now() at time zone 'Asia/Jakarta')::time;
    v_brand text := p_order->>'brand';
    ph text := public._norm_phone(p_order->>'phone');
    o record; p public.products; s public.products; it jsonb;
    v_mode text; v_opt text; qty int; unit int; slot_ids jsonb; allowed jsonb; detail text[]; seat_list jsonb;
    i int; n_slots int;
    items_out jsonb := '[]'::jsonb;
    v_sub int := 0; v_cups int := 0; v_tix int := 0; has_seliter boolean := false;
    v_service int; v_single int; v_bag int; v_deliv int; v_vdisc int := 0; v_vcode text; vc record; v_total int; v_code text;
begin
    if coalesce((cfg->>'closed')::boolean, false)
       or now_t < coalesce((cfg->>'open')::time, '07:00') or now_t >= coalesce((cfg->>'close')::time, '20:00') then
        raise exception 'Toko sedang tutup (buka %–% WIB)', coalesce(cfg->>'open', '07:00'), coalesce(cfg->>'close', '20:00');
    end if;
    if coalesce(trim(p_order->>'name'), '') = '' then raise exception 'Nama wajib diisi'; end if;
    if ph <> '' and ph !~ '^08[0-9]{7,12}$' then raise exception 'Nomor WhatsApp tidak valid'; end if;
    select * into o from public.outlets where id = (p_order->>'outlet_id')::bigint and brand = v_brand;
    if not found then raise exception 'Outlet tidak ditemukan'; end if;
    if jsonb_array_length(coalesce(p_order->'items', '[]'::jsonb)) = 0 then raise exception 'Keranjang kosong'; end if;
    if jsonb_array_length(p_order->'items') > 50 then raise exception 'Terlalu banyak item'; end if;

    for it in select * from jsonb_array_elements(p_order->'items') loop
        select * into p from public.products where id = (it->>'product_id')::bigint and brand = v_brand;
        if not found then raise exception 'Menu tidak ditemukan'; end if;
        if not p.available then raise exception 'Menu "%" sedang habis', p.name; end if;
        v_mode := public._product_mode(p);
        v_opt := public._product_options(p);
        qty := greatest(1, least(20, coalesce((it->>'qty')::int, 1)));
        unit := p.price + case when o.premium and v_mode <> 'tiket' then c_premium else 0 end;
        detail := array[]::text[];
        seat_list := null;

        if v_mode = 'tiket' then
            seat_list := coalesce(it->'seats', '[]'::jsonb);
            qty := jsonb_array_length(seat_list);
            if qty < 1 or qty > 10 then raise exception 'Pilih 1–10 kursi untuk "%"', p.name; end if;
            if exists (select 1 from jsonb_array_elements_text(seat_list) x where x !~ '^[A-Z][0-9]{1,2}$') then
                raise exception 'Nomor kursi tidak valid';
            end if;
            detail := array['Kursi ' || (select string_agg(x, ', ') from jsonb_array_elements_text(seat_list) x)];
            if coalesce(trim(it->>'film'), '') <> '' then detail := detail || left(trim(it->>'film'), 80); end if;
            v_tix := v_tix + qty;
        elsif v_mode = 'bundling' then
            if p.pick is not null then
                slot_ids := coalesce(it->'slots', '[]'::jsonb);
                n_slots := coalesce(jsonb_array_length(p.pick_slots), p.pick);
                if jsonb_array_length(slot_ids) <> n_slots then raise exception 'Isi paket "%" belum lengkap', p.name; end if;
                for i in 0 .. n_slots - 1 loop
                    select * into s from public.products where id = (slot_ids->>i)::bigint and brand = v_brand;
                    if not found or public._product_mode(s) <> 'menu' then raise exception 'Isi paket "%" tidak valid', p.name; end if;
                    if not s.available then raise exception 'Menu "%" sedang habis', s.name; end if;
                    allowed := coalesce(p.pick_slots->i, p.pick_from);
                    if allowed is not null and not (allowed ? s.category) then raise exception 'Isi paket "%" tidak valid', p.name; end if;
                    detail := detail || s.name;
                end loop;
            elsif p.bundle is not null then
                n_slots := jsonb_array_length(p.bundle);
                detail := array(select x->>'name' || coalesce(' (' || (x->>'size') || ')', '') from jsonb_array_elements(p.bundle) x);
            else
                n_slots := 1;
            end if;
            v_cups := v_cups + qty * n_slots;
        else
            if v_opt in ('drink', 'tea') then
                if it->>'size' = 'Large' then unit := unit + coalesce((f->'large'->>v_opt)::int, 0); end if;
                detail := array_remove(array[coalesce(it->>'size', 'Regular'), it->>'ice', it->>'sugar'], null);
            elsif v_opt = 'liter' then
                detail := array_remove(array[it->>'sugar'], null);
            end if;
            if v_mode = 'seliter' then has_seliter := true; end if;
            v_cups := v_cups + qty;
        end if;

        v_sub := v_sub + unit * qty;
        items_out := items_out || jsonb_build_object(
            'product_id', p.id, 'name', p.name, 'category', p.category, 'mode', v_mode, 'price', unit, 'qty', qty,
            'detail', left(array_to_string(detail, ', '), 400), 'note', left(it->>'note', 200), 'seats', seat_list);
    end loop;

    if has_seliter and coalesce(trim(p_order->>'address'), '') = '' then raise exception 'Alamat wajib diisi untuk pesanan Seliter'; end if;

    v_service := (v_cups + v_tix) * c_service;
    v_single  := case when v_cups = 1 and not has_seliter then c_single else 0 end;
    v_bag     := case when coalesce((p_order->>'bag')::boolean, false) and v_cups > 0 then c_bag else 0 end;
    v_deliv   := case when has_seliter then c_deliv else 0 end;
    v_total   := v_sub + v_service + v_single + v_bag + v_deliv;

    if coalesce(trim(p_order->>'voucher'), '') <> '' then
        select * into vc from public.vouchers
        where code = upper(trim(p_order->>'voucher')) and active and (expires_at is null or expires_at > now());
        if found and v_sub >= vc.min_order then
            v_vcode := vc.code; v_vdisc := least(vc.cut, v_total); v_total := v_total - v_vdisc;
        end if;
    end if;

    loop
        v_code := 'NDY-' || upper(substr(md5(random()::text), 1, 5));
        exit when not exists (select 1 from public.orders where code = v_code);
    end loop;

    insert into public.orders (code, customer_name, customer_phone, brand, outlet_id, outlet_name, method, address, pickup,
                               items, subtotal, jasdor, delivery, total, voucher_code, voucher_disc, bag, cups)
    values (v_code, left(trim(p_order->>'name'), 60), ph, v_brand, o.id, o.name,
            case when has_seliter then 'Antar' else 'Pickup' end,
            case when has_seliter then left(trim(p_order->>'address'), 300) end,
            case when has_seliter then null else left(p_order->>'pickup', 30) end,
            items_out || case when coalesce(trim(p_order->>'note'), '') <> ''
                              then jsonb_build_array(jsonb_build_object('name', 'Catatan pesanan', 'note', left(trim(p_order->>'note'), 500), 'price', 0, 'qty', 0))
                              else '[]'::jsonb end,
            v_sub, v_service + v_single, v_deliv, v_total, v_vcode, v_vdisc, v_bag, v_cups + v_tix);

    return jsonb_build_object('code', v_code, 'outlet_name', o.name, 'items', items_out,
        'subtotal', v_sub, 'service', v_service, 'single', v_single, 'bag', v_bag, 'delivery', v_deliv,
        'voucher_code', v_vcode, 'voucher_disc', v_vdisc, 'total', v_total, 'cups', v_cups + v_tix);
end $$;

-- Leaderboard: 10 pelanggan dengan cup terbanyak (hanya nama depan yang ditampilkan)
create or replace function public.leaderboard(p_period text default 'week')
returns table (name text, cups integer) language sql stable security definer set search_path = public, extensions as $$
    select left(split_part(trim(min(o.customer_name)), ' ', 1), 20) as name, sum(o.cups)::int as cups
    from public.orders o
    where o.status <> 'Batal' and o.cups > 0
      and o.created_at >= case p_period
            when 'week'  then date_trunc('week',  now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
            when 'month' then date_trunc('month', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta'
            else '-infinity'::timestamptz end
    group by coalesce(nullif(o.customer_phone, ''), lower(trim(o.customer_name)))
    order by 2 desc, 1
    limit 10;
$$;

revoke all on function public._product_mode(public.products), public._product_options(public.products) from public, anon;
grant execute on function public._product_mode(public.products), public._product_options(public.products) to authenticated;
grant execute on function public.check_voucher(text, integer), public.place_order_v2(jsonb), public.leaderboard(text)
    to anon, authenticated;

-- ---------------------------------------------------------------------
-- 5) DATA AWAL
-- ---------------------------------------------------------------------
-- Hapus menu contoh lama (id 101–999). Menu toko baru memakai id 1001 ke atas.
delete from public.products where id between 101 and 999;

insert into public.products (id, brand, category, name, price, description, best_seller, available, sort_order,
                             mode, normal_price, emoji, options, pick, pick_from, pick_slots) values
(1001, 'Kopi Kenangan', 'Kopi Susu', 'Kopi Kenangan Mantan', 15000, 'Kopi susu gula aren legendaris.', true, true, 1, 'menu', 22000, '☕', 'drink', null, null, null),
(1002, 'Kopi Kenangan', 'Kopi Susu', 'Kopi Kenangan Hanif', 17000, 'Kopi susu creamy, lebih bold.', false, true, 2, 'menu', 24000, '☕', 'drink', null, null, null),
(1003, 'Kopi Kenangan', 'Kopi Susu', 'Butterscotch Aren Latte', 18000, null, true, true, 3, 'menu', 28000, '🧈', 'drink', null, null, null),
(1004, 'Kopi Kenangan', 'Kopi Susu', 'Creamy Aren Latte', 18000, null, false, true, 4, 'menu', 27000, '🥛', 'drink', null, null, null),
(1005, 'Kopi Kenangan', 'Kopi Susu', 'Pistachio Aren Latte', 20000, null, false, true, 5, 'menu', 30000, '💚', 'drink', null, null, null),
(1006, 'Kopi Kenangan', 'Kopi Susu', 'Cafe Malt Latte', 18000, null, false, true, 6, 'menu', 27000, '🍫', 'drink', null, null, null),
(1007, 'Kopi Kenangan', 'Kopi Susu', 'Black Aren', 16000, null, false, false, 7, 'menu', 23000, '🖤', 'drink', null, null, null),
(1008, 'Kopi Kenangan', 'Kopi Hitam', 'Americano', 12000, null, false, true, 8, 'menu', 19000, '⚫', 'drink', null, null, null),
(1009, 'Kopi Kenangan', 'Kopi Hitam', 'Lemon Americano', 15000, null, false, true, 9, 'menu', 23000, '🍋', 'drink', null, null, null),
(1010, 'Kopi Kenangan', 'Kopi Hitam', 'Espresso Tonic', 17000, null, false, true, 10, 'menu', 25000, '🫧', 'drink', null, null, null),
(1011, 'Kopi Kenangan', 'Non Kopi', 'OG Thai Tea', 14000, null, true, true, 11, 'menu', 21000, '🧡', 'tea', null, null, null),
(1012, 'Kopi Kenangan', 'Non Kopi', 'Dua Shot Chocolate', 18000, null, false, true, 12, 'menu', 26000, '🍫', 'tea', null, null, null),
(1013, 'Kopi Kenangan', 'Non Kopi', 'Matcha Latte', 19000, null, false, true, 13, 'menu', 28000, '🍵', 'tea', null, null, null),
(1014, 'Kopi Kenangan', 'Non Kopi', 'Raspberry Hibiscus', 15000, null, false, true, 14, 'menu', 22000, '🌺', 'tea', null, null, null),
(1015, 'Kopi Kenangan', 'Non Kopi', 'Strawberry Milk', 17000, null, false, true, 15, 'menu', 25000, '🍓', 'tea', null, null, null),
(1016, 'Kopi Kenangan', 'Roti & Snack', 'Roti Susu Manis', 8000, null, true, true, 16, 'menu', 12000, '🍞', 'food', null, null, null),
(1017, 'Kopi Kenangan', 'Roti & Snack', 'Chocolate Choux Puff', 10000, null, false, true, 17, 'menu', 15000, '🥐', 'food', null, null, null),
(1018, 'Kopi Kenangan', 'Roti & Snack', 'Salt Bread Choco Butter', 14000, null, false, true, 18, 'menu', 20000, '🥖', 'food', null, null, null),
(1019, 'Kopi Kenangan', 'Roti & Snack', 'Cheese Croissant', 15000, null, false, true, 19, 'menu', 22000, '🥐', 'food', null, null, null),
(1020, 'Kopi Kenangan', 'Makanan Berat', 'Nasi Ayam Sambal Matah', 25000, null, false, true, 20, 'menu', 35000, '🍛', 'food', null, null, null),
(1021, 'Kopi Kenangan', 'Makanan Berat', 'Spaghetti Bolognese', 24000, null, false, true, 21, 'menu', 33000, '🍝', 'food', null, null, null),
(1022, 'Kopi Kenangan', 'Makanan Berat', 'Ayam Goreng Crispy', 20000, null, false, true, 22, 'menu', 28000, '🍗', 'food', null, null, null),
(1023, 'Kopi Kenangan', 'Makanan Berat', 'Tteokbokki Cheese', 22000, null, false, true, 23, 'menu', 30000, '🌶️', 'food', null, null, null),
(1024, 'Kopi Kenangan', 'Seliter', 'Kopi Kenangan Mantan 1L', 75000, 'Pas buat 5–6 gelas.', true, true, 24, 'seliter', 99000, '🫙', 'liter', null, null, null),
(1025, 'Kopi Kenangan', 'Seliter', 'Butterscotch Aren Latte 1L', 85000, null, false, true, 25, 'seliter', 115000, '🫙', 'liter', null, null, null),
(1026, 'Kopi Kenangan', 'Seliter', 'OG Thai Tea 1L', 65000, null, false, true, 26, 'seliter', 89000, '🫙', 'liter', null, null, null),
(1027, 'Kopi Kenangan', 'Seliter', 'Black Aren 1L', 70000, null, false, true, 27, 'seliter', 95000, '🫙', 'liter', null, null, null),
(1028, 'Kopi Kenangan', 'Bundling', 'Couple Hemat', 29000, 'Pilih 2 kopi susu ukuran Regular.', true, true, 28, 'bundling', 44000, '💑', 'none', 2, '["Kopi Susu"]'::jsonb, null),
(1029, 'Kopi Kenangan', 'Bundling', 'Ngopi + Roti', 21000, 'Pilih 1 kopi susu + 1 roti.', false, true, 29, 'bundling', 34000, '🥐', 'none', 2, '["Kopi Susu","Roti & Snack"]'::jsonb, '[["Kopi Susu"],["Roti & Snack"]]'::jsonb),
(1030, 'Kopi Kenangan', 'Bundling', 'Bertiga Lebih Seru', 45000, 'Pilih 3 minuman bebas.', false, true, 30, 'bundling', 66000, '👯', 'none', 3, '["Kopi Susu","Kopi Hitam","Non Kopi"]'::jsonb, null),
(1031, 'Kopi Kenangan', 'Bundling', 'Paket Kantor (5 cup)', 72000, 'Pilih 5 minuman untuk satu tim.', false, true, 31, 'bundling', 110000, '💼', 'none', 5, '["Kopi Susu","Kopi Hitam","Non Kopi"]'::jsonb, null),
(2001, 'Fore Coffee', 'Signature', 'Butterscotch Sea Salt Latte', 26000, null, true, true, 1, 'menu', 36000, '🧈', 'drink', null, null, null),
(2002, 'Fore Coffee', 'Signature', 'Aren Latte', 23000, null, true, true, 2, 'menu', 32000, '🍯', 'drink', null, null, null),
(2003, 'Fore Coffee', 'Signature', 'Pandan Latte', 24000, null, false, true, 3, 'menu', 33000, '🌿', 'drink', null, null, null),
(2004, 'Fore Coffee', 'Signature', 'Hazelnut Latte', 25000, null, false, true, 4, 'menu', 34000, '🌰', 'drink', null, null, null),
(2005, 'Fore Coffee', 'Americano Series', 'Americano', 17000, null, false, true, 5, 'menu', 25000, '⚫', 'drink', null, null, null),
(2006, 'Fore Coffee', 'Americano Series', 'Lemon Americano', 20000, null, false, true, 6, 'menu', 29000, '🍋', 'drink', null, null, null),
(2007, 'Fore Coffee', 'Americano Series', 'Orange Americano', 21000, null, false, true, 7, 'menu', 30000, '🍊', 'drink', null, null, null),
(2008, 'Fore Coffee', 'Coffee', 'Caffe Latte', 22000, null, false, true, 8, 'menu', 31000, '☕', 'drink', null, null, null),
(2009, 'Fore Coffee', 'Coffee', 'Cappuccino', 22000, null, false, true, 9, 'menu', 31000, '☕', 'drink', null, null, null),
(2010, 'Fore Coffee', 'Coffee', 'Spanish Latte', 25000, null, false, true, 10, 'menu', 34000, '🇪🇸', 'drink', null, null, null),
(2011, 'Fore Coffee', 'Ice Blended', 'Mocha Blended', 28000, null, false, true, 11, 'menu', 38000, '🧊', 'drink', null, null, null),
(2012, 'Fore Coffee', 'Ice Blended', 'Caramel Blended', 28000, null, false, false, 12, 'menu', 38000, '🧊', 'drink', null, null, null),
(2013, 'Fore Coffee', 'Non Coffee', 'Chocolate', 22000, null, false, true, 13, 'menu', 31000, '🍫', 'tea', null, null, null),
(2014, 'Fore Coffee', 'Non Coffee', 'Matcha Latte', 25000, null, false, true, 14, 'menu', 34000, '🍵', 'tea', null, null, null),
(2015, 'Fore Coffee', 'Tea & Refresher', 'Lychee Tea', 19000, null, false, true, 15, 'menu', 27000, '🍈', 'tea', null, null, null),
(2016, 'Fore Coffee', 'Tea & Refresher', 'Strawberry Refresher', 22000, null, false, true, 16, 'menu', 30000, '🍓', 'tea', null, null, null),
(2017, 'Fore Coffee', 'Fore Junior', 'Junior Chocolate', 16000, null, false, true, 17, 'menu', 22000, '🧒', 'tea', null, null, null),
(2018, 'Fore Coffee', 'Fore Deli', 'Croissant Butter', 18000, null, false, true, 18, 'menu', 25000, '🥐', 'food', null, null, null),
(2019, 'Fore Coffee', 'Fore Deli', 'Chicken Sandwich', 28000, null, false, true, 19, 'menu', 38000, '🥪', 'food', null, null, null),
(2020, 'Fore Coffee', 'Fore Deli', 'Banana Bread', 20000, null, false, true, 20, 'menu', 27000, '🍌', 'food', null, null, null),
(2021, 'Fore Coffee', 'Fore Deli', 'Choco Cookie', 14000, null, false, true, 21, 'menu', 19000, '🍪', 'food', null, null, null),
(2022, 'Fore Coffee', 'Foreveryone 1L', 'Aren Latte 1 Liter', 82000, null, true, true, 22, 'seliter', 110000, '🫙', 'liter', null, null, null),
(2023, 'Fore Coffee', 'Foreveryone 1L', 'Butterscotch 1 Liter', 88000, null, false, true, 23, 'seliter', 118000, '🫙', 'liter', null, null, null),
(2024, 'Fore Coffee', 'Foreveryone 1L', 'Pandan Latte 1 Liter', 85000, null, false, true, 24, 'seliter', 112000, '🫙', 'liter', null, null, null),
(2025, 'Fore Coffee', 'Bundling', 'Fore Berdua', 42000, 'Pilih 2 kopi Signature/Coffee.', true, true, 25, 'bundling', 64000, '💚', 'none', 2, '["Signature","Coffee"]'::jsonb, null),
(2026, 'Fore Coffee', 'Bundling', 'Morning Set', 36000, '1 kopi + 1 Fore Deli.', false, true, 26, 'bundling', 54000, '🌅', 'none', 2, '["Signature","Coffee","Fore Deli"]'::jsonb, '[["Signature","Coffee"],["Fore Deli"]]'::jsonb),
(2027, 'Fore Coffee', 'Bundling', 'Squad Fore (4 cup)', 79000, 'Pilih 4 minuman.', false, true, 27, 'bundling', 124000, '👥', 'none', 4, '["Signature","Americano Series","Coffee","Non Coffee"]'::jsonb, null),
(3001, 'Tomoro Coffee', 'Signature', 'Tomoro Signature Latte', 17000, null, true, true, 1, 'menu', 25000, '✨', 'drink', null, null, null),
(3002, 'Tomoro Coffee', 'Signature', 'Aren Latte', 16000, null, false, true, 2, 'menu', 23000, '🍯', 'drink', null, null, null),
(3003, 'Tomoro Coffee', 'Signature', 'Pandan Latte', 18000, null, false, true, 3, 'menu', 26000, '🌿', 'drink', null, null, null),
(3004, 'Tomoro Coffee', 'Cloud Series', 'Cloud Caramel Latte', 20000, null, true, true, 4, 'menu', 29000, '☁️', 'drink', null, null, null),
(3005, 'Tomoro Coffee', 'Cloud Series', 'Cloud Vanilla Latte', 20000, null, false, true, 5, 'menu', 29000, '☁️', 'drink', null, null, null),
(3006, 'Tomoro Coffee', 'Classic Coffee', 'Americano', 11000, null, false, true, 6, 'menu', 18000, '⚫', 'drink', null, null, null),
(3007, 'Tomoro Coffee', 'Classic Coffee', 'Cafe Latte', 15000, null, false, true, 7, 'menu', 22000, '☕', 'drink', null, null, null),
(3008, 'Tomoro Coffee', 'Classic Coffee', 'Cappuccino', 15000, null, false, true, 8, 'menu', 22000, '☕', 'drink', null, null, null),
(3009, 'Tomoro Coffee', 'Fruity Series', 'Orange Americano', 17000, null, false, true, 9, 'menu', 25000, '🍊', 'drink', null, null, null),
(3010, 'Tomoro Coffee', 'Fruity Series', 'Lychee Coffee', 18000, null, false, true, 10, 'menu', 26000, '🍈', 'drink', null, null, null),
(3011, 'Tomoro Coffee', 'Non Coffee', 'Chocolate', 16000, null, false, true, 11, 'menu', 23000, '🍫', 'tea', null, null, null),
(3012, 'Tomoro Coffee', 'Non Coffee', 'Red Velvet', 17000, null, false, true, 12, 'menu', 24000, '❤️', 'tea', null, null, null),
(3013, 'Tomoro Coffee', 'Matcha Series', 'Matcha Latte', 19000, null, false, true, 13, 'menu', 27000, '🍵', 'tea', null, null, null),
(3014, 'Tomoro Coffee', 'Matcha Series', 'Cloud Matcha', 21000, null, false, false, 14, 'menu', 30000, '🍵', 'tea', null, null, null),
(3015, 'Tomoro Coffee', 'Snack', 'Croffle Original', 14000, null, false, true, 15, 'menu', 20000, '🧇', 'food', null, null, null),
(3016, 'Tomoro Coffee', 'Snack', 'Cinnamon Roll', 16000, null, false, true, 16, 'menu', 22000, '🌀', 'food', null, null, null),
(3017, 'Tomoro Coffee', 'Seliter', 'Signature Latte 1L', 72000, null, true, true, 17, 'seliter', 98000, '🫙', 'liter', null, null, null),
(3018, 'Tomoro Coffee', 'Seliter', 'Aren Latte 1L', 68000, null, false, true, 18, 'seliter', 92000, '🫙', 'liter', null, null, null),
(3019, 'Tomoro Coffee', 'Bundling', 'Tomoro Couple', 30000, 'Pilih 2 kopi.', true, true, 19, 'bundling', 46000, '🧡', 'none', 2, '["Signature","Cloud Series","Classic Coffee"]'::jsonb, null),
(3020, 'Tomoro Coffee', 'Bundling', 'Coffee & Croffle', 28000, '1 kopi + 1 snack.', false, true, 20, 'bundling', 42000, '🧇', 'none', 2, '["Signature","Classic Coffee","Snack"]'::jsonb, '[["Signature","Classic Coffee"],["Snack"]]'::jsonb),
(4001, 'Janji Jiwa', 'Kopi', 'Kopi Susu Jiwa', 15000, null, true, true, 1, 'menu', 22000, '☕', 'drink', null, null, null),
(4002, 'Janji Jiwa', 'Kopi', 'Es Kopi Susu Gula Aren', 17000, null, false, true, 2, 'menu', 24000, '🍯', 'drink', null, null, null),
(4003, 'Janji Jiwa', 'Kopi', 'Avocado Coffee', 22000, null, false, true, 3, 'menu', 30000, '🥑', 'drink', null, null, null),
(4004, 'Janji Jiwa', 'Kopi', 'Coffee Butterscotch', 19000, null, false, true, 4, 'menu', 27000, '🧈', 'drink', null, null, null),
(4005, 'Janji Jiwa', 'Kopi', 'Americano', 12000, null, false, true, 5, 'menu', 18000, '⚫', 'drink', null, null, null),
(4006, 'Janji Jiwa', 'Non Kopi', 'Choco Hazelnut', 18000, null, false, true, 6, 'menu', 25000, '🍫', 'tea', null, null, null),
(4007, 'Janji Jiwa', 'Non Kopi', 'Matcha Latte', 19000, null, false, true, 7, 'menu', 27000, '🍵', 'tea', null, null, null),
(4008, 'Janji Jiwa', 'Jiwa Toast', 'Toast Cokelat Keju', 18000, null, false, true, 8, 'menu', 25000, '🍞', 'tea', null, null, null),
(4009, 'Janji Jiwa', 'Seliter', 'Kopi Susu Jiwa 1L', 70000, null, true, true, 9, 'seliter', 95000, '🫙', 'liter', null, null, null),
(4010, 'Janji Jiwa', 'Bundling', 'Jiwa Berdua', 28000, 'Pilih 2 kopi.', true, true, 10, 'bundling', 44000, '🤎', 'none', 2, '["Kopi"]'::jsonb, null),
(5001, 'CHAGEE', 'Milk Tea', 'Bo Ya Jue Xian', 27000, 'Signature jasmine milk tea.', true, true, 1, 'menu', 36000, '🍵', 'tea', null, null, null),
(5002, 'CHAGEE', 'Milk Tea', 'Xue Rong Bo Ya', 30000, null, false, true, 2, 'menu', 39000, '🍵', 'tea', null, null, null),
(5003, 'CHAGEE', 'Milk Tea', 'Fu Yun Qing Ming', 28000, null, false, true, 3, 'menu', 37000, '🍵', 'tea', null, null, null),
(5004, 'CHAGEE', 'Milk Tea', 'Gu Xiang Gui Wu', 29000, null, false, true, 4, 'menu', 38000, '🍵', 'tea', null, null, null),
(5005, 'CHAGEE', 'Fresh Tea', 'Jasmine Green Tea', 20000, null, false, true, 5, 'menu', 27000, '🌼', 'tea', null, null, null),
(5006, 'CHAGEE', 'Fresh Tea', 'Oolong Tea', 21000, null, false, true, 6, 'menu', 28000, '🍂', 'tea', null, null, null),
(5007, 'CHAGEE', 'Bundling', 'CHAGEE Berdua', 50000, 'Pilih 2 milk tea.', true, true, 7, 'bundling', 72000, '🍵', 'none', 2, '["Milk Tea"]'::jsonb, null),
(6001, 'Chatime', 'Milk Tea', 'Pearl Milk Tea', 22000, null, true, true, 1, 'menu', 30000, '🧋', 'tea', null, null, null),
(6002, 'Chatime', 'Milk Tea', 'Chatime Milk Tea', 20000, null, false, true, 2, 'menu', 27000, '🧋', 'tea', null, null, null),
(6003, 'Chatime', 'Milk Tea', 'Brown Sugar Pearl Milk Tea', 26000, null, true, true, 3, 'menu', 34000, '🟤', 'tea', null, null, null),
(6004, 'Chatime', 'Fruit Tea', 'Mango Green Tea', 21000, null, false, true, 4, 'menu', 29000, '🥭', 'tea', null, null, null),
(6005, 'Chatime', 'Fruit Tea', 'Passion Fruit Green Tea', 21000, null, false, true, 5, 'menu', 29000, '💛', 'tea', null, null, null),
(6006, 'Chatime', 'Smoothie', 'Taro Smoothie', 25000, null, false, true, 6, 'menu', 33000, '💜', 'tea', null, null, null),
(6007, 'Chatime', 'Smoothie', 'Mango Smoothie', 25000, null, false, false, 7, 'menu', 33000, '🥭', 'tea', null, null, null),
(6008, 'Chatime', 'Bundling', 'Boba Date', 38000, 'Pilih 2 minuman.', true, true, 8, 'bundling', 56000, '💜', 'none', 2, '["Milk Tea","Fruit Tea"]'::jsonb, null),
(7001, 'Starbucks', 'Espresso', 'Caffe Latte', 38000, null, false, true, 1, 'menu', 49000, '☕', 'drink', null, null, null),
(7002, 'Starbucks', 'Espresso', 'Caramel Macchiato', 42000, null, true, true, 2, 'menu', 55000, '🍮', 'drink', null, null, null),
(7003, 'Starbucks', 'Espresso', 'Americano', 33000, null, false, true, 3, 'menu', 42000, '⚫', 'drink', null, null, null),
(7004, 'Starbucks', 'Espresso', 'Aren Latte', 40000, null, true, true, 4, 'menu', 52000, '🍯', 'drink', null, null, null),
(7005, 'Starbucks', 'Frappuccino', 'Java Chip Frappuccino', 45000, null, false, true, 5, 'menu', 59000, '🧊', 'drink', null, null, null),
(7006, 'Starbucks', 'Frappuccino', 'Caramel Frappuccino', 44000, null, false, true, 6, 'menu', 57000, '🧊', 'drink', null, null, null),
(7007, 'Starbucks', 'Non Kopi', 'Green Tea Latte', 41000, null, false, true, 7, 'menu', 53000, '🍵', 'tea', null, null, null),
(7008, 'Starbucks', 'Non Kopi', 'Signature Chocolate', 40000, null, false, true, 8, 'menu', 51000, '🍫', 'tea', null, null, null),
(7009, 'Starbucks', 'Bakery', 'Butter Croissant', 26000, null, false, true, 9, 'menu', 33000, '🥐', 'food', null, null, null),
(7010, 'Starbucks', 'Bakery', 'Chocolate Muffin', 28000, null, false, true, 10, 'menu', 35000, '🧁', 'food', null, null, null),
(7011, 'Starbucks', 'Bundling', 'Starbucks Duo', 72000, 'Pilih 2 minuman.', true, true, 11, 'bundling', 98000, '⭐', 'none', 2, '["Espresso","Frappuccino"]'::jsonb, null),
(8001, 'CGV Cinemas', 'Snack', 'Popcorn Salt (L)', 40000, null, true, true, 1, 'menu', 52000, '🍿', 'food', null, null, null),
(8002, 'CGV Cinemas', 'Snack', 'Popcorn Caramel (L)', 45000, null, false, true, 2, 'menu', 58000, '🍿', 'food', null, null, null),
(8003, 'CGV Cinemas', 'Snack', 'Hotdog', 35000, null, false, true, 3, 'menu', 45000, '🌭', 'food', null, null, null),
(8004, 'CGV Cinemas', 'Minuman', 'Coca-Cola (L)', 22000, null, false, true, 4, 'menu', 30000, '🥤', 'food', null, null, null),
(8005, 'CGV Cinemas', 'Bundling', 'Combo Nonton Berdua', 70000, '1 snack + 1 minuman.', true, true, 5, 'bundling', 96000, '🍿', 'none', 2, '["Snack","Minuman"]'::jsonb, '[["Snack"],["Minuman"]]'::jsonb),
(8006, 'CGV Cinemas', 'Tiket Film', 'Tiket 2D Regular (Weekday)', 35000, 'Pilih kursi setelah tambah.', true, true, 6, 'tiket', 45000, '🎟️', 'none', null, null, null),
(8007, 'CGV Cinemas', 'Tiket Film', 'Tiket 2D Regular (Weekend)', 45000, null, false, true, 7, 'tiket', 55000, '🎟️', 'none', null, null, null),
(8008, 'CGV Cinemas', 'Tiket Film', 'Tiket Gold Class', 110000, null, false, true, 8, 'tiket', 150000, '🥇', 'none', null, null, null),
(8009, 'CGV Cinemas', 'Tiket Film', 'Tiket 4DX', 75000, null, false, true, 9, 'tiket', 95000, '💥', 'none', null, null, null),
(9001, 'Cinepolis', 'Snack', 'Popcorn Sweet (L)', 42000, null, false, true, 1, 'menu', 55000, '🍿', 'food', null, null, null),
(9002, 'Cinepolis', 'Snack', 'Nachos', 38000, null, false, true, 2, 'menu', 48000, '🧀', 'food', null, null, null),
(9003, 'Cinepolis', 'Minuman', 'Mineral Water', 12000, null, false, true, 3, 'menu', 16000, '💧', 'food', null, null, null),
(9004, 'Cinepolis', 'Tiket Film', 'Tiket Regular (Weekday)', 30000, null, true, true, 4, 'tiket', 40000, '🎟️', 'none', null, null, null),
(9005, 'Cinepolis', 'Tiket Film', 'Tiket Regular (Weekend)', 40000, null, false, true, 5, 'tiket', 50000, '🎟️', 'none', null, null, null),
(9006, 'Cinepolis', 'Tiket Film', 'Tiket VIP', 95000, null, false, true, 6, 'tiket', 125000, '👑', 'none', null, null, null),
(10001, 'Cinema XXI', 'Snack', 'Popcorn Butter (L)', 45000, null, true, true, 1, 'menu', 58000, '🍿', 'food', null, null, null),
(10002, 'Cinema XXI', 'Snack', 'French Fries', 35000, null, false, true, 2, 'menu', 45000, '🍟', 'food', null, null, null),
(10003, 'Cinema XXI', 'Minuman', 'Lemon Tea', 22000, null, false, true, 3, 'menu', 29000, '🍋', 'food', null, null, null),
(10004, 'Cinema XXI', 'Bundling', 'Combo XXI', 62000, '1 snack + 1 minuman.', false, true, 4, 'bundling', 87000, '🎞️', 'none', 2, '["Snack","Minuman"]'::jsonb, '[["Snack"],["Minuman"]]'::jsonb),
(10005, 'Cinema XXI', 'Tiket Film', 'Tiket Regular (Weekday)', 35000, null, true, true, 5, 'tiket', 45000, '🎟️', 'none', null, null, null),
(10006, 'Cinema XXI', 'Tiket Film', 'Tiket Regular (Weekend)', 45000, null, false, true, 6, 'tiket', 55000, '🎟️', 'none', null, null, null),
(10007, 'Cinema XXI', 'Tiket Film', 'Tiket The Premiere', 120000, null, false, true, 7, 'tiket', 160000, '🛋️', 'none', null, null, null),
(10008, 'Cinema XXI', 'Tiket Film', 'Tiket IMAX', 70000, null, false, true, 8, 'tiket', 90000, '🔭', 'none', null, null, null)
on conflict (id) do nothing;

-- Password Wi-Fi harian per brand (kunci = nama brand di database)
insert into public.settings (key, value) values ('wifi', '{}'::jsonb) on conflict (key) do nothing;

insert into public.outlets (id, brand, city, name, address, hours, premium) values
(100001, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan BP Meruya', 'BP Meruya (Container), Jl. Meruya no.26 RT 001 Rw 005, Jakarta Barat', '07:00 - 21:00', false),
(100002, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Central Park 1', 'Central Park, Lower Ground Floor, Letjen S. Parman Street No.28, RT.12/RW.6, Tanjung Duren Selatan, Grogol petamburan, Jakarta Barat, 11470', '10:00 - 21:30', false),
(100003, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Central Park 2', 'NEO SOHO, Lt. GF, Letjen S. Parman Street No.Kav. 28, RT.3/RW.5, Grogol petamburan, Jakarta Barat, Jakarta, 11470', '10:00 - 21:30', false),
(100004, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Dapur Kitchen Palmerah', 'Palmerah', '', false),
(100005, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Gajah Mada Mediterania', 'Gajah Mada Mediterania, Jl. Ketentraman No.50B 1, RT.1/RW.5, Keagungan, Kec. Taman Sari, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11130', '00:01 - 23:19', false),
(100006, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Jalan Panjang Kelapa Dua', 'Jalan Panjang Kelapa Dua, 7, Jl. Panjang Arteri Klp. Dua Raya No.24B, RT.7/RW.5, Klp. Dua, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11550', '00:05 - 23:15', false),
(100007, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Lippo Mall Puri', 'Lippo Mall Puri, Lantai Lower Ground Floor, Jl. Puri Indah Boulevard Blok U No. 1, Puri Indah, Jakarta Barat', '10:00 - 21:45', true),
(100008, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Lippo Mall Puri 2', 'Lippo Mall Puri @ The St. Moritz, GF, Jl. Puri Indah Boulevard Blok U No. 1, Kembangan Selatan, Kembangan, Jakarta Barat - 11610', '08:10 - 21:45', true),
(100009, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Lokasari Square', 'Lokasari Square, Ground Floor, Jl. Mangga Besar IX No.81, RT.6/RW.2, Tangki, Taman Sari, Jakarta Barat - 11170', '10:00 - 21:30', true),
(100010, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Mall Ciputra Jakarta', 'Citraland Mall, LG, Jl. S. Parman, Tanjung Duren Utara, Grogol Petamburan, Jakarta Barat - 11470', '10:00 - 21:00', true),
(100011, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Mall Taman Anggrek Jakarta', 'Mall Taman Anggrek, GF Floor, Letjen S. Parman St, RT.12/RW.1, South Tanjung Duren, Grogol petamburan, West Jakarta City, Jakarta 11470', '10:00 - 21:30', true),
(100012, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Metro Park Residence', 'Metro Park Residence, Jl. Pilar Mas Utama No.Kav. 28, Kedoya Sel., Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11520', '07:00 - 21:30', false),
(100013, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pancoran China Town', 'Pancoran China Town Poin, Ground Floor, Jl. Pancoran, RT.9/RW.2, Glodok, Kec. Taman Sari, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11120', '08:00 - 18:30', false),
(100014, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina 34-11609 Joglo', 'SPBU 34-11609 Joglo (Container), Jl. Joglo Raya No.77, RT.1/RW.8, Joglo, Kec. Kembangan, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11640', '00:01 - 23:19', false),
(100015, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina 34-11708 Duri Kosambi', 'SPBU 34-11708 Duri Kosambi, Jl. Raya Duri Kosambi No.80, RT.1/RW.8, Duri Kosambi, Kecamatan Cengkareng, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11750', '07:00 - 21:30', false),
(100016, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina 34-11803 Daan Mogot', 'SPBU 34-11803 Daan Mogot (Container), Jl. Daan Mogot KM. 18 No. 15 RT.11/RW.6, Kalideres, RT.11/RW.6, Kalideres, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11840', '07:00 - 21:45', false),
(100017, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina 34.116.12 Meruya Utara', 'SPBU Pertamina Meruya Utara 34.116.12, Jalan Kembang Kerep No. 56, RT 02 / RW 02 Meruya Utara Kembangan RT.2, RT.2/RW.2, Meruya Utara, Kec. Kembangan, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11620', '07:00 - 21:30', false),
(100018, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina 34.11711 Cendrawasih Cengkareng', 'SPBU 34.11711 Cendrawasih Cengkareng (Container), Jl. Cendrawasih Raya No.99, RT.6/RW.6, Cengkareng Bar., Kecamatan Cengkareng, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11730', '08:00 - 21:15', false),
(100019, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina Jalan Panjang', 'SPBU Jalan Panjang, Jl. Panjang No.45C, RT.1/RW.11, Kb. Jeruk, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11530', '07:00 - 21:15', false),
(100020, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina Palmerah Utara', 'SPBU Pertamina 34.114.05 Palmerah Utara (Container), Jl. Palmerah Utara No.56B, RT.3/RW.6, Palmerah, Kec. Palmerah, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11480', '00:01 - 23:19', false),
(100021, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina Panjang Kelapa Dua', 'SPBU Pertamina 34.115.08 Panjang Kelapa Dua (Container), Jl. Panjang Arteri Klp. Dua Raya No.18, RT.2/RW.2, Kb. Jeruk, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11530', '00:01 - 23:00', false),
(100022, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina S. Parman', 'SPBU Pertamina COCO S Parman, 31.114.01, Jl. S. Parman, Slipi, Jakarta Barat 11410', '07:00 - 21:10', false),
(100023, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pertamina Satu Maret Kalideres', 'SPBU Pertamina 34.118.06 Satu Maret Taman Surya (Container), Jl. Satu Maret No.18, RT.9/RW.4, Pegadungan, Kec. Kalideres, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11830', '07:00 - 21:30', false),
(100024, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Plaza Slipi Jaya', 'Plaza Slipi Jaya, Jl. Letjen S. Parman, RT.14/RW.1, Kemanggisan, Kec. Palmerah, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11480', '10:00 - 21:30', true),
(100025, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pos Pengumben Jakarta Barat', 'Pos Pengumben Jakarta Barat, Komp. Perum BULOG, Jl. Raya Pos Pengumben Blok I-1, RT 011 / RW 6, Sukabumi Selatan, Kec. Kebon Jeruk, Jakarta Barat 11560', '00:01 - 23:19', false),
(100026, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Puri Indah Mall', 'Puri Indah Mall, Lantai Dasar - Unit #70A, Jl. Puri Agung No.1, RT.1/RW.2, Kembangan Sel., Kec. Kembangan, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11610', '08:00 - 21:45', true),
(100027, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Pusat Jantung Nasional Harapan Kita', 'Pusat Jantung Nasional Harapan Kita, Jl. Letjen S. Parman Kav.87, RW.8, Kota Bambu Utara, Kec. Palmerah, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11420', '07:00 - 20:30', false),
(100028, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Rawa Belong Jakarta', 'Rawa Belong Jakarta, Jl. Rw. Belong No.12 3, RT.3/RW.15, Palmerah, Kec. Palmerah, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11540', '00:01 - 23:19', false),
(100029, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan RS Pelni', 'Rumah Sakit Pelni, Jl. K.S. Tubun RT.10/RW.1, Slipi, Kec. Palmerah, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11410', '07:00 - 20:30', false),
(100030, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Citra 6', 'Ruko Citra 6, Ruko Sixth Avenue Blok H6A No. 34, Perumahan Citra Garden 6, RT.1/RW.5, Tegal Alur, Kec. Kalideres, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 15125', '07:00 - 21:00', false),
(100031, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Citra 7', 'Ruko Citra 7, Jl. Peta Barat Citra 7, blok A.02 no.10, Kelurahan Pegadungan, Kecamatan Kalideres, Jakarta Barat', '07:00 - 22:30', false),
(100032, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Duta Mas Jelambar', 'Ruko Duta Mas Jelambar, Ruko taman duta mas blok D 9A, No.3 RT 011/05, RT.11/RW.5, Wijaya Kusuma, Kec. Grogol Petamburan, Jakarta Barat, Daerah Khusus Ibukota Jakarta 11460', '00:01 - 23:19', false),
(100033, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Greenville', 'Ruko Greenville, Jalan Taman Ratu Indah Blok AA-2 No.30, Kel, RT.14/RW.7, Kedoya Utara, Kebon Jeruk, Jakarta, 11520', '07:00 - 23:00', false),
(100034, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Haji Lebar', 'Ruko Haji Lebar, Jl. H. Lebar No.29 blok 45, RT.2/RW.10, Meruya Utara, Kec. Kembangan, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11620', '07:00 - 21:30', false),
(100035, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Jelambar Baru Jakarta Barat', 'Ruko Jelambar Baru Jakarta Barat, Jl. Jelambar Baru Raya No.40C 4, RT.4/RW.1, Jelambar Baru, Kec. Grogol petamburan, Kota Jakarta Barat', '07:00 - 22:30', false),
(100036, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Joglo', 'Ruko Joglo, Jalan Joglo Raya RT.6/RW.4, Joglo, Kec. Kembangan, Jakarta Barat', '00:01 - 23:19', false),
(100037, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Krendang', 'Ruko Krendang, Jl. KH.Moh.Mansyur No.120E 4, RT.4/RW.8, Tanah Sereal, Kec. Tambora, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11210', '00:01 - 23:19', false),
(100038, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko KS Tubun Jakarta Barat', 'Ruko KS Tubun Jakarta Barat, Jl. KS Tubun No. 32 A Rt 02 Rw 07 Kel. Kota Bambu, Kec. Palmerah, Jakarta Barat 11420', '00:10 - 23:15', false),
(100039, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Mandala Tomang', 'Ruko Mandala Tomang, Jl. Mandala Raya No.26, RT.1/RW.2, Tomang, Kec. Grogol petamburan, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11440', '07:00 - 22:30', false),
(100040, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Mangga Besar', 'Ruko Mangga Besar, Jl. Raya Mangga Besar No. 12 B, RT. 14/RW. 9, Kec. Taman Sari, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11160', '07:00 - 23:15', false),
(100041, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Meruya Selatan Jakarta', 'Ruko Meruya Selatan Jakarta, Jl. Meruya Selatan, RT.7/RW.2, Meruya Sel., Kec. Kembangan, Kota Jakarta Barat', '07:00 - 21:30', false),
(100042, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Meruya Utara Jakarta Barat', 'Ruko Meruya Utara Jakarta Barat, Jl. Meruya Ilir Raya, Blok B5 No.15A Meruya Utara, Kec. Kembangan, Jakarta Barat 11610', '07:00 - 21:30', false),
(100043, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Pejuangan Kebon Jeruk', 'Ruko Pejuangan Kebon Jeruk, Jl. Pejuangan No. 10, RT. 9 / RW. 10, Kebon Jeruk, Kec. Kebon Jeruk, Jakarta Barat 11530', '00:01 - 23:15', false),
(100044, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Pesanggrahan', 'Ruko Pesanggrahan, Jl Pesanggrahan No. 8B, Kembangan Selatan, Kembangan Sel., Kec. Kembangan, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta', '07:00 - 21:30', false),
(100045, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Sunset Avenue Citra 8', 'Ruko Sunset Avenue Citra 8, Jl. Sunset Avenue Blok K-03A No. 8-11, Citra Garden City No.8 Lantai 2, West Jakarta City, Jakarta 11830', '07:00 - 21:30', false),
(100046, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Taman Mutiara Palem', 'Ruko Taman Mutiara Palem, Blok A-5/07, Cengkareng Timur, Jakarta Barat 11730', '07:00 - 21:00', false),
(100047, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Ruko Taman Semanan', 'Ruko Taman Semanan, Jl. Taman Semanan Indah No.8 5, RT.5/RW.7, Duri Kosambi, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11750', '07:00 - 22:30', false),
(100048, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Season City', 'Season City, GF 1, Jl. Prof. Dr. Latumeten No.33, RT.13/RW.1, Jemb. Besi, Kec. Tambora, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11320', '09:00 - 20:30', false),
(100049, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Shell Daan Mogot 1', 'Shell Daan Mogot 1, Jl. Raya Daan Mogot No.147, RT.4/RW.5, Duri Kepa, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11510', '07:00 - 21:00', false),
(100050, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Shell Kedoya', 'Shell Kedoya, Jl. Kedoya Raya No.4, RT.11/RW.7, Kedoya Utara, Kec. Kb. Jeruk, Kota Jakarta Barat, 11520', '06:00 - 20:40', false),
(100051, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Stasiun Duri', 'Stasiun Duri, Jl Duri Utara, Duri Utara, Kec. Tambora, Kota Jakarta Barat, DKI Jakarta 11270', '06:00 - 21:30', true),
(100052, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Tanjung Duren Jakarta Barat', 'Tanjung Duren Jakarta Barat, 1, Jl. Tanjung Duren Raya No.15A, RT.1/RW.6, Tj. Duren Utara, Kec. Grogol petamburan, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11470', '00:15 - 22:30', false),
(100053, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan The Crest West Vista', 'The Crest West Vista, Shop House, Jl. Lingkar Luar Barat No.8, RT.9/RW.6, Duri Kosambi, Cengkareng, Jakarta Barat - 11750', '07:00 - 20:45', false),
(100054, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan The Vida Kebon Jeruk', 'The Vida, GF, Jl. Perjuangan No.8 1 7, RT.1/RW.7, Kb. Jeruk, Kec. Kb. Jeruk, Kota Jakarta Barat, Daerah Khusus Ibukota Jakarta 11530', '07:00 - 17:30', false),
(100055, 'Kopi Kenangan', 'Jakarta Barat', 'Kopi Kenangan Urban Hub Palmerah', 'Urban Hub Palmerah, Jl. Gelora IX no. 20-28, Palmerah, Jakarta Barat', '00:01 - 23:19', false),
(100056, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Alfamidi Sumur Batu (Container)', 'Alfamidi Sumur Batu (Container), Jl. Sumur Batu Raya No.2, RT.11/RW.2, Sumur Batu, Kemayoran, Central Jakarta City, Jakarta 10640', '07:01 - 22:00', false),
(100057, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Biak Jakarta Pusat', 'Biak Jakarta Pusat, Jl. Biak No.45, RT.1/RW.5, Cideng, Jakarta, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10150', '00:01 - 23:19', false),
(100058, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Central Grand Indonesia 2nd Floor', 'Central Grand Indonesia 2nd Floor (East Mall), Jl. M.H. Thamrin No.1, Kb. Melati, Kec. Menteng, Kota Jakarta Pusat', '08:00 - 21:30', false),
(100059, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Chigo Ruko Cempaka Putih', 'Ruko Cempaka Putih, Jl. Cempaka Putih Raya No.20 C, RT.7/RW.8 Cempaka Putih., Kec. Cempaka Putih, Kota Jakarta Pusat, DKI Jakarta 10510', '08:30 - 21:00', false),
(100060, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Cik Ditiro Menteng', 'Cik Ditiro Menteng, Jl. Tengku Cik Ditiro 29A, Menteng, Jakarta Pusat,10310', '06:10 - 21:20', false),
(100061, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Citra Tower Kemayoran', 'Citra Tower Kemayoran, LG, Jl. Casa No.170, RT.13/RW.6, Kebon Kosong, Kemayoran, Jakarta Pusat, Jakarta, 10630', '08:00 - 21:30', false),
(100062, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan FX Sudirman', 'FX Mall Sudirman, The Common Unit FB #25,T25,OT25, Jl. Jend. Sudirman, RT.1/RW.3, Gelora, Kecamatan Tanah Abang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10270', '09:00 - 21:30', false),
(100063, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Gedung GKBI', 'Gedung GKBI, Suite G-01D, Jl. Jend Sudirman No. 28, Karet Tengsin, Tanah Abang, Jakarta Pusat, Indonesia 10210', '07:00 - 18:00', false),
(100064, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Green Pramuka Square', 'Green Pramuka Square, Lantai Ground Floor, Jl. Rawa Jaya No.49, Cemp. Putih, Kota Jakarta Pusat, 10570', '10:00 - 21:30', true),
(100065, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Intiland Tower', 'Intiland Tower, Jl. Jenderal Sudirman No.Kav. 32, RW.2, Karet Tengsin, Tanah Abang, Jakarta Pusat, DKI Jakarta 10220', '07:00 - 18:30', false),
(100066, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan JB Tower', 'Jakarta Box Tower, Basement Floor, Jl. Kebon Sirih No.48-50, RT.11/RW.2, Gambir, Jakarta Pusat, Jakarta, 10110', '07:00 - 18:15', false),
(100067, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Kemayoran (Drive Thru)', 'Kemayoran (DT), Jl Garuda, RT. 15 / RW. 1, Gunung Sahari, Kemayoran, Jakarta Pusat 10610', '00:01 - 23:19', true),
(100068, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Kenangan Heritage', 'Kenangan Heritage, Lantai GF - 109 Jl. Asia Afrika No.19, RW.3, Gelora, Kecamatan Tanah Abang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10270', '08:00 - 21:30', false),
(100069, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Kenangan Signature Agora Mall', 'Kenangan Signature Agora Mall, Jl. M.H. Thamrin No. 10, Kb. Melati, Kecamatan Tanah Abang, Jakarta Pusat 10230', '10:00 - 21:30', true),
(100070, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Kepu Selatan Jakarta Pusat', 'Kepu Selatan Jakarta Pusat, Jl. Kepu Sel. No.56, RT.12/RW.1, Bungur, Kec. Senen, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10460', '00:01 - 23:19', false),
(100071, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Kol. Sugiono Duren Sawit', 'Kol. Sugiono Duren Sawit, Jl. Kolonel Sugiono No.41 14, RT.14/RW.9, Pd. Bambu, Kec. Duren Sawit, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13440', '00:01 - 23:19', false),
(100072, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Letjen Suprapto Cempaka Putih', 'Letjen Suprapto Cempaka Putih, Jl. Letjen Suprapto No.8D, RT.2/RW.1, Cempaka Putih, Kec. Kemayoran, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10640', '06:00 - 23:19', false),
(100073, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan MRT Bundaran HI x BLU', 'MRT Bundaran HI x BLU, Jl. Jenderal Sudirman, Gondangdia, Kec. Menteng, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta', '07:00 - 20:30', false),
(100074, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Pasar Kenari (Bondex)', 'Pasar Kenari (Bondex), RT.1/RW.3, Kenari, Kec. Senen, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10430', '07:00 - 17:15', false),
(100075, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Pertamina 34.10206 Hanglekir', 'SPBU Pertamina 34.10206 Hanglekir (Container), Jl. Hang Lekir I No.4, RT.1/RW.3, Gelora, Kecamatan Tanah Abang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10270', '07:00 - 20:00', false),
(100076, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Pertamina 34.14413 Kemayoran', 'SPBU 34.14413 Kemayoran, VR6W+6WJ, Jl. Benyamin Suaeb, Pademangan Tim., Kec. Pademangan, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14410', '07:00 - 21:15', false),
(100077, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Pertamina COCO 31.103.03 Cikini', 'SPBU Pertamina COCO 31.103.03 Cikini, Jl. Cikini Raya No.113-115 10 4, RT.10/RW.4, Cikini, Kec. Menteng, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10340', '00:01 - 23:19', false),
(100078, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Plaza Atrium', 'Plaza Atrium, Lantai Ground Floor, Jl. Senen Raya, Senen, Jakarta Pusat, 10410', '10:00 - 21:15', true),
(100079, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Plaza Indonesia', 'Plaza Indonesia, Lantai LB, Jl. M.H. Thamrin No.Kav. 28-30, RT.9/RW.5, Gondangdia, Menteng, Jakarta Pusat, 10350', '07:00 - 21:30', true),
(100080, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Pusat Mode Tanah Abang', 'Pusat Mode Tanah Abang, Jl. H. Fachrudin No.51, RT.14/RW.6, Kp. Bali, Kecamatan Tanah Abang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10250', '07:00 - 21:00', false),
(100081, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Raffles Square Juanda Jakarta', 'Raffles Square Juanda Jakarta, Jalan Veteran 2A 8 1, RT.8/RW.1, Ps. Baru, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10110', '00:01 - 23:19', true),
(100082, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan RS Husada (Container)', 'RS Husada (Container), Jl. Raya Mangga Besar No.137-139, RW.1, Mangga Dua Sel., Kecamatan Sawah Besar, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10730', '07:00 - 21:30', false),
(100083, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan RS Saint Carolus Jakarta', 'RS. Saint Carolus, Unit C9, Jl. Salemba Raya No.41, RT.3/RW.5, Paseban, Kec. Senen, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10440', '09:00 - 20:10', false),
(100084, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan RS Yarsi Jakarta Pusat', 'RS Yarsi Jakarta Pusat, Jl. Letjen Suprapto Kav 13, RT. 10 / RW. 5, Cempaka Putih Timur, Kec. Cempaka Putih, Jakarta Pusat 10510', '08:00 - 20:30', false),
(100085, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan RSCM Gedung Kirana', 'RSCM Gedung Kirana, Jl. Kimia No 8 - 10 RT.10 / RW.1, Pegangsaan, Kec. Menteng, Jakarta Pusat 1032', '07:00 - 20:30', false),
(100086, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko AM Sangaji', 'Ruko AM Sangaji, Jl. A.M Sangaji, RT.8/RW.5, Petojo Utara, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10130', '06:00 - 22:30', false),
(100087, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Bendungan Hilir (FCK)', 'Ruko Bendungan Hilir, Jl. Bendungan Hilir No.1B, RT.12/RW.1, Bend. Hilir, Kecamatan Tanah Abang, Jakarta Pusat, 10210', '00:01 - 23:19', false),
(100088, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Cempaka Putih', 'Jl. Cemp. Putih 107-12, RT.7/RW.8, Cemp. Putih Tim., Kec. Cemp. Putih, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10510', '00:01 - 22:45', false),
(100089, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Cideng', 'Ruko Cideng, Jl. Cideng Barat No.57, RT.12/RW.1, Cideng, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10150', '07:00 - 23:00', false),
(100090, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Industri Raya Jakarta Pusat', 'Ruko Industri Raya Jakarta Pusat, Jl. Industri Raya No.21D, RT.13/RW.1, Kel. Gn. Sahari Utara, Kec. Sawah Besar, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10720', '00:20 - 23:00', false),
(100091, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Ir. H. Juanda 3 Jakarta', 'Ruko Ir. H. Juanda 3 Jakarta, Jl. Ir H Juanda 3 Rt 09/02 Kebon Kelapa, Kec. Gambir, Jakarta Pusat, DKI Jakarta 10120', '07:00 - 22:20', false),
(100092, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Johar Baru', 'Ruko Johar Baru, Jl. Percetakan Negara II No. 16 11, RT.11/RW.6, Johar Baru, Kec. Johar Baru, Kota Jakarta Pusat 10560', '00:01 - 23:19', false),
(100093, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko KH Hasyim Ashari Jakarta', 'Ruko KH Hasyim Ashari Jakarta, Jl. KH. Hasyim Ashari No.80, RT.2/RW.4, Duri Pulo, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10140', '00:01 - 23:19', false),
(100094, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Kramat Sentiong Jakarta', 'Ruko Kramat Sentiong Jakarta, Jl. Kramat Sentiong Rt.06/12 Kramat, Kec. Senen, Kota Jakarta Pusat 10440', '00:01 - 23:19', false),
(100095, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Mardani Jakarta Pusat', 'Ruko Mardani Jakarta Pusat, Jl. Mardani Raya No 6, RT. 1 / RW. 10, Cempaka Putih Barat, Kec. Cempaka Putih, Jakarta Pusat 10560', '00:01 - 23:19', false),
(100096, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Pangeran Jayakarta', 'Ruko Pangeran Jayakarta, Jl. Pangeran Jayakarta No.129 Blok A8, Mangga Dua Sel., Kecamatan Sawah Besar, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10730', '06:00 - 23:19', false),
(100097, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Pecenongan Jakarta Pusat', 'Ruko Pecenongan Jakarta Pusat, Jalan Pecenongan, Raya F No.67, Kecamatan Gambir, Jakarta, Daerah Khusus Ibukota Jakarta 10120', '00:01 - 23:19', false),
(100098, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Sabang Jakarta Pusat', 'Ruko Sabang Jakarta Pusat, Jl. H. Agus Salim No.40, Gondangdia, Menteng, Central Jakarta City, Jakarta 10340', '00:01 - 23:19', false),
(100099, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Sawah Besar', 'Ruko Sawah Besar, Jl. Krekot Bunder Raya No. 29, RT 4 / RW 6, Pasar Baru, Kec. Sawah Besar, Jakarta Pusat 10710', '00:01 - 23:19', false),
(100100, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Srengseng Sawah Jagakarsa', 'Ruko Srengseng Sawah Jagakarsa, MR29+9X6, Jl. Srengseng Sawah, RT.2/RW.7, Srengseng Sawah, Kec. Jagakarsa, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12630', '00:01 - 23:19', false),
(100101, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Sumur Batu', 'Ruko Sumur Batu, Jl. Sumur Batu Raya No.416, RT.2/RW.2, Sumur Batu, Kec. Kemayoran, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10640', '00:01 - 23:19', false),
(100102, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Ruko Utan Panjang', 'Ruko Utan Panjang, Jalan Utan Panjang, RT.13/RW.10, Utan Panjang, Kec. Kemayoran, Kota Jakarta Pusat, DKI Jakarta 10630', '00:15 - 23:15', false),
(100103, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Sahid Sudirman', 'Sahid City Kav. 86, Lantai Dasar GF, Jl. Jend. Sudirman, Tanah Abang, Jakarta Pusat,10220', '07:00 - 20:00', false),
(100104, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Senayan Park', 'Senayan Park, Lt UG-32, Jl. Gerbang Pemuda No.3, RT.1/RW.3, Gelora, Kecamatan Tanah Abang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10270', '10:00 - 21:30', false),
(100105, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Shell Gunung Sahari', 'Shell Gunung Sahari, Jl. Gn. Sahari No.54, RT.1/RW.1, Gn. Sahari Sel., Kec. Kemayoran, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10720', '07:00 - 21:30', false),
(100106, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Shell Hasyim Ashari', 'SPBU Shell Hasyim Ashari Jakarta Pusat, Jl. KH. Hasyim Ashari No.8-10, RT.1/RW.4, Petojo Utara, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10130', '06:00 - 19:15', false),
(100107, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Skyline Building', 'Skyline Building, Lantai 1, Jl Mh. Thamrin No. 9, Jakarta Pusat, 12920', '07:00 - 21:30', false),
(100108, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan SPBU Tanah Tinggi', 'SPBU Pertamina 34.105.05 Letjen Suprapto (Container), Jl Letjen Suprapto No. 56, Tanah Tinggi, Johar Baru Kota Jakarta Pusat DKI Jalarta 10540', '07:00 - 21:30', false),
(100109, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Stasiun Gambir Selatan', 'Stasiun Gambir Selatan, Jl. Medan Merdeka Tim. No.1, Gambir, Kecamatan Gambir, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10110', '00:01 - 23:19', true),
(100110, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Stasiun Palmerah', 'Stasiun Palmerah, RT.1/RW.3, Gelora, Tanah Abang, Central Jakarta City, Jakarta 10270', '06:00 - 21:30', true),
(100111, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Stasiun Senen', 'Stasiun Senen, Jl. Pasar Senen No. 3, Senen, Kec. Senen, Jakarta Pusat 10410', '00:01 - 23:19', true),
(100112, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Sudirman Park', 'Ruko Sudirman Park Blok B, No. 1, Lantai Dasar GF, Jl. K.H. Mas Mansyur No.Kav.35, RT.12/RW.11, Karet Tengsin, Tanahabang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta, 10220', '07:00 - 21:15', false),
(100113, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Taman Ismail Marzuki', 'Taman Ismail Marzuki (Gedung Ali Sadikin Lt.2), Jl. Cikini Raya No.73, RT.8/RW.2, Cikini, Kec. Menteng, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta', '07:00 - 21:30', false),
(100114, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Thamrin City', 'Thamrin City, Lantai Dasar, Jl. K.H. Mas Mansyur, Kb. Melati, Kecamatan Tanah Abang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10230', '08:00 - 20:00', false),
(100115, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Thamrine Nine', 'Thamrine Nine, Jl. MH Thamrin Plaza UOB No.10, RT.14/RW.20, Kb. Melati, Tanah Abang, DKI Jakarta', '07:00 - 19:20', false),
(100116, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Wisma BNI 46', 'Wisma BNI 46, Lantai 1, Jl. Jend. Sudirman No.Kav 1, RT.6/RW.8, Kb. Melati, Kecamatan Tanah Abang, Kota Jakarta Pusat, Daerah Khusus Ibukota Jakarta 10220', '07:00 - 19:00', false),
(100117, 'Kopi Kenangan', 'Jakarta Pusat', 'Kopi Kenangan Zona Blu x GOFIT GBK', 'Gofit X Blu GBK, Gelora Bung Karno Sports Complex, Gelora, Tanah Abang, Jakarta, 10270', '06:00 - 21:30', false),
(100118, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Alfamidi Kebayoran Lama (Bondex)', 'Jl. Raya Kby. Lama No.20, RT.2/RW.11, Grogol Sel., Kec. Kby. Lama, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12220', '07:00 - 21:30', false),
(100119, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ambassador Dr. Satrio', 'Ambassador Dr. Satrio, Jl. Prof. DR. Satrio No.39 11, RT.11/RW.4, Kuningan, Karet Kuningan, Kecamatan Setiabudi, Kota Jakarta Selatan', '07:00 - 21:30', false),
(100120, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Apartement Pakubuwono Terrace', 'Apartement Pakubuwono Terrace (Downgrade Container), Jl. Ciledug Raya No. 99, RT. 2 / RW. 5, Cipulir, Kec. Kebayoran Lama, Jakarta Selatan 12230', '07:00 - 21:15', false),
(100121, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Beltway Office Park', 'Beltway Office Park, Jl. Ampera Raya, RW.2, Ragunan, Kec. Ps. Minggu, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12540', '07:00 - 18:15', false),
(100122, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Blok M Plaza (6th Floor)', 'Blok M Plaza (6th Floor), Jl. Bulungan No.76, RT.6/RW.6, Kramat Pela, Kec. Kby. Baru, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12130', '10:00 - 21:30', true),
(100123, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Blok M Plaza (LG)', 'Blok M Plaza (LG), Panglima Polim St No.76, RT.6/RW.6, Kramat Pela, Kebayoran Baru, South Jakarta City, Jakarta 12130', '08:00 - 21:30', true),
(100124, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Cikajang', 'Cikajang, Jl. Cikajang No.58, RT.13/RW.6, Petogogan, Kec. Kby. Baru, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12170', '00:01 - 23:19', false),
(100125, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Cilandak Town Square', 'Cilandak Town Square, Lantai 1, Jl. TB Simatupang Kav. 17, RT.2/RW.1, Cilandak Barat, Cilandak, Jakarta Selatan - 12430', '10:00 - 21:30', true),
(100126, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Cipete Raya', 'Cipete Raya, Jl. Cipete Raya, Cipete Selatan, Kec. Cilandak, Kota Jakarta Selatan, DKI Jakarta 12410', '00:01 - 23:19', false),
(100127, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Epicentrum Walk', 'Epicentrum Walk, Mediawalk Unit GF W137 & T137, Jl. Epicentrum Boulevard Barat, Karet Kuningan, Kec. Setiabudi, Jakarta Selatan, DKI Jakarta 12240', '07:00 - 20:00', false),
(100128, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Food Court PIM 1 - Area 51', 'Food Court PIM 1 - Area 51, Metro Pondok Indah Kav. IV, Pd. Pinang, Kec. Kby. Lama, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta', '10:00 - 21:30', false),
(100129, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Food Court PIM 3', 'Foodcourt PIM 3, Jl. Kartika Utama No.1, Kebayoran Lama - Jakarta Selatan', '10:00 - 21:30', false),
(100130, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Food Hub Cyber Tower 2', 'Food Hub Cyber Tower 2, GF, Jl. H. R. Rasuna Said No.13, RT.7/RW.2, Kuningan, Kuningan Tim., Kecamatan Setiabudi, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12950', '07:30 - 16:15', false),
(100131, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Gama Tower', 'Gama Tower, GAMA TOWER Jl. H. R. Rasuna Said No.2, Karet Kuningan, Kecamatan Setiabudi, Daerah Khusus Ibukota Jakarta 12940', '07:00 - 18:00', false),
(100132, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Gandaria City', 'Gandaria City, Mainstreet Ground Floor #MG-10 & S-10. Jl. Arteri Pd. Indah, RT. 10 / RW. 6, Kebayoran Lama Utara, Kec. Kby. Lama, Jakarta Selatan 12240', '08:00 - 21:30', false),
(100133, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Gandaria City (Island)', 'Gandaria City (Island), Lower Ground Floor #IU-L03B. Jl. Arteri Pd. Indah, RT. 10 / RW. 6, Kebayoran Lama Utara, Kec. Kby. Lama, Jakarta Selatan 12240', '10:00 - 22:00', false),
(100134, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Gandaria Kramat Pela', 'Gandaria Kramat Pela, Jl. Gandaria 1 No. No.39, Rt.001/Rw.9 Kel. Kramat Pela, Kec. Kebayoran Baru Jakarta Selatan', '00:01 - 23:19', false),
(100135, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Gedung Aurum', 'Gedung Aurum Container, Jl. Ampera Raya No.12, RT.8/RW.2, Cilandak Tim., Kec. Ps. Minggu, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12560', '07:00 - 21:15', false),
(100136, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Graha CIMB Niaga', 'Graha CIMB Niaga, Lantai Ground Floor, SCBD, Jl. Jend. Sudirman Kav. 58, Karet Semanggi', '07:00 - 18:30', false),
(100137, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kalibata City', 'Apartement Kalibata City, Lantai Ground Floor, Jl. Raya Kalibata No.1, RT.9/RW.4, Pancoran', '00:01 - 23:19', false),
(100138, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kebayoran Lama', 'Kebayoran Lama, Jl. Raya Kby. Lama No. 86, Ruko No.1, RT.1/RW.11, Grogol Sel., Kec. Kebayoran Lama, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12220', '00:01 - 22:30', false),
(100139, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kemang Timur', 'Kemang Timur, Jl. Kemang Timur, Pejaten Bar., Ps. Minggu, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta', '07:00 - 21:15', false),
(100140, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kenangan Signature One Satrio', 'One Satrio, CBD, Jl. Mega Kuningan Jl. Prof. DR. Satrio No.1.3, RT.5/RW.2, Kuningan, Karet Kuningan, Kecamatan Setiabudi, Kota Jakarta Selatan,DKI Jakarta 12949', '07:00 - 21:30', false),
(100141, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kopindosat Kebagusan', 'Kopindosat Kebagusan (DOCO), Jl. Kebagusan I No.4, RT.1/RW.2, Ps. Minggu, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12520', '07:00 - 23:00', false),
(100142, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kota Kasablanka', 'Mall Kota Kasablaka (The Common Unit GF-FSG 07) Jl. Casablanca No.88, RT.2/RW.14, Menteng Dalam, Kec. Tebet, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12870', '07:00 - 21:30', false),
(100143, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Kyai Maja', 'Kyai Maja, 10, Jl. Kyai Maja No.29, RT.10/RW.7, Kramat Pela, Kec. Kby. Baru, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12130', '07:00 - 23:19', false),
(100144, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan La Codefin Kemang', 'La Codefin Kemang, GF, Jl. Kemang I No. 3-5, RT.11/RW.1, Bangka, Mampang Prapatan, Jakarta Selatan - 12780', '07:00 - 21:30', false),
(100145, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan LA Terrace', 'LA Terrace, Ground Floor & Upper Ground, unit B6, Gedung Blok B, Jl. Raya Lenteng Agung No.18, Srengseng Sawah, Kec. Jagakarsa, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12630', '00:10 - 23:00', false),
(100146, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Lebak Bulus 1', 'Cilandak Barat, Jl. Lebak Bulus I No. 36b, RT.1/RW.2, Cilandak Barat, Kec. Cilandak, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12440', '00:01 - 23:19', false),
(100147, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Lenteng Agung (Drive Thru)', 'Jl. Lenteng Agung (DT), Jl. Raya Lenteng Agung, RT.7/RW.2, Lenteng Agung, Kec. Jagakarsa, Kota Jakarta Selatan, Jakarta 12630', '00:01 - 23:19', true),
(100148, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Lippo Mall Kemang', 'Lippo Mall Kemang, Lantai LG, Jl. Pangeran Antasari No. 33A, Kemang, Mampang Prapatan, Jakarta Selatan - 12150', '10:00 - 21:30', true),
(100149, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Lippo Mall Nusantara', 'Lippo Mall Nusantara, Kawasan Bisnis Granadha, Jl. Jend. Sudirman No.Kav. 50 Lt. LG (Alun-alun Nusantara), Karet Semanggi, Kecamatan Setiabudi, Kota Jakarta Selatan', '10:00 - 21:30', true),
(100150, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Lotte Mall Jakarta (LG)', 'Lotte Shopping Avenue (Lower Ground), Jl. Prof. DR. Satrio Kav 3-5, Kuningan, Karet Kuningan, Kec. Setiabudi, Jakarta Selatan 12940', '07:00 - 21:30', true),
(100151, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan M Ten', 'Menara Tendean Office, Ground Floor unit GF.9, Jl. Kapten Tendean No. 6, RT.1, RW.5, Kuningan Barat, Mampang Prapatan, Jakarta Selatan', '07:45 - 17:30', false),
(100152, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Mall Ambasador', 'Mall Ambasador, Lantai 4, Jl. Prof. DR. Satrio No.65,Setiabudi, Kota Jakarta Selatan', '10:00 - 20:30', true),
(100153, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Mampang', 'Mampang, Jl. Mampang Prapatan Raya, Tegal Parang, Kec. Mampang Prapatan, Jakarta Selatan, DKI Jakarta 12790', '00:05 - 23:00', false),
(100154, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Mangkuluhur City (HANA)', 'Mangkuluhur City (Hana Bank) Jl. Jend. Gatot Subroto Kav. 1-3, Karet Semanggi,Kota Jakarta Selatan, 12930', '07:30 - 17:30', false),
(100155, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Mayapada Hospital', 'Mayapada Hospital, Lantai Ground Floor, Jl. Lebak Bulus I kav. 29,Cilandak Barat, Jakarta Selatan, 12440', '07:00 - 21:30', false),
(100156, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Menara Imperium', 'Menara Imperium, Jl. H. R. Rasuna Said Kav. 1, Guntur, Kecamatan Setiabudi, Jakarta Selatan 12980', '07:00 - 18:00', false),
(100157, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Menara Jamsostek', 'Gedung Parkir Menara Jamsostek, Lantai 1, Jl. Jendral Gatot Subroto No.Kav.38, Mampang Prapatan, Jakarta Selatan, 12710', '07:00 - 18:00', false),
(100158, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Menara Karya', 'Menara Karya, Lantai Basement Unit.F Jl. H.R Rasuna Said, Kuningan Timur, Jakarta Selatan, 12950', '07:00 - 18:00', false),
(100159, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Menara Mandiri', 'Menara Mandiri, Jl. Jendral Sudirman No 5, Rw 3 Senayan, Kebayoran Baru, Jakarta 12190', '07:00 - 18:00', false),
(100160, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Menara Standard Chartered', 'Menara Standard Chartered, Lantai Ground Floor, Jl. Prof. DR. Satrio No.164 Setiabudi Kota Jakarta Selatan', '07:00 - 17:30', false),
(100161, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan One Bell Park Cinere', 'One Belpark, Jl. RS. Fatmawati Raya No.1, RW.1, Pd. Labu, Kec. Cilandak, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12450', '08:00 - 21:30', false),
(100162, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Pacific Place', 'Pacific Place, Lantai Lower Ground, Jl. Jend. Sudirman No.52-53, Kby. Baru, Kota Jakarta Selatan, 12190', '08:00 - 21:00', false),
(100163, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Pasar Minggu Jakarta Selatan', 'Pasar Minggu Jakarta Selatan, Jl. Raya Pasar Minggu No.26, RT.1/RW.3, Kelurahan Pejaten Barat, Kecamatan Pasar Minggu, Kota Jakarta Selatan, DKI Jakarta, Jakarta 12510', '00:01 - 23:19', false),
(100164, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Pasaraya Blok M', 'Pasaraya Blok M, Lantai Ground Floor, Jl. Iskandarsyah II, Kebayoran Baru, Jakarta Selatan, 12160', '07:00 - 20:30', false),
(100165, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan PIM 2', 'Pondok Indah Mall 2, Lantai 3, Food Court Unit FC 03, Jl. Metro Pondok Indah No.Kav. IV, Kebayoran Lama, Kota Jakarta Selatan, 12310', '10:00 - 21:30', false),
(100166, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Plaza Bintaro Satoe (Superindo)', 'Plaza Bintaro Satoe (Superindo), Unit Ground Floor, Jl. Bintaro Utama I No.5, RW.6, Bintaro, Kec. Pesanggrahan, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12330', '06:30 - 21:45', true),
(100167, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Poins Square', 'Poins Square, Jalan R.A.Kartini No.1 RW.7 RT.09, Lb. Bulus, Kec. Cilandak, Daerah Khusus Ibukota Jakarta 12440', '09:30 - 21:00', true),
(100168, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Pondok Pinang', 'Pondok Pinang, Jl. Ciputat Raya No 101, RT.1 / RW.4, Pondok Pinang, Kec. Kebayoran Lama, Jakarta Selatan 12240', '00:01 - 23:19', false),
(100169, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan RC Veteran (Container) Drive Thru', 'RC Veteran (Drive Thru), Jl. RC. Veteran Raya, RT.1/RW.1, Bintaro, Kec. Pesanggrahan, Kota Jakarta Selatan, DKI Jakarta 12330', '00:01 - 23:19', true),
(100170, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Abdul Majid Jakarta Selatan', 'Ruko Abdul Majid Jakarta Selatan, 17, Jl. Abdul Majid Raya No.41, RT.17/RW.2, Cipete Sel., Kec. Cilandak, Kota Jakarta Selatan, DKI Jakarta', '00:01 - 23:19', false),
(100171, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Bukit Duri Tebet', 'Ruko Bukit Duri Tebet, Jl. Bukit Duri Tanjakan No. 108 A, RT.6/RW.9, Bukit Duri, Kec. Tebet, Jakarta Selatan 12840', '06:00 - 23:15', false),
(100172, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Ciganjur Jagakarsa', 'Ruko Ciganjur Jagakarsa, Kahfi Square, Jl. Moh. Kahfi 1 No.36C, Ciganjur, Jagakarsa, South Jakarta City, Jakarta 12630', '00:01 - 23:19', false),
(100173, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Cilandak KKO', 'Ruko Cilandak KKO, Jl. Raya Cilandak KKO No.Blok A/3, RT.1/RW.5, Ragunan, Ps. Minggu, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12550', '00:15 - 22:30', false),
(100174, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko H Nawi', 'Ruko H Nawi, Jl. H. Nawi Raya No.6 No.45B Block C-2, RT.6/RW.10, North Gandaria, Kebayoran Baru, South Jakarta City, Jakarta 12140', '07:00 - 21:20', false),
(100175, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Jalan Bek. Murad', 'Ruko Jalan Bek. Murad, Jl. Bek Murad No. 30, Kuningan, Karet Pedurenan, Jakarta Selatan, 12940', '07:00 - 22:30', false),
(100176, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Jalan Jeruk Jagakarsa', 'Ruko Jalan Jeruk Jagakarsa, Jl. Jeruk Raya No.164, RT.13/RW.1, Jagakarsa, Kec. Jagakarsa, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12620', '00:01 - 23:19', false),
(100177, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Jl. Kemang Selatan', 'Ruko Jl. Kemang Selatan No. 14 D RT 5 / RW 4 Cipete Sel. Kec. Cilandak, Kota Jakarta Selatan , DKI Jakarta 12410', '09:00 - 22:30', false),
(100178, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Karang Tengah Lebak Bulus', 'Ruko Karang Tengah Lebak Bulus, Jl. Karang Tengah Raya No.52, RT.6/RW.4, Lb. Bulus, Kec. Cilandak, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12440', '07:00 - 23:00', false),
(100179, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Kebagusan Jakarta Selatan', 'Ruko Kebagusan Jakarta Selatan, R5R, RT.11/RW.5, Jagakarsa, South Jakarta City, Jakarta 12550', '06:30 - 23:00', false),
(100180, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Lebak Bulus', 'Ruko lebak bulus Jl. Lebak Bulus Raya No.45a, RT.10/RW.7, Pd. Pinang, Kec. Kby. Lama, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12310', '00:01 - 23:19', false),
(100181, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Mampang Business Park', 'Ruko Mampang Business Park, Blok A.6 Jl. Warung Buncit Raya No.301, RT.10/RW.2, Duren Tiga, Kec. Pancoran, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12760', '07:00 - 21:30', false),
(100182, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Margasatwa Jakarta Selatan', 'Ruko Margasatwa Jakarta Selatan, Jl. Margasatwa Raya No. 2, RT 001 / RW 04, Kel. Pondok Labu, Kec. Cilandak, Jakarta Selatan 12450', '07:00 - 23:19', false),
(100183, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Menteng Wadas Timur', 'Ruko Menteng Wadas Timur, Jl. Menteng Wadas Timur No 7W, Rt 002 Rw 09, Kel. Pasar Manggis, Kec. Setiabudi, Jakarta Selatan 12970', '06:00 - 23:20', false),
(100184, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Metro Pondok Indah', 'Ruko Metro Pondok Indah, Blok UA II 56, Taman Duta I, Sektor II, Pondok Pinang, Kebayoran lama, Jakarta Selatan 12310', '07:00 - 21:00', false),
(100185, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Pejaten Raya', 'Ruko Pejaten Raya, Jl. Pejaten Raya, Pejaten Barat, Pasar Minggu, Jakarta Selatan, DKI Jakarta 12510', '00:01 - 23:19', false),
(100186, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Petukangan', 'Petukangan, Jl Cileduk Raya No.3 Kel.Petukangan Selatan', '07:00 - 21:30', false),
(100187, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Radio Dalam (FCK)', 'Ruko Radio Dalam, Jl. Antene I No.3, RT.10/RW.1, Gandaria Utara, Kec. Kby. Baru, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12140', '07:45 - 22:30', false),
(100188, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Raya Ragunan', 'Ruko Raya Ragunan, Jl. Raya Ragunan No.8e 9, RT.9/RW.10, Ps. Minggu, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12520', '00:01 - 22:50', false),
(100189, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko RS Fatmawati', 'Ruko RS Fatmawati, Jl RS Fatmawati Raya, Cilandak Barat, Kec. Cilandak, Jakarta Selatan, DKI Jakarta 12430', '00:01 - 23:19', false),
(100190, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko TB Simatupang', 'Ruko TB Simatupang, Jl. TB Simatupang No.61, RT.6/RW.5, Tj. Bar., Kec. Jagakarsa, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12530', '00:10 - 23:00', false),
(100191, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Tebet Barat', 'Ruko Tebet Barat, Jl. Tebet barat Raya Rt.03/06 Tebet barat, Kec.Tebet, Kota Jakarta Selatan, DKI Jakarta 12810', '00:20 - 23:00', false),
(100192, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Ruko Tebet Jakarta', 'Ruko Tebet Jakarta, Jl. Tebet Raya, Tebet Timur, Kec. Tebet, Kota Jakarta Selatan, DKI Jakarta 12820', '00:01 - 23:19', false),
(100193, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Rumah Sakit Jakarta', 'Rumah Sakit Jakarta, Jl. Jend. Sudirman Kav 49, RT.5/RW.4, Karet Semanggi, Kecamatan Setiabudi, Jakarta Selatan 12930', '07:00 - 17:20', false),
(100194, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Samesta Mahata Tanjung Barat', 'Samesta Mahata Tanjung Barat, Lantai 2 Unit No 2 - 18, Jl. Raya Lenteng Agung No. 5A, RT.4/RW.1, Lenteng Agung, Kec. Jagakarsa, Jakarta Selatan 12530', '07:00 - 21:30', false),
(100195, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Setiabudi Jakarta Selatan', 'Setiabudi Jakarta Selatan, Jl. Setiabudi Raya Jl. Setia Budi Barat No.12, RT.3/RW.3, Kuningan, Karet Kuningan, Kecamatan Setiabudi, Kota Jakarta', '00:05 - 23:19', false),
(100196, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Setiabudi One', 'Setiabudi One, Lantai 1 Unit. B211, Jl. H. R. Rasuna Said, Setiabudi Kota Jakarta Selatan, 12920', '07:00 - 20:30', false),
(100197, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Shell (Tanjung Barat)', 'Shell Tanjung Barat (Container), 34.125.05, Jl. Tj. Barat Raya No. 120, Jagakarsa, Jakarta Selatan 12530', '07:00 - 21:30', false),
(100198, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Shell Antasari', 'Shell Antasari, Jl. Pangeran Antasari No.68, RT.4/RW.11, Cipete Utara, Kec. Kby. Baru, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12150', '07:00 - 21:00', false),
(100199, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Shell Ciputat 1', 'Shell Ciputat 1, Jl. Ciputat Raya No. 1-4, Pondok Pinang, Kebayoran Lama, RT.5/RW.7, Pd. Pinang, Kec. Kby. Lama, Jakarta Selatan 12310', '07:00 - 20:15', false),
(100200, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Shell Pasar Minggu', 'Shell Pasar Minggu, Jl. Raya Pasar Minggu No.10, RT.2/RW.4, Kalibata, Kec. Pancoran, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12740', '07:00 - 21:30', false),
(100201, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Sopo Del Tower', 'Sopo Del Tower, Lantai Ground Floor, Jl. Mega Kuningan Barat III, Kuningan Timur, Jakarta Selatan', '07:00 - 17:00', false),
(100202, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU 34.122.08 Kebayoran Lama', 'SPBU 34.122.08 Kebayoran Lama, Jl. Ciputat Raya No.9, RW.8, Kby. Lama Utara, Kec. Kby. Lama, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12240', '00:01 - 23:19', false),
(100203, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU COCO 31.129.02 Kuningan', 'SPBU COCO 31.129.02 Kuningan, Jl. Patra Kuningan Utara No.7, RT.9/RW.4, Kuningan Timur, Kec. Setiabudi, Jakarta Selatan 12950', '07:00 - 22:30', false),
(100204, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Jagakarsa', 'SPBU Jagakarsa, SPBU Pertamina 34 - 12508 Jl. Jagakarsa, RT. 1 /RW. 7, Kec. Jagakarsa, Jakarta Selatan 12620', '07:00 - 21:15', false),
(100205, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Minangkabau Jakarta Selatan (Container)', 'SPBU Minangkabau Jakarta Selatan (Container), Jl. Minangkabau Timur No.33, RT.6/RW.8, Ps. Manggis, Kecamatan Setiabudi, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12970', '07:00 - 21:30', false),
(100206, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Pertamina (Gatot Subroto)', 'SPBU Pertamina 34.129.02 Gatot Subroto (Container), Jl. Gatot Subroto No.kav 31, RT.4/RW.3, Kuningan, Kuningan Tim., Kecamatan Setiabudi, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12950', '00:01 - 23:15', false),
(100207, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Pertamina (Jatipadang)', 'Jl. Taman Margasatwa Raya No.21-22 RT.7/RW.5, Jati Padang Kec. Ps. Minggu Kota Jakarta Selatan Daerah Khusus Ibukota Jakarta 12540', '06:00 - 21:30', false),
(100208, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Pertamina (Kapten Tendean)', 'SPBU Pertamina 31.12702 Kapten Tendean, Jln. Kapten Tendean No. 38 12710', '07:00 - 21:00', false),
(100209, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Pertamina (Lenteng Agung)', 'SPBU Pertamina 31.126.01 Lenteng Agung (Container), 31-12601, Jl. Raya Lenteng Agung No.08, , RT.6/RW.1, Lenteng Agung, Jagakarsa, Jakarta, 12630', '00:01 - 23:19', false),
(100210, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Pertamina (M. Kahfi II)', 'SPBU Pertamina 34.126.10 M. Kahfi II Jagakarsa , Jl. Moch. Kahfi II Jl. Muamalah II No.20, RT.4/RW.3, Cipedak, Kec. Jagakarsa, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12630', '07:00 - 21:15', false),
(100211, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Shell Gatot Subroto', 'SPBU Shell Gatot Subroto, Jl. Gatot Subroto No.63, Menteng Dalam, Kec. Tebet, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12870', '07:00 - 21:30', false),
(100212, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan SPBU Volvo', 'SPBU Volvo (Bondex), Jl. Raya Pasar Minggu (SPBU Volvo) Pejaten Timur, Kec. Pasar Minggu, Jakarta Selatan 12760', '07:00 - 21:30', false),
(100213, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Stasiun Duren Kalibata', 'Stasiun Duren Kalibata, Jl. Raya Kalibata, Rajawati, Kec. Pancoran, Kota Jakarta Selatan 12750', '06:00 - 21:30', true),
(100214, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Stasiun Pasar Minggu', 'Stasiun Pasar Minggu, Jl. Raya Pasar Minggu, Pejaten Timur, Kec. Pasar Minggu, Kota Jakarta Selatan 12520', '06:00 - 21:30', true),
(100215, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Summitmas Tower', 'Summitmas Tower, Lantai Lower Ground, Jl. Jend. Sudirman No.52-53, Senayan Jakarta Selatan', '07:00 - 18:00', false),
(100216, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Tempo Pavilion 1', 'Tempo Pavilion 1, Lantai Ground Floor, Jl. H. R. Rasuna Said No.11 Kuningan Timur, Jakarta Selatan, 12950', '07:00 - 18:00', false),
(100217, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan Tempo Scan Tower', 'Tempo Scan Tower, Lantai Basement Jl. H. R. Rasuna Said No.Kav3-4 Setia Budi, Jakarta Selatan, 12950', '', false),
(100218, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan The Park Pejaten', 'The Park Pejaten, Jl. Warung Jati Barat No.39, RT.1/RW.5, Jati Padang, Ps. Minggu, Kota Jakarta Selatan, 12540', '09:00 - 21:30', false),
(100219, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan The Tower Jakarta', 'The Tower by Alam Sutera, Jl. Gatot Subroto No.27, RW.4, Karet Semanggi, Kecamatan Setiabudi, Kota Jakarta Selatan, Daerah Khusus Ibukota Jakarta 12930', '07:02 - 17:30', false),
(100220, 'Kopi Kenangan', 'Jakarta Selatan', 'Kopi Kenangan WTC Sudirman', 'World Trade Center 6, Lantai Ground, Jl. Jenderal Sudirman Kav. No.29 RT 8/23 Kuningan Karet Setiabudi Jakarta Selatan 12920.', '07:00 - 20:15', false),
(100221, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan AEON Mall Jakarta Garden City', 'AEON MALL Jakarta Garden City, Lantai 1, Jl. Jakarta Garden City, Cakung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta, 13910', '10:00 - 21:30', true),
(100222, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Alfamidi Penggilingan', 'Alfamidi Penggilingan, Jl. Raya Penggilingan, RT.13/RW.7, Cakung, East Jakarta City, Jakarta 13940', '07:00 - 22:30', false),
(100223, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ceger, Jakarta Timur', 'Ceger, Jakarta Timur, Jl. Raya Ceger No.65 E, RT.:002/RW:002/RW.1, Ceger, Kec. Cipayung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13840', '07:00 - 21:30', false),
(100224, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Cilangkap', 'Cilangkap, Jl. Raya Cilangkap No.10, RT.2/RW.1, Cilangkap, Kec. Cipayung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13870', '07:00 - 21:30', false),
(100225, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Gedong', 'Gedong, Jl. Raya Tengah No.2, RT.2/RW.3, Gedong, Kec. Ps. Rebo, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13760', '06:15 - 23:15', false),
(100226, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Grand Cakung Mall', 'Grand Cakung Mall, Ground Floor, Jl. Sri Sultan Hamengkubuwono IX KM.25, RW.1, Ujung Menteng, Kec. Cakung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13960', '09:00 - 20:00', true),
(100227, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Green Terrace Mall', 'Green Terrace Mall, Lt GF Jl. Pintu Utama 1, Ceger, Kec. Cipayung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13820', '10:00 - 21:30', true),
(100228, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan JKT Living Star', 'JKT Living Star, Jl. Lap. Tembak Cibubur No.10, RT.4/RW.4, Pekayon, Kec. Ps. Rebo, Kota Jakarta Timur, Jakarta 13710', '07:00 - 22:30', false),
(100229, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Jl. Raya Bogor Jakarta Timur (DT)', 'Jl. Raya Bogor Jakarta Timur (DT), Jalan Raya Bogor, RT. 2 / RW. 4, Kelurahan Pekayon, Kecamatan Pasar Rebo, RT 01/RW 01, Jakarta Timur, Daerah Khusus Ibukota Jakartarta 2 8, RT.1/RW.1, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13710', '00:01 - 23:19', true),
(100230, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Lippo Icon Cibubur', 'Mall Cibubur Junction, Jl. Jambore No.8, RT.8/RW.7, Cibubur, Kec. Ciracas, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13720', '10:00 - 21:30', false),
(100231, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Lippo Plaza KJI', 'Lippo Plaza Kramat Jati, Ground Floor, Jl. Raya Bogor KM.19, RT.14/RW.6, Kramat Jati, Jakarta Timur, 13510', '10:00 - 21:30', true),
(100232, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Mall @BASSURA CITY', 'Mall @Basura, Lantai GF, Jl. Basuki Rahmat No.1A, Cipinang Besar Selatan, Kota Jakarta Timur, 13410', '10:00 - 21:30', true),
(100233, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Mall Cipinang Indah', 'Mal Cipinang Indah, Lower Ground no.7, Jl. Raya Kalimalang No.kav. 88, RT.18/RW.3, Pd. Bambu, Kec. Duren Sawit, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13420', '10:00 - 21:30', true),
(100234, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Mall Graha Cijantung', 'Mall Graha Cijantung, GF, Jl. Pendidikan I No. 1, RT.1/RW.4, Cijantung, Pasar Rebo, Jakarta Timur - 13770', '10:00 - 20:30', true),
(100235, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Naga Swalayan Ciracas', 'Naga Swalayan Ciracas, Jl. Raya Bogor km26 No.6, RT.3/RW.7, kel.Ciracas, Kec. Ciracas, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13740', '07:00 - 21:30', false),
(100236, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Pusat Grosir Cililitan', 'Pusat Grosir Cililitan, Lantai Lower Ground, Jl. Dewi Sartika, Cililitan, Kramatjati, Kota Jakarta Timur, 13640', '09:30 - 20:30', false),
(100237, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Pusdiklat Depnaker', 'Pusdiklat Depnaker, Jl. Pusdiklat Depnaker No.30, RT.9/RW.6, Pinang Ranti, Kec. Makasar, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13570', '07:00 - 21:30', false),
(100238, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Rest Area KM 10A Jagorawi', 'Rest Area KM 10A Jagorawi, Rest Area KM 10A Cibubur, Tol Jagorawi KM 10,5 Cibubur, Kec. Cipayung, Kota Jakarta Timur, DKI Jakarta 13720', '06:00 - 21:30', false),
(100239, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan RS Harapan Bunda', 'RS Harapan Bunda, Jalan Raya Jakarta - Bogor No.KM 22 No.44, RT.8/RW.2, Rambutan, Kec. Ciracas, Kota Jakarta Timur, DKI Jakarta 13830', '06:30 - 21:30', false),
(100240, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan RS. Polri', 'RS. Polri, Jl. Raya Bogor No.5, RT.1/RW.5, Kramat Jati, Kec. Kramat jati, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13510', '00:01 - 23:19', false),
(100241, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Arundina Cibubur', 'Ruko Arundina Cibubur, Komplek Ruko Cibubur Indah Jl. Lapangan Tembak, Cibubur, East Jakarta, RT.2/RW.11, Cibubur, Ciracas, East Jakarta City, Jakarta 13720', '07:00 - 21:15', false),
(100242, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Cipayung', 'Ruko Cipayung, Jalan raya binamarga no.6 kelurahan cipayung kecamatan cipayung, jakarta timur 13840', '00:01 - 23:19', false),
(100243, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Cleon Park Cakung', 'Ruko Cleon Park Cakung, Jl. Jakarta Garden City Boulevard No 51, Cakung Timur, Kec. Cakung, Jakarta Timur 13910', '07:00 - 21:05', false),
(100244, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Condet Jakarta Timur', 'Ruko Condet Jakarta Timur, Jl. Raya Condet No. 17, RT 3 / RW 4, Batu Ampar, Kec. Kramat jati, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13520', '00:01 - 23:19', false),
(100245, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Dewi Sartika', 'Ruko Dewi Sartika, Jl. Dewi Sartika No.292B, Cawang, Kec. Kramat jati, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13630', '07:00 - 21:20', false),
(100246, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Hasan', 'Ruko Hasan, Jl. H. Hasan No.2-34, RT.2/RW.2, Baru, Kec. Ps. Rebo, Kota Jakarta Timur', '07:00 - 23:05', false),
(100247, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Jambore Cibubur', 'Ruko Jambore Cibubur, Jl. Jambore KO Bukit Permai T1/12 A Rt.007/Rw.011 Kel. Cibubur, Kec. Ciracas, Jakarta Timur, Daerah Khusus Ibukota Jakarta 13720', '06:00 - 23:00', false),
(100248, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Kalisari', 'Ruko Kalisari, Jl. Kalisari Raya Blok Mandiri No.58, RT.10/RW.1, Kalisari, Kec. Ps. Rebo, Kota Jakarta Timur,Jakarta 13790', '00:01 - 23:19', false),
(100249, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Kelapa Dua Wetan', 'Ruko Kelapa Dua Wetan, Raya No Ciracas, Jl. Klp. Dua Wetan V No.3, RT.8/RW.1, Klp. Dua Wetan, Kec. Ciracas, Kota Jakarta Timur', '00:05 - 23:15', false),
(100250, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Lubang Buaya', 'Ruko Lubang Buaya, Jl. Raya Pd. Gede No.3, RT.6/RW.8, Lubang Buaya, Kec. Cipayung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13810', '06:00 - 23:19', false),
(100251, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Malaka Sari', 'Ruko Malaka Sari, Jl. Teratai Putih Raya Rt 01/01, Malaka Jaya, Kec. Duren Sawit, Kota Jakarta Timur, DKI Jakarta 13460', '07:00 - 21:30', false),
(100252, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Matraman Jakarta Timur', 'Ruko Matraman Jakarta Timur, Jl. Matraman Raya No. 212 Unit C - D, RT 4 / RW 3, Bali Mester, Kec. Jatinegara, Jakarta Timur 13320', '00:15 - 23:00', false),
(100253, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Metland Cakung', 'Ruko Metland Cakung, Ruko Maison De Wisteria Metland, Blok Collins 1-7, RT 1 / RW 2, Ujung Menteng, Cakung, Jakarta Timur 13960', '07:00 - 23:19', false),
(100254, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Otista', 'Ruko Otista, Jl. Otto Iskandardinata No.64c, RT.1/RW.4, Bidara Cina, Kecamatan Jatinegara, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13330', '07:00 - 22:15', false),
(100255, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Pahlawan Revolusi Jakarta Timur', 'Ruko Pahlawan Revolusi Jakarta Timur, Jl. Pahlawan Revolusi Nomor 41 RT 004 / RW 08, Kelurahan Klender, Kec. Duren Sawit, Jakarta Timur 13470', '00:10 - 23:05', false),
(100256, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Pasar Rebo', 'Ruko Pasar Rebo, Jl. TB. Simatupang, Gedong, Kec. Pasar Rebo, Jakarta Timur, DKI Jakarta 13760', '00:01 - 23:19', false),
(100257, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Penggilingan Jakarta Timur', 'Ruko Penggilingan Jakarta Timur, Jl. Raya Penggilingan, RT.10/RW.6, Penggilingan, Kec. Cakung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13940', '00:01 - 23:29', false),
(100258, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Persahabatan Jakarta Timur', 'Ruko Persahabatan Jakarta Timur, Jl. Persahabatan Raya No. 1, RT.1 / RW.18, Pisangan Timur, Kec. Pulo Gadung, Jakarta Timur 13240', '00:01 - 23:19', false),
(100259, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Pisangan', 'Ruko Pisangan, Jalan Pisangan Lama III No.2A RT002 RW007, Pisangan Timur, Kec. Pulo Gadung, Jakarta Timur 13230', '07:00 - 23:19', false),
(100260, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Pondok Bambu (FCK)', 'Ruko Pondok Bambu, Jl. Pahlawan Revolusi No.18, RT.8/RW.9, Pd. Bambu, Kec. Duren Sawit, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13430', '00:01 - 23:19', false),
(100261, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Pondok Kelapa', 'Ruko Pondok Kelapa, Jl Pondok Kelapa Raya, Pondok Kelapa, Kec. Duren Sawit, Jakarta Timur, DKI Jakarta 13450', '07:00 - 21:30', false),
(100262, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Pulogadung Trade Center (PTC)', 'Ruko Pulogadung Trade Center (PTC), Blok I No.11, Jl.Raya Bekasi KM 21, Rawa Terate, Cakung, Jakarta Timur', '07:00 - 21:00', false),
(100263, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Rawamangun (Jl. Paus)', 'Jl. Paus No. 8C, RT 001 RW 007, Rawamangun, Kec. Pulo Gadung, Kota Jakarta Timur, Daerah Khusus Ibu Kota Jakarta 13220', '00:01 - 23:19', false),
(100264, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Sedayu City', 'Ruko Sedayu City, Jl. Sedayu City Boulevard Raya Blok B Unit SCBRB/033, Cakung Barat, Kec. Cakung, Jakarta Timur 13910', '07:00 - 23:00', false),
(100265, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Tanah Merdeka', 'Ruko Tanah Merdeka, Jl. Tanah Merdeka Selatan No.3, RT.3/RW.4, Rambutan, Kec. Ciracas, Kota Jakarta Timur, Jakarta 13830', '07:00 - 23:00', false),
(100266, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Ruko Taruna Pulogadung', 'Ruko Taruna Pulogadung, Jl. Taruna, RT.14/RW.3, Jati, Kec. Pulo Gadung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13224', '08:00 - 23:00', false),
(100267, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Shell Cipinang', 'Shell Cipinang, Jl. Bekasi Tim. Raya No.154, RT.8/RW.13, Cipinang Besar Utara, Kecamatan Jatinegara, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13410', '09:00 - 20:30', false),
(100268, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU DODO (Raya Condet)', 'SPBU DODO 34-13502 Raya Condet, Jl. Raya Condet No.9, RT.1/RW.3, Batu Ampar, Kec. Kramat jati, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13520', '07:00 - 21:15', false),
(100269, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU DODO Pertamina (Raden Inten)', 'SPBU Raden Inten DODO 34-13409 (Container), Jl. Raden Inten II No.17, RT.7/RW.10, Duren Sawit, Kec. Duren Sawit, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13440', '09:00 - 21:15', false),
(100270, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina (Gandaria Pasar Rebo)', 'SPBU Pertamina 31.137.01 Gandaria Pasar Rebo, Jl. Raya Bogor KM.28, Pekayon, Pasar Rebo 13710', '07:00 - 21:30', false),
(100271, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina (Kalimalang Duren Sawit)', 'SPBU Pertamina 31.134.02 Kalimalang Duren Sawit, Jl.Raya Kalimalang RT 1/7 Duret Sawit Jakarta Timur 13440', '07:00 - 21:30', false),
(100272, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina (Pulo Gebang)', 'SPBU Pertamina 34-13907 Pulo Gebang (Container), Jl. Raya pulogebang blok nangka rt. 10/06 Jakarta Timur', '07:00 - 21:00', false),
(100273, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina (Radjiman Cakung)', 'SPBU Pertamina 34.139.09 Radjiman Cakung (Container), Jl. Dr. KRT Radjiman Widyodiningrat No.25, RT.3/RW.7, Jatinegara, Kec. Cakung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13930', '08:00 - 21:30', false),
(100274, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina (Ujung Menteng)', 'SPBU Pertamina (Ujung Menteng), SPBU Pertamina 34-13908, Jl Raya Bekasi Rt.05/02, Ujung Menteng, Kec. Cakung, Kota Jakarta Timur, DKI Jakarta 17132', '07:00 - 21:30', false),
(100275, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina 34-134.15 Pondok Kopi', 'SPBU Pertamina 34-134.15 Pondok Kopi, Jl. Jend. R.S. Soekanto, RT.4/RW.2, Pd. Kopi, Kec. Duren Sawit, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13460', '07:00 - 21:30', false),
(100276, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina 34.132.05 Perintis Kemerdekaan Jakarta Timur', 'SPBU Pertamina 34.132.05 Perintis Kemerdekaan Jakarta Timur, Jl. Perintis Kemerdekaan No.50, Kayu Putih, Kec. Pulo Gadung, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13210', '06:30 - 23:19', false),
(100277, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan SPBU Pertamina DODO (Kp. Rambutan)', 'SPBU Pertamina DODO Kampung Rambutan, 34.138.06, Jl. TB Simatupang No. 27, Rambutan, Ciracas, Jakarta 13830', '00:01 - 23:19', false),
(100278, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Stasiun KCJB Halim', 'Stasiun KCJB Halim, Jalan Tol Jakarta – Cikampek KM 0+800 RT. 14/RW. 15, Halim Perdana Kusuma, Makasar, Jakarta Timur 13610', '06:00 - 21:00', true),
(100279, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Tamini Square', 'Tamini Square, Ground Floor, Jl. Taman Mini I No. 1, RT.3/RW.2, Pinang Ranti, Makasar, Jakarta Timur - 13560', '09:00 - 20:30', true),
(100280, 'Kopi Kenangan', 'Jakarta Timur', 'Kopi Kenangan Utan Kayu (Container)', 'Utan Kayu (Container), Jl. Utan Kayu Raya No.24, RT.6/RW.5, Utan Kayu Utara, Kec. Matraman, Kota Jakarta Timur, Daerah Khusus Ibukota Jakarta 13120, Indonesia', '00:01 - 23:19', false),
(100281, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Baywalk Mall Pluit', 'Baywalk, Lantai 2, Jl. Pluit Karang Ayu 1, Penjaringan, Jakarta Utara, 14450', '10:00 - 21:05', true),
(100282, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Boulevard Golf Island English 1 PIK', 'Boulevard Golf Island E1 PIK, English 1 PIK. Jl.Boulevard Ruko Golf Island Blok L no.65-66, Daerah Khusus Ibukota Jakarta 14460', '07:00 - 21:00', false),
(100283, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Cemara Angin Jakarta Utara', 'Cemara Angin Jakarta Utara, Jl. Cemara Angin No.Blok AA/33, RT.4/RW.6, Rawabadak Utara, Kec. Koja, Jkt Utara, Daerah Khusus Ibukota Jakarta 14230', '07:00 - 23:19', false),
(100284, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Cilincing Landak Jakarta Utara', 'Cilincing Landak Jakarta Utara, Jl. Sungai Landak No.15, RT.10/RW.8, Cilincing, Kec. Cilincing, Jkt Utara, Daerah Khusus Ibukota Jakarta 14120', '00:01 - 23:19', false),
(100285, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Emporium Pluit', 'Emporium Pluit, Lantai 4, FC-32 Jl. Pluit Putra Kencana, RT 23/RW 8, Penjaringan, Penjaringan, Jakarta Utara - 14440', '10:00 - 21:30', false),
(100286, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Enggano', 'Enggano, Jl. Enggano No. 28, RT.005/RW.07, Kec. Tanjung Priok, Jakarta Utara 14310', '00:01 - 23:19', false),
(100287, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Food Centrum Sunter', 'Food Centrum, Lantai 1, Ruko Puri Mutiara, Jl. Griya Utama Blok BA-BB-BC, Tj. Priok', '10:00 - 20:00', false),
(100288, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Grapari Telkomsel Mall Kelapa Gading 3', 'Grapari Telkomsel Mall Kelapa Gading 3, MKG 3, RT.13/RW.18, East Kelapa Gading, Kelapa Gading, North Jakarta City, Jakarta 14240', '10:00 - 21:30', true),
(100289, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Kenangan Signature Mall of Indonesia', 'Mall of Indonesia, Lobby 8, Jl. Boulevard Bar. Raya No.12, RT.18/RW.19, Kelapa Gading Barat, Kec. Kelapa Gading, Jakarta Utara, Daerah Khusus Ibukota Jakarta 14240', '', true),
(100290, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Mall Artha Gading', 'Mall Artha Gading, Ground Floor, Jl. Artha Gading Selatan No. 1, Kelapa Gading, RT.18/RW.8, Kec. Kelapa Gading, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14240', '09:30 - 21:30', true),
(100291, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Mall Kelapa Gading 3', 'Mall Kelapa Gading 3, Lantai Ground Floor, Jl. Bulevar Kelapa Gading, Klp. Gading, Jakarta Utara, 14240', '09:00 - 22:00', true),
(100292, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Mangga Dua Square', 'Mangga Dua Square, Jl. Gn. Sahari No.1, RT.11/RW.6, Ancol, Kec. Pademangan, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14420', '08:00 - 20:30', true),
(100293, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Pasar Jaya Teluk Gong 2', 'Pasar Jaya Teluk Gong 2, Jl. Teluk Gong Raya No.16, RT.10/RW.7, Pejagalan, Kec. Penjaringan, Kota Jakarta Utara, Daerah Khusus Ibukota Jakarta 14450', '00:01 - 23:19', false),
(100294, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Pasar Pagi Mangga Dua', 'Pasar Pagi Mangga Dua, Pasar Pagi Mangga Dua Lt. Dasar L-003 Rt.011/005 Ancol, Kc. Pademangan, Jakarta Utara, DKI Jakarta 14430', '08:00 - 20:30', false),
(100295, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Pluit Village', 'Pluit Village, GF Floor, Jl. Pluit Karang Ayu Barat, RT.15/RW.4, Pluit, Penjaringan, Jakarta Utara, 14450', '10:00 - 21:30', false),
(100296, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Agung Sunter', 'Ruko Danau Agung Sunter, Jl. Danau Agung 2 No.20B Blok D6, RT.20/RW.10, Sunter Agung, Kec. Tj. Priok, Jkt Utara, Daerah Khusus Ibukota Jakarta 14350', '07:00 - 22:30', false),
(100297, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Boulevard Kelapa Gading', 'Ruko Boulevard Kelapa Gading, Jl Boulevard Raya Blok LA4 No 20-21, Kelapa Gading – Jakarta Utara', '00:01 - 23:19', false),
(100298, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Danau Sunter Utara', 'Ruko Danau Sunter Utara, Jalan Danau Sunter Utara, RT.8/RW.15, Sunter Agung, Kec. Tj. Priok, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14350', '07:00 - 22:00', false),
(100299, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Elang Laut', 'Ruko Elang Laut, Jl. Boulevard Raya No. 37, PIK, Jakarta Utara', '06:00 - 22:00', false),
(100300, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Gedong Panjang Jakarta Utara', 'Ruko Gedong Panjang Jakarta Utara, Jl. Gedong Panjang No.46, KLM, Penjaringan, Kecamatan Penjaringan, Jkt Utara, Daerah Khusus Ibukota Jakarta 14440', '00:01 - 23:19', false),
(100301, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Green Lake Sunter', 'Ruko Green Lake Sunter, Jl. Danau Sunter Selatan RT 15/16 Sunter Agung, Tanjung Priok Jakarta Utara', '07:00 - 21:30', false),
(100302, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Jalan Bugis Jakarta Utara', 'Ruko Jalan Bugis Jakarta Utara, Jl. Bugis No.76, RT.12/RW.6, Kb. Bawang, Kec. Tj. Priok, Jkt Utara, Daerah Khusus Ibukota Jakarta 14320', '00:15 - 23:10', false),
(100303, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Kebantenan', 'Ruko Kebantenan, Jl. Kebantenan I No.85, RT.3/RW.8, Semper Timur, Kec. Cilincing, Jakarta Utara, Daerah Khusus Ibukota Jakarta 14130', '07:00 - 23:15', false),
(100304, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Kelapa Dua Cilincing', 'Ruko Kelapa Dua Cilincing, Jl. Klp. Dua No.33, Cilincing, Kec. Cilincing, Jkt Utara, Daerah Khusus Ibukota Jakarta 14120', '07:00 - 23:19', false),
(100305, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Kelapa Gading Boulevard Timur', 'Ruko Kelapa Gading Boulevard Timur, Graha Parkview, Jl. Boulevard Timur No.1 Blok ZD, RT.12/RW.10, Pegangsaan Dua, Kec. Klp. Gading, Jkt Utara, Daerah Khusus Ibukota Jakarta 14240', '06:00 - 22:30', false),
(100306, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Kramat Jaya Koja', 'Ruko Kramat Jaya Koja, Jl. Lagter GG 1 no. 2A RT.003/RW.001, Kel. Lagoa, Kec. Koja, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14270', '00:01 - 23:19', false),
(100307, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Lagoa', 'Ruko Lagoa, Jl. Menteng, RT.1/RW.9, Lagoa, Kec. Koja, Jkt Utara, Daerah Khusus Ibukota Jakarta 14270', '07:00 - 23:19', false),
(100308, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko MOI', 'Ruko MOI, Ruko Italian walk Blok J11, MOI, Kelapa Gading, Jakarta Utara 14350', '07:00 - 20:30', false),
(100309, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Muara Karang', 'Ruko Muara Karang, Blok A8 Utara, Jl. Muara Karang Raya No.15, RT.13/RW.17, Pluit, Penjarigan, Jakarta Utara', '00:01 - 23:19', false),
(100310, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Muncang Jakarta Utara', 'Ruko Muncang Jakarta Utara, Jl. Muncang No.53, RT.9/RW.12, Lagoa, Kec. Koja, Jkt Utara, Daerah Khusus Ibukota Jakarta 14270', '00:01 - 23:19', false),
(100311, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Pademangan Jakarta Utara', 'Ruko Pademangan Jakarta Utara, Jl. Pademangan 1 No.4 29b, RT.2/RW.6, Kel. Pademangan Timur, Kec. Pademangan, North Jakarta City, Jakarta 14410', '07:00 - 21:30', false),
(100312, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko PIK', 'Ruko PIK, Ruko Crown Golf Blok A No. 56, Kamal Muara, Penjaringan, Jakarta Utara - 14470', '07:00 - 20:30', false),
(100313, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Ruko Taman Sunter Indah', 'Ruko Taman Sunter Indah, Jl. Taman Sunter Indah No.2 blok HJ2, Sunter Jaya, Kec. Tj. Priok, Jakarta, Daerah Khusus Ibukota Jakarta 14360', '07:00 - 22:30', false),
(100314, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Shell Semper Koja', 'Shell Semper Koja (Container), Pintu Masuk, Jl. Plumpang Semper No.16, RT.1/RW.4, Tugu Utara, Kec. Koja, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14260', '07:00 - 21:00', false),
(100315, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan SPBU Artha Gading', 'SPBU Artha Gading, Jalan Bulevard Artha Gading BI A2 West Kelapa Gading, RT.18/RW.RT.18, RW.8, Kec. Klp. Gading, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14240', '00:10 - 22:00', false),
(100316, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan SPBU Pertamina (Gedong Panjang)', 'SPBU Pertamina 34.144.14 Gedong Panjang (Container), Jl. Gedong Panjang No.1, RT.1/RW.5, Penjaringan, Kec.Penjaringan, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14440', '07:00 - 21:30', false),
(100317, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan SPBU Pertamina (Kamal Muara)', 'SPBU Pertamina Kamal Muara. JKT Jln. Kapuk Kamal Raya No.15 RT.1/RW.3 Kamal Muara Penjaringan, Kota Jakarta Utara 14470.', '07:00 - 20:00', false),
(100318, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan SPBU Pertamina (Tongkol)', 'SPBU Pertamina 34-14304 Tongkol (Container), Jl. Tongkol Kebon Bawang,Tanjung Priok, RT.6/RW.8, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14310', '07:00 - 22:15', false),
(100319, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan SPBU Sunter Kemayoran', 'SPBU Sunter Kemayoran, 45, Jl. Sunter Kemayoran No.45, RW.9, Sunter Jaya, Kec. Tj. Priok, Jkt Utara, Daerah Khusus Ibukota Jakarta 14350', '00:01 - 23:19', false),
(100320, 'Kopi Kenangan', 'Jakarta Utara', 'Kopi Kenangan Warakas Jakarta Utara', 'Warakas Jakarta Utara, VVMG+5WQ, Jl. Warakas III Gg. 6, RT.7/RW.1, Warakas, Kec. Tj. Priok, Kota Jkt Utara, Daerah Khusus Ibukota Jakarta 14370', '00:01 - 23:19', false),
(400001, 'Janji Jiwa', 'Jakarta Selatan', 'Janji Jiwa Kemang', 'Jl. Kemang Raya', '08:00 - 22:00', false),
(400002, 'Janji Jiwa', 'Depok', 'Janji Jiwa Margonda', 'Jl. Margonda Raya', '08:00 - 22:00', false),
(400003, 'Janji Jiwa', 'Bandung', 'Janji Jiwa Dago', 'Jl. Ir. H. Juanda', '08:00 - 22:00', false),
(400004, 'CHAGEE', 'Jakarta Selatan', 'CHAGEE Pondok Indah Mall', 'PIM 2 Lt. 1', '10:00 - 22:00', true),
(400005, 'CHAGEE', 'Jakarta Utara', 'CHAGEE Mall Kelapa Gading', 'MKG 3 Lt. GF', '10:00 - 22:00', true),
(400006, 'CHAGEE', 'Bekasi', 'CHAGEE Summarecon Bekasi', 'Summarecon Mall Bekasi', '10:00 - 22:00', true),
(400007, 'Chatime', 'Jakarta Barat', 'Chatime Central Park', 'Central Park Mall LG', '10:00 - 22:00', false),
(400008, 'Chatime', 'Jakarta Selatan', 'Chatime Kota Kasablanka', 'Kokas Lt. LG', '10:00 - 22:00', false),
(400009, 'Chatime', 'Bandung', 'Chatime Paris Van Java', 'PVJ Lt. GF', '10:00 - 22:00', false),
(400010, 'Starbucks', 'Jakarta Pusat', 'Starbucks Sarinah', 'Gedung Sarinah, Jl. MH Thamrin', '07:00 - 22:00', true),
(400011, 'Starbucks', 'Jakarta Selatan', 'Starbucks Kemang Village', 'Kemang Village', '08:00 - 22:00', true),
(400012, 'Starbucks', 'Surabaya', 'Starbucks Tunjungan Plaza', 'TP 3 Lt. 1', '10:00 - 22:00', true),
(400013, 'CGV Cinemas', 'Jakarta Pusat', 'CGV Cinemas Grand Indonesia', 'Grand Indonesia East Mall Lt. 8', '10:00 - 23:00', false),
(400014, 'CGV Cinemas', 'Jakarta Selatan', 'CGV Cinemas Pacific Place', 'Pacific Place Lt. 6', '10:00 - 23:00', false),
(400015, 'CGV Cinemas', 'Bandung', 'CGV Cinemas Paris Van Java', 'PVJ Lt. 3', '10:00 - 23:00', false),
(400016, 'Cinepolis', 'Jakarta Selatan', 'Cinépolis Plaza Semanggi', 'Plaza Semanggi Lt. 11', '10:00 - 23:00', false),
(400017, 'Cinepolis', 'Jakarta Barat', 'Cinépolis Lippo Mall Puri', 'Lippo Mall Puri Lt. 3', '10:00 - 23:00', false),
(400018, 'Cinema XXI', 'Jakarta Pusat', 'Cinema XXI Plaza Senayan', 'Plaza Senayan Lt. 5', '10:00 - 23:00', false),
(400019, 'Cinema XXI', 'Jakarta Selatan', 'Cinema XXI Kota Kasablanka', 'Kokas Lt. 3', '10:00 - 23:00', false),
(400020, 'Cinema XXI', 'Bandung', 'Cinema XXI Ciwalk', 'Cihampelas Walk', '10:00 - 23:00', false),
(400021, 'Cinema XXI', 'Surabaya', 'Cinema XXI Tunjungan Plaza', 'TP 4 Lt. 5', '10:00 - 23:00', false)
on conflict (id) do nothing;

commit;
