(async function () {
    'use strict';
    const { Editor, jpeg, unduh, esc, rp, namaUkuran, $ } = Pasfoto;
    const buat = $('#buat'), lihat = $('#pesanan'), form = $('#form'), galat = t => $('#galat').textContent = t || '';
    $('#merek').textContent = PF.nama;
    const spanduk = t => { $('#spanduk').hidden = !t; $('#spanduk').textContent = t || ''; };
    if (Simpan.coba) spanduk('Mode coba: pesanan hanya tersimpan di browser ini, jangan bayar sungguhan.');

    const baca = () => { try { return JSON.parse(localStorage.getItem('pf_pesanan') || '[]'); } catch (e) { return []; } };
    const ingat = o => { try { localStorage.setItem('pf_pesanan', JSON.stringify([{ token: o.token, invoice: o.invoice }, ...baca().filter(x => x.token !== o.token)].slice(0, 20))); } catch (e) { } };
    let atur = { ...PF.bawaan, aktif: true }, tertunda = null, jeda, kini = null;

    const ed = new Editor($('#editor'), { berubah: () => { tertunda = null; harga(); } });
    function harga() {
        if (!window.edSiap) return;
        const it = ed.item().filter((_, i) => ed.sah(ed.ukuran[i])), h = Simpan.hitung(atur, it);
        $('#harga').innerHTML = h.items.map(i => `<div><span>${namaUkuran(i)}, ${i.n} foto</span><span>${i.harga === null ? 'tidak tersedia' : rp(i.subtotal)}</span></div>`).join('') +
            `<div><span>Edit foto</span><span>${rp(h.edit)}</span></div><div class="total"><span>Total</span><span>${h.lengkap ? rp(h.total) : '–'}</span></div>`;
        $('#kirim').disabled = ed.sibuk || !h.lengkap || !atur.buka || !atur.aktif;
    }
    window.edSiap = true; harga();

    form.onsubmit = async e => {
        e.preventDefault(); galat('');
        const nama = form.nama.value.trim(), wa = form.wa.value.trim(), t = $('#kirim');
        if (!ed.foto) { galat('Pilih foto dulu.'); $('#editor').scrollIntoView({ behavior: 'smooth' }); return; }
        if (!ed.siap()) return galat('Periksa lagi ukuran dan jumlah cetaknya.');
        if (nama.length < 2) { galat('Isi nama pemesan.'); return form.nama.focus(); }
        if (!/^(\+?62|0)?8\d{7,12}$/.test(wa.replace(/[\s.-]/g, ''))) { galat('Isi nomor WhatsApp yang benar, contoh 081234567890.'); return form.wa.focus(); }
        t.disabled = true; buat.inert = true;
        try {
            t.textContent = 'Menyiapkan foto…';
            // Bila unggahan terputus, percobaan berikutnya melanjutkan pesanan yang sama
            if (!tertunda) {
                const berkas = { ...await ed.berkas(), 'asli.jpg': await ed.asli() };
                const o = await Simpan.pesan({ nama, wa, catatan: form.catatan.value.trim(), background: ed.bg.id === 'lain' ? ed.bg.hex : ed.bg.id, items: ed.item().map(({ w, h, n }) => ({ w, h, n })) });
                tertunda = { o, berkas };
            }
            await Simpan.unggah(tertunda.o.token, tertunda.berkas, p => t.textContent = 'Mengirim foto… ' + Math.round(p * 100) + '%');
            const o = await Simpan.fotoSelesai(tertunda.o.token);
            tertunda = null; ingat(o); location.hash = 'pesanan=' + o.token;
        } catch (e) { galat(e.message); }
        finally { t.textContent = 'Pesan dan bayar'; buat.inert = false; harga(); }
    };

    // --- Halaman pesanan: bayar → invoice → status ---
    const URUT = ['menunggu_bayar', 'cek_bayar', 'dibayar', 'siap'];
    function qr(o) {
        const isi = qrisNominal(PF.qrisPayload, o.total); if (!isi) return null;
        const q = qrcode(0, 'M'); q.addData(isi); q.make();
        const n = q.getModuleCount(), k = 8, c = document.createElement('canvas'); c.width = c.height = (n + 8) * k;
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#000';
        for (let r = 0; r < n; r++) for (let s = 0; s < n; s++) if (q.isDark(r, s)) x.fillRect((s + 4) * k, (r + 4) * k, k, k);
        return c;
    }
    function tampil(o) {
        kini = o; const i = URUT.indexOf(o.status === 'selesai' ? 'siap' : o.status), bayar = o.status === 'menunggu_bayar';
        const pesanWa = 'https://wa.me/' + CONFIG.waAdmin + '?text=' + encodeURIComponent(`Halo, saya ${o.nama} sudah membayar pasfoto ${o.invoice} sebesar ${rp(o.total)}.`);
        const judul = { menunggu_bayar: 'Bayar ' + rp(o.total), cek_bayar: 'Pembayaran sedang dicek', dibayar: 'Lunas, foto sedang dicetak', siap: 'Pasfoto kamu siap diambil', selesai: 'Pesanan selesai', batal: 'Pesanan dibatalkan' }[o.status];
        lihat.innerHTML = `<h1>${judul}</h1><p class="pengantar">${esc(o.invoice)} atas nama ${esc(o.nama)}. Simpan tautan halaman ini untuk melihat status.</p>
${o.status === 'batal' ? '' : `<ol class="langkah">${['Dipesan', 'Dibayar', 'Dicetak', 'Siap diambil'].map((t, k) => `<li class="${k <= i ? 'lewat' : ''}" ${k === i ? 'aria-current="step"' : ''}>${t}</li>`).join('')}</ol>`}
${bayar ? `<div class="kartu bayar"><div id="qr"></div><div><h2>Scan QRIS</h2><p id="qrket"></p>
<p>Atas nama <b>${esc(CONFIG.qrisMerchant)}</b>. Pastikan nama ini muncul sebelum membayar.</p>
<p><button type="button" class="kedua" id="unduhqr">Simpan QRIS</button></p>
<label>Bukti bayar (disarankan)<input type="file" accept="image/*" id="bukti"></label>
<p class="salah" id="galat2" role="alert"></p><button type="button" class="utama" id="sudah">Saya sudah bayar</button></div></div>` : ''}
${o.status === 'cek_bayar' ? `<div class="kartu"><p>Admin akan mencocokkan pembayaranmu. Status di halaman ini berubah sendiri.</p><a class="utama" href="${esc(pesanWa)}" target="_blank" rel="noopener">Kabari admin lewat WhatsApp</a></div>` : ''}
<div class="kartu">${invoiceHtml(o)}<p class="tanpa-cetak"><button type="button" class="kedua" id="cetakinv">Cetak atau simpan invoice</button></p></div>
<p class="tanpa-cetak"><button type="button" class="tautan" id="lagi">Buat pesanan baru</button></p>`;
        $('#cetakinv').onclick = () => { const j = document.title; document.title = o.invoice; print(); document.title = j; };
        $('#lagi').onclick = () => { location.hash = ''; };
        if (!bayar) return;
        const c = qr(o);
        if (c) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'QRIS ' + rp(o.total)); $('#qr').append(c); $('#qrket').textContent = 'Nominal ' + rp(o.total) + ' terisi otomatis. Cek lagi di aplikasi sebelum membayar.'; }
        else { $('#qr').innerHTML = `<img src="/${esc(CONFIG.qrisImage)}" alt="QRIS ${esc(CONFIG.qrisMerchant)}">`; $('#qrket').textContent = 'Masukkan nominal ' + rp(o.total) + '.'; }
        $('#unduhqr').onclick = async () => c ? unduh(await jpeg(c), 'QRIS-' + o.invoice + '.jpg') : unduh(await (await fetch('/' + CONFIG.qrisImage)).blob(), 'QRIS.jpg');
        $('#sudah').onclick = async () => {
            const b = $('#sudah'), f = $('#bukti').files[0]; b.disabled = true; $('#galat2').textContent = '';
            try {
                if (f) {
                    const m = await createImageBitmap(f).catch(() => { throw new Error('Bukti bayar harus berupa gambar.'); }), q = Math.min(1, 1600 / Math.max(m.width, m.height)), k = document.createElement('canvas');
                    k.width = Math.round(m.width * q); k.height = Math.round(m.height * q); k.getContext('2d').drawImage(m, 0, 0, k.width, k.height);
                    await Simpan.unggah(o.token, { 'bukti.jpg': await jpeg(k, .85) });
                }
                tampil(await Simpan.sudahBayar(o.token)); scrollTo(0, 0);
            } catch (e) { $('#galat2').textContent = e.message; b.disabled = false; }
        };
    }
    function daftarSaya() { const n = baca(); lihat.innerHTML = `<h1>Pesanan saya</h1><ul class="riwayat">${n.map(x => `<li><a href="#pesanan=${esc(x.token)}">${esc(x.invoice)}</a></li>`).join('')}</ul><p><button type="button" class="tautan" id="lagi">Buat pesanan baru</button></p>`; $('#lagi').onclick = () => { location.hash = ''; }; }
    async function rute() {
        clearInterval(jeda); kini = null; $('#riwayat').hidden = !baca().length;
        const h = location.hash.slice(1), t = h.startsWith('pesanan=') && h.slice(8);
        buat.hidden = !!h; lihat.hidden = !h; scrollTo(0, 0);
        if (!h) return;
        if (!t) return daftarSaya();
        lihat.innerHTML = '<p>Memuat pesanan…</p>';
        try {
            const o = await Simpan.lacak(t); if (location.hash.slice(1) !== h) return;
            if (!o) { lihat.innerHTML = '<h1>Pesanan tidak ditemukan</h1><p>Periksa lagi tautannya.</p><p><a href="/pasfoto">Buat pesanan baru</a></p>'; return; }
            ingat(o); tampil(o); $('#riwayat').hidden = false;
            jeda = setInterval(async () => { if (document.hidden) return; try { const b = await Simpan.lacak(t); if (b && kini && b.token === kini.token && b.status !== kini.status) tampil(b); } catch (e) { } }, 15000);
        } catch (e) { lihat.innerHTML = `<h1>Pesanan belum bisa dimuat</h1><p>${esc(e.message)}</p><p><button type="button" class="kedua" id="ulang">Coba lagi</button></p>`; $('#ulang').onclick = rute; }
    }
    $('#riwayat').onclick = () => { location.hash = 'daftar'; };
    addEventListener('hashchange', rute); rute();

    try {
        atur = await Simpan.pengaturan();
        if (!atur.aktif) spanduk('Pemesanan belum dibuka. Kamu tetap bisa mencoba edit fotonya.');
        else if (!atur.buka) spanduk('Layanan sedang tutup. Kamu tetap bisa mencoba edit fotonya.');
    } catch (e) { spanduk('Harga belum bisa dimuat: ' + e.message); atur.aktif = false; }
    harga();
})();
