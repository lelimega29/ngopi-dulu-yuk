// Penyimpanan pesanan. Supabase bila diisi di /data.js; mode coba (?coba=1) menyimpan di browser ini saja.
(function () {
    'use strict';
    const q = new URLSearchParams(location.search);
    if (q.has('coba')) sessionStorage.setItem('pf_coba', q.get('coba') === '0' ? '' : '1');
    const coba = !CONFIG.supabaseUrl || !!sessionStorage.getItem('pf_coba');
    const gabung = v => ({ ...PF.bawaan, ...(v || {}) });
    const harga = (s, w, h) => { const t = [...s.tier].sort((a, b) => a.maks_cm2 - b.maks_cm2).find(t => t.maks_cm2 * 100 >= w * h); return t ? t.harga : null; };
    function hitung(s, items) {
        const r = items.map(i => { const p = harga(s, i.w, i.h); return { w: i.w, h: i.h, n: i.n, harga: p, subtotal: p * i.n }; });
        return { items: r, edit: s.biaya_edit, total: r.reduce((a, i) => a + i.subtotal, s.biaya_edit), lengkap: r.every(i => i.harga !== null) };
    }

    let S;
    if (!coba) {
        const sb = supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey), F = () => sb.storage.from('pasfoto');
        const ok = ({ data, error }) => {
            if (error) {
                const m = error.message || '';
                throw new Error(/schema cache|does not exist|Could not find/i.test(m) ? 'Layanan pasfoto belum diaktifkan di database.' : /fetch|network|load failed/i.test(m) ? 'Koneksi internet terputus. Coba lagi.' : m);
            }
            return data;
        };
        const rpc = async (f, a) => ok(await sb.rpc(f, a));
        S = {
            async pengaturan() { const d = ok(await sb.from('settings').select('value').eq('key', 'pasfoto').maybeSingle()); return { ...gabung(d && d.value), aktif: !!d }; },
            pesan: p => rpc('pasfoto_pesan', { p }),
            async unggah(token, berkas, lapor) {
                const n = Object.keys(berkas); let i = 0;
                for (const k of n) {
                    const { error } = await F().upload(token + '/' + k, berkas[k], { contentType: 'image/jpeg' });
                    if (error && !/already exists|duplicate/i.test(error.message)) throw new Error('Unggah foto gagal. Periksa internet lalu coba lagi.');
                    lapor && lapor(++i / n.length);
                }
            },
            fotoSelesai: t => rpc('pasfoto_foto_selesai', { p_token: t }),
            lacak: t => rpc('pasfoto_lacak', { p_token: t }),
            sudahBayar: t => rpc('pasfoto_sudah_bayar', { p_token: t }),
            admin: {
                butuhEmail: true,
                async cek() { const { data } = await sb.auth.getSession(); if (!data.session) return false; return !!(await rpc('is_admin')); },
                async masuk(email, password) { ok(await sb.auth.signInWithPassword({ email, password })); if (!(await rpc('is_admin'))) { await sb.auth.signOut(); throw new Error('Akun ini bukan admin.'); } },
                keluar: () => sb.auth.signOut(),
                daftar: async () => ok(await sb.from('pasfoto_orders').select('*').order('created_at', { ascending: false }).limit(300)),
                async ubah(id, u) { const d = ok(await sb.from('pasfoto_orders').update(u).eq('id', id).select()); if (!d.length) throw new Error('Pesanan tidak bisa diubah. Coba login ulang.'); return d[0]; },
                async berkas(token, nama) { const { data, error } = await F().download(token + '/' + nama); if (error) return null; return data; },
                async hapusFoto(o) { ok(await F().remove(['asli', 'bukti', ...o.items.map((_, i) => 'item-' + (i + 1))].map(n => `${o.token}/${n}.jpg`))); return this.ubah(o.id, { foto_hapus: true }); },
                simpan: async v => ok(await sb.from('settings').upsert({ key: 'pasfoto', value: v })),
            },
        };
    } else {
        const db = new Promise((a, b) => { const r = indexedDB.open('pasfoto-coba', 1); r.onupgradeneeded = () => { r.result.createObjectStore('o', { keyPath: 'id', autoIncrement: true }); r.result.createObjectStore('f'); r.result.createObjectStore('s'); }; r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
        const tx = async (t, m, f) => { const d = await db; return new Promise((a, b) => { const x = d.transaction(t, m), r = f(x.objectStore(t)); x.oncomplete = () => a(r.result); x.onerror = () => b(x.error); }); };
        const semua = () => tx('o', 'readonly', s => s.getAll());
        const cari = async t => { const o = (await semua()).find(o => o.token === t); return o || null; };
        const tulis = async o => { await tx('o', 'readwrite', s => s.put(o)); return o; };
        const kini = () => new Date().toISOString();
        S = {
            async pengaturan() { return { ...gabung(await tx('s', 'readonly', s => s.get('p'))), aktif: true }; },
            async pesan(p) {
                const s = await this.pengaturan(); if (!s.buka) throw new Error('Maaf, layanan sedang tutup');
                const wa = p.wa.replace(/\D/g, '').replace(/^62/, '0').replace(/^8/, '08'); if (!/^08\d{7,12}$/.test(wa)) throw new Error('Nomor WhatsApp tidak valid');
                const h = hitung(s, p.items); if (!h.lengkap) throw new Error('Ada ukuran yang belum ada harganya');
                const d = new Date(), no = (await semua()).length + 1, z = n => String(n).padStart(2, '0');
                const o = { token: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random(), invoice: `PF-${z(d.getFullYear() % 100)}${z(d.getMonth() + 1)}${z(d.getDate())}-${String(no).padStart(4, '0')}`, nama: p.nama.trim(), wa, catatan: p.catatan, background: p.background, items: h.items, biaya_edit: h.edit, total: h.total, status: 'menunggu_bayar', foto_ok: false, foto_hapus: false, created_at: kini() };
                o.id = await tx('o', 'readwrite', s => s.add(o)); return o;
            },
            async unggah(token, berkas, lapor) { for (const k in berkas) await tx('f', 'readwrite', s => s.put(berkas[k], token + '/' + k)); lapor && lapor(1); },
            async fotoSelesai(t) { const o = await cari(t); o.foto_ok = true; return tulis(o); },
            lacak: cari,
            async sudahBayar(t) { const o = await cari(t); if (o.status === 'menunggu_bayar') { o.status = 'cek_bayar'; o.klaim_at = kini(); } return tulis(o); },
            admin: {
                butuhEmail: false,
                cek: async () => !!sessionStorage.getItem('pf_admin'),
                async masuk(_, p) { if (p !== CONFIG.adminPassword) throw new Error('Password salah.'); sessionStorage.setItem('pf_admin', '1'); },
                async keluar() { sessionStorage.removeItem('pf_admin'); },
                daftar: async () => (await semua()).reverse(),
                async ubah(id, u) { const o = (await semua()).find(o => o.id === id); if (u.status === 'siap' && !['dibayar', 'selesai'].includes(o.status)) throw new Error('Pembayaran belum dikonfirmasi'); if (u.status) o[{ dibayar: 'dibayar_at', siap: 'siap_at', selesai: 'selesai_at' }[u.status] || 'x'] = kini(); return tulis(Object.assign(o, u)); },
                berkas: async (t, n) => (await tx('f', 'readonly', s => s.get(t + '/' + n))) || null,
                async hapusFoto(o) { for (const n of ['asli', 'bukti', ...o.items.map((_, i) => 'item-' + (i + 1))]) await tx('f', 'readwrite', s => s.delete(`${o.token}/${n}.jpg`)); return this.ubah(o.id, { foto_hapus: true }); },
                simpan: v => tx('s', 'readwrite', s => s.put(v, 'p')),
            },
        };
    }
    S.coba = coba; S.hitung = hitung;
    window.Simpan = S;

    // --- QRIS: sisipkan nominal (tag 54) ke QRIS statis lalu hitung ulang CRC ---
    function crc(s) { let c = 0xffff; for (const x of s) { c ^= x.charCodeAt(0) << 8; for (let i = 0; i < 8; i++) c = (c & 0x8000 ? (c << 1) ^ 0x1021 : c << 1) & 0xffff; } return c.toString(16).toUpperCase().padStart(4, '0'); }
    window.qrisNominal = function (payload, rupiah) {
        if (!payload || crc(payload.slice(0, -4)) !== payload.slice(-4).toUpperCase()) return null;
        const t = []; for (let i = 0; i < payload.length;) { const n = +payload.substr(i + 2, 2); t.push([payload.substr(i, 2), payload.substr(i + 4, n)]); i += 4 + n; }
        const f = t.filter(([k]) => !['54', '55', '56', '57', '63'].includes(k)).map(([k, v]) => k === '01' ? [k, '12'] : [k, v]);
        f.splice(f.findIndex(([k]) => k > '54'), 0, ['54', String(rupiah)]);
        const s = f.map(([k, v]) => k + String(v.length).padStart(2, '0') + v).join('') + '6304';
        return s + crc(s);
    };

    const LABEL = { menunggu_bayar: 'Menunggu pembayaran', cek_bayar: 'Pembayaran sedang dicek', dibayar: 'Lunas, sedang dicetak', siap: 'Siap diambil', selesai: 'Selesai', batal: 'Dibatalkan' };
    const tgl = s => s ? new Date(s).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }) : '';
    window.labelStatus = s => LABEL[s] || s;
    window.tglIndo = tgl;
    window.invoiceHtml = function (o) {
        const { esc, rp, namaUkuran } = Pasfoto, lunas = ['dibayar', 'siap', 'selesai'].includes(o.status);
        const cap = lunas ? 'LUNAS' : o.status === 'batal' ? 'BATAL' : o.status === 'cek_bayar' ? 'MENUNGGU VERIFIKASI' : 'BELUM DIBAYAR';
        return `<article class="invoice"><header><div><b>${esc(PF.nama)}</b><small>${esc(CONFIG.qrisMerchant || '')} · WA ${esc(CONFIG.waAdminDisplay || '')}</small></div><span class="cap ${lunas ? 'lunas' : ''}">${cap}</span></header>
<dl><div><dt>Invoice</dt><dd>${esc(o.invoice)}</dd></div><div><dt>Tanggal</dt><dd>${tgl(o.created_at)}</dd></div><div><dt>Pelanggan</dt><dd>${esc(o.nama)}<br>${esc(o.wa)}</dd></div>${o.dibayar_at ? `<div><dt>Dibayar</dt><dd>${tgl(o.dibayar_at)}<br>QRIS</dd></div>` : ''}</dl>
<table><thead><tr><th>Rincian</th><th>Jumlah</th><th>Harga</th><th>Subtotal</th></tr></thead><tbody>
${o.items.map(i => `<tr><td>Pasfoto ${namaUkuran(i)}</td><td>${i.n}</td><td>${rp(i.harga)}</td><td>${rp(i.subtotal)}</td></tr>`).join('')}
<tr><td>Edit foto (background ${esc(o.background || '-')})</td><td>1</td><td>${rp(o.biaya_edit)}</td><td>${rp(o.biaya_edit)}</td></tr></tbody>
<tfoot><tr><td colspan="3">Total</td><td>${rp(o.total)}</td></tr></tfoot></table>${o.catatan ? `<p>Catatan: ${esc(o.catatan)}</p>` : ''}</article>`;
    };
})();
