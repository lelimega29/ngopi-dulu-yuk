-- =====================================================================
--  UPDATE: pilihan outlet dari daftar (brand → kota → outlet)
--  Jalankan SEKALI di Supabase Dashboard → SQL Editor → New query → Run.
--  Aman dijalankan ulang. Tidak menghapus data apa pun.
-- =====================================================================

-- 1) Kolom kota untuk tabel outlets
alter table public.outlets add column if not exists city text;
create index if not exists outlets_brand_city_idx on public.outlets (brand, city);

-- 2) Isi kota untuk 18 outlet contoh bawaan (id 1–25)
update public.outlets o set city = v.city from (values
  (1, 'Jakarta Selatan'), (2, 'Jakarta Pusat'), (3, 'Depok'), (4, 'Bandung'), (5, 'Surabaya'),
  (6, 'Yogyakarta'), (7, 'Tangerang Selatan'), (8, 'Denpasar'),
  (11, 'Jakarta Selatan'), (12, 'Bekasi'), (13, 'Bandung'), (14, 'Surabaya'), (15, 'Makassar'),
  (21, 'Jakarta Selatan'), (22, 'Jakarta Pusat'), (23, 'Bandung'), (24, 'Surabaya'), (25, 'Medan')
) as v(id, city) where o.id = v.id and o.city is null;

-- (Opsional) Hapus 18 outlet contoh setelah daftar outlet asli di-import:
-- delete from public.outlets where id between 1 and 25;

-- 3) Pesanan kembali memakai outlet dari daftar (+ biaya Outlet Mahal)
-- Buat pesanan. SEMUA harga/diskon dihitung ulang di server.
-- p_order: { brand, outlet_id, method: 'Pickup'|'Ojol'|'Tim', address, pickup, name, phone,
--            use_points: bool, use_share: bool,
--            items: [{ product_id, size, temp, ice, sugar, note, slots }] }
create or replace function public.place_order(p_order jsonb, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
    -- ===== KONFIGURASI BIAYA (samakan dengan CONFIG di data.js) =====
    c_fee_item int := 500;  c_fee_paket int := 750;
    c_ojol int := 17000;    c_tim int := 8000;
    c_premium int := 2000;  c_large int := 7000;  c_share int := 2000;
    -- ===============================================================
    acc text := public._session_phone(p_token);
    ph text := public._norm_phone(p_order->>'phone');
    v_brand text := p_order->>'brand';
    v_method text := coalesce(p_order->>'method', 'Pickup');
    o record; p record; it jsonb;
    items_out jsonb := '[]'::jsonb;
    v_sub int := 0; v_jasdor int := 0; v_deliv int := 0; price int;
    has_share boolean := false; stats jsonb; n_done int; v_spend int;
    v_loy int := 0; v_share int := 0; v_pts int := 0; rest int; v_total int; v_cb int; rate numeric;
    v_code text; cust record;
begin
    if coalesce(trim(p_order->>'name'), '') = '' then raise exception 'Nama wajib diisi'; end if;
    if length(ph) < 10 then raise exception 'Nomor HP tidak valid'; end if;
    if v_method not in ('Pickup', 'Ojol', 'Tim') then raise exception 'Metode pesanan tidak valid'; end if;
    if v_method <> 'Pickup' and coalesce(trim(p_order->>'address'), '') = '' then raise exception 'Alamat pengiriman wajib diisi'; end if;
    select * into o from public.outlets where id = (p_order->>'outlet_id')::bigint and brand = v_brand;
    if not found then raise exception 'Outlet tidak ditemukan'; end if;
    if jsonb_array_length(coalesce(p_order->'items', '[]'::jsonb)) = 0 then raise exception 'Keranjang kosong'; end if;
    if jsonb_array_length(p_order->'items') > 50 then raise exception 'Terlalu banyak item'; end if;

    for it in select * from jsonb_array_elements(p_order->'items') loop
        select * into p from public.products where id = (it->>'product_id')::bigint and brand = v_brand;
        if not found then raise exception 'Menu tidak ditemukan'; end if;
        if not p.available then raise exception 'Menu "%" sedang habis', p.name; end if;
        price := p.price + case when o.premium then c_premium else 0 end
                         + case when p.bundle is null and it->>'size' = 'Large' then c_large else 0 end;
        v_sub := v_sub + price;
        v_jasdor := v_jasdor + case when p.category = 'Paket Hemat' then c_fee_paket else c_fee_item end;
        has_share := has_share or p.shareable;
        items_out := items_out || jsonb_build_object(
            'product_id', p.id, 'name', p.name, 'category', p.category, 'price', price,
            'size', it->>'size', 'temp', it->>'temp', 'ice', it->>'ice', 'sugar', it->>'sugar',
            'note', left(it->>'note', 200), 'slots', it->'slots', 'detail', left(it->>'detail', 400));
    end loop;

    v_deliv := case v_method when 'Ojol' then c_ojol when 'Tim' then c_tim else 0 end;
    rest := v_sub + v_jasdor + v_deliv;

    stats := public._phone_stats(ph);
    n_done := (stats->>'completed')::int; v_spend := (stats->>'spend')::int;
    v_loy := least(rest, case when n_done >= 50 then 600 when n_done >= 30 then 400 when n_done >= 15 then 200 else 0 end);
    rest := rest - v_loy;

    if acc is not null then
        select * into cust from public.customers where phone = acc;
        if coalesce((p_order->>'use_share')::boolean, false) and has_share and not cust.share_used
           and exists (select 1 from public.share_claims where phone = acc and status = 'Menunggu Order') then
            v_share := least(rest, c_share); rest := rest - v_share;
        end if;
        if coalesce((p_order->>'use_points')::boolean, false) then
            v_pts := least(rest, public._active_points(acc)); rest := rest - v_pts;
        end if;
    end if;
    v_total := rest;

    rate := case when v_spend >= 500000 then 0.05 when v_spend >= 300000 then 0.03 when v_spend >= 150000 then 0.01 else 0 end;
    v_cb := floor(v_sub * rate);

    loop
        v_code := 'NDY-' || upper(substr(md5(random()::text), 1, 6));
        exit when not exists (select 1 from public.orders where code = v_code);
    end loop;

    insert into public.orders (code, customer_name, customer_phone, account_phone, brand, outlet_id, outlet_name, method, address, pickup,
                               items, subtotal, jasdor, delivery, loyalty_disc, share_disc, point_disc, total, cashback)
    values (v_code, left(trim(p_order->>'name'), 60), ph, acc, v_brand, o.id, o.name, v_method, left(p_order->>'address', 300), left(p_order->>'pickup', 30),
            items_out, v_sub, v_jasdor, v_deliv, v_loy, v_share, v_pts, v_total, v_cb);

    if v_pts > 0 then perform public._spend_points(acc, v_pts, 'Dipakai untuk order ' || v_code); end if;
    if v_share > 0 then
        update public.customers set share_used = true where phone = acc;
        update public.share_claims set status = 'Terverifikasi', order_code = v_code where phone = acc and status = 'Menunggu Order';
    end if;

    return jsonb_build_object('code', v_code, 'outlet_name', o.name, 'items', items_out,
        'subtotal', v_sub, 'jasdor', v_jasdor, 'delivery', v_deliv, 'loyalty_disc', v_loy, 'loyalty_count', n_done,
        'share_disc', v_share, 'point_disc', v_pts, 'total', v_total, 'cashback', v_cb, 'cashback_rate', rate);
end $$;

grant execute on function public.place_order(jsonb, uuid) to anon, authenticated;
