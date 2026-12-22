-- =====================================================================
--  ADMIN EDITOR: kelola menu (tambah/ubah/hapus + upload foto) dan jam buka outlet
--  Jalankan SEKALI di Supabase → SQL Editor → New query → tempel → Run.
--  Aman dijalankan ulang.
-- =====================================================================

-- 1) Nomor id otomatis untuk menu baru yang ditambahkan dari Admin Panel
create sequence if not exists public.products_id_seq start with 500001;
alter table public.products alter column id set default nextval('public.products_id_seq');
alter table public.products add column if not exists normal_price integer;

-- 2) Tempat penyimpanan foto menu (Supabase Storage, bucket publik "menu")
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('menu', 'menu', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Hanya admin yang boleh upload/ubah/hapus foto. Semua orang boleh melihat (bucket publik).
drop policy if exists "menu admin insert" on storage.objects;
create policy "menu admin insert" on storage.objects for insert to authenticated
    with check (bucket_id = 'menu' and public.is_admin());
drop policy if exists "menu admin update" on storage.objects;
create policy "menu admin update" on storage.objects for update to authenticated
    using (bucket_id = 'menu' and public.is_admin()) with check (bucket_id = 'menu' and public.is_admin());
drop policy if exists "menu admin delete" on storage.objects;
create policy "menu admin delete" on storage.objects for delete to authenticated
    using (bucket_id = 'menu' and public.is_admin());

-- Cek: harus muncul 1 baris bucket "menu"
select id, public, file_size_limit from storage.buckets where id = 'menu';
