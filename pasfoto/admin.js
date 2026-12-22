(async function () {
    'use strict';
    const { Editor, jpeg, unduh, esc, rp, namaUkuran, $ } = Pasfoto, A = Simpan.admin;
    const $$ = (s, r = document) => [...r.querySelectorAll(s)];
    let atur, semua = [], saring = 'cek_bayar', pilih = new Set(), ed, jeda, tanda = '';
    if (Simpan.coba) { $('#spanduk').hidden = false; $('#spanduk').textContent = 'Mode coba: data hanya ada di browser ini.'; }

    // --- Masuk ---
    const fm = $('#masuk');
    fm.onsubmit = async e => {
        e.preventDefault(); const g = $('.salah', fm), b = $('button', fm); g.textContent = ''; b.disabled = true;
        try { await A.masuk(fm.email.value.trim(), fm.pass.value); fm.pass.value = ''; await mulai(); }
        catch (x) { g.textContent = /invalid login/i.test(x.message) ? 'Email atau password salah.' : x.message; }
        b.disabled = false;
    };
    $('#keluar').onclick = async () => { await A.keluar(); location.reload(); };
    async function mulai() {
        atur = await Simpan.pengaturan(); fm.hidden = true; $('#nav').hidden = false;
        if (!atur.aktif) { $('#spanduk').hidden = false; $('#spanduk').textContent = 'Database pasfoto belum dipasang. Jalankan supabase/pasfoto.sql di Supabase → SQL Editor. Cetak langsung sudah bisa dipakai.'; }
        formAtur(); buka(atur.aktif ? 'pesanan' : 'langsung');
        clearInterval(jeda); if (atur.aktif) jeda = setInterval(() => { if (!$('#cetak').open) muat(true); }, 20000);
    }
    function buka(t) {
        for (const k of ['pesanan', 'langsung', 'atur']) $('#t-' + k).hidden = k !== t;
        $$('#nav [data-t]').forEach(b => b.dataset.t === t ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
        if (t === 'pesanan' && atur.aktif) muat();
        if (t === 'langsung' && !ed) ed = new Editor($('#editor'), { berubah: () => { if (ed) $('#susun').disabled = !ed.siap(); } }), $('#susun').disabled = true;
    }
    $$('#nav [data-t]').forEach(b => b.onclick = () => buka(b.dataset.t));

    // --- Daftar pesanan ---
    const TAB = [['cek_bayar', 'Cek pembayaran'], ['dibayar', 'Perlu dicetak'], ['siap', 'Siap diambil'], ['menunggu_bayar', 'Belum bayar'], ['selesai', 'Selesai'], ['batal', 'Batal']];
    async function muat(diam) {
        try { semua = await A.daftar(); $('#galat').textContent = ''; }
        catch (e) { $('#galat').textContent = 'Pesanan gagal dimuat: ' + e.message; return; }
        const s = JSON.stringify(semua.map(o => [o.id, o.status, o.foto_ok, o.foto_hapus]));
        if (diam && s === tanda) return; tanda = s; gambar();
    }
    function gambar() {
        const n = k => semua.filter(o => o.status === k).length;
        document.title = (n('cek_bayar') ? `(${n('cek_bayar')}) ` : '') + 'Admin Pasfoto';
        $('#saring').innerHTML = TAB.map(([k, t]) => `<button type="button" data-s="${k}" aria-pressed="${k === saring}">${t} <b>${n(k)}</b></button>`).join('');
        $$('#saring button').forEach(b => b.onclick = () => { saring = b.dataset.s; pilih.clear(); gambar(); });
        const L = semua.filter(o => o.status === saring);
        $('#daftar').innerHTML = L.map(kartu).join('') || `<p class="kosong">Tidak ada pesanan “${TAB.find(t => t[0] === saring)[1]}”.</p>`;
        $$('#daftar [data-x]').forEach(b => b.onclick = () => aksi(b.dataset.x, semua.find(o => o.id === +b.closest('[data-id]').dataset.id), b));
        $$('#daftar [type=checkbox]').forEach(c => c.onchange = () => { const i = +c.closest('[data-id]').dataset.id; c.checked ? pilih.add(i) : pilih.delete(i); gabung(); });
        gabung();
    }
    function kartu(o) {
        const b = (x, t, k = 'kedua') => `<button type="button" class="${k}" data-x="${x}">${t}</button>`, foto = o.foto_ok && !o.foto_hapus;
        const t = {
            menunggu_bayar: b('dibayar', 'Tandai lunas') + b('batal', 'Batalkan', 'tautan'),
            cek_bayar: b('dibayar', 'Pembayaran diterima', 'utama') + b('bukti', 'Lihat bukti') + b('batal', 'Batalkan', 'tautan'),
            dibayar: (foto ? b('cetak', 'Susun dan cetak', 'utama') : '') + b('siap', 'Pesanan sudah siap', foto ? 'kedua' : 'utama'),
            siap: b('wa', 'Kabari lewat WhatsApp', 'utama') + b('selesai', 'Sudah diambil') + (foto ? b('cetak', 'Cetak ulang', 'tautan') : ''),
            selesai: b('invoice', 'Invoice') + (foto ? b('hapus', 'Hapus foto', 'tautan') : ''),
            batal: foto ? b('hapus', 'Hapus foto', 'tautan') : '',
        }[o.status];
        return `<article class="kartu order" data-id="${o.id}">${o.status === 'dibayar' && foto ? `<label class="centang"><input type="checkbox" ${pilih.has(o.id) ? 'checked' : ''} aria-label="Gabung cetak ${esc(o.nama)}"></label>` : ''}
<div class="order-isi"><h2>${esc(o.nama)} <small>${esc(o.invoice)}</small></h2><p>${o.items.map(i => `${namaUkuran(i)}, ${i.n} foto`).join(' · ')}</p><p class="redup">Background ${esc(o.background)} · ${esc(o.wa)} · ${tglIndo(o.created_at)}</p>${o.catatan ? `<p>Catatan: ${esc(o.catatan)}</p>` : ''}${!o.foto_ok ? '<p class="salah">Foto belum selesai diunggah pelanggan.</p>' : o.foto_hapus ? '<p class="redup">Foto sudah dihapus.</p>' : ''}</div>
<strong class="nominal">${rp(o.total)}</strong><div class="aksi">${t}${foto && !['selesai', 'batal'].includes(o.status) ? b('lihat', 'Lihat foto', 'tautan') : ''}</div></article>`;
    }
    const url = b => URL.createObjectURL(b);
    function perlihat(blob, j) { $('#jgambar').textContent = j; $('#igambar').src = url(blob); $('#igambar').alt = j; $('#gambar').showModal(); }
    const kabari = o => open('https://wa.me/' + o.wa.replace(/^0/, '62') + '?text=' + encodeURIComponent(`Halo ${o.nama}, pasfoto kamu (${o.invoice}) sudah siap diambil. Terima kasih!`), '_blank', 'noopener');
    async function aksi(x, o, b) {
        const g = $('#galat'); g.textContent = '';
        if (x === 'wa') return kabari(o);
        if (x === 'batal' && !confirm(`Batalkan pesanan ${o.invoice} (${o.nama})?`)) return;
        if (x === 'hapus' && !confirm(`Hapus foto ${o.nama} secara permanen?`)) return;
        b.disabled = true;
        try {
            if (x === 'cetak') await bukaCetak([o]);
            else if (x === 'bukti') { const f = await A.berkas(o.token, 'bukti.jpg'); f ? perlihat(f, 'Bukti bayar ' + o.invoice) : g.textContent = `${o.nama} tidak mengunggah bukti. Cek mutasi QRIS sebesar ${rp(o.total)}.`; }
            else if (x === 'lihat') { const f = await A.berkas(o.token, 'item-1.jpg'); f ? perlihat(f, o.nama) : g.textContent = 'Foto tidak ditemukan.'; }
            else if (x === 'invoice') { cetakHtml(invoiceHtml(o), 'A5', o.invoice); }
            else if (x === 'hapus') { await A.hapusFoto(o); await muat(); }
            else { await A.ubah(o.id, { status: x }); pilih.delete(o.id); if (x === 'siap') saring = 'siap'; if (x === 'dibayar') saring = 'dibayar'; await muat(); }
        } catch (e) { g.textContent = e.message; }
        b.disabled = false;
    }
    function gabung() {
        const e = $('#gabung'); e.hidden = pilih.size < 2; if (e.hidden) return;
        e.innerHTML = `<span>${pilih.size} pesanan dipilih</span><button type="button" class="utama">Gabung dalam satu susunan</button>`;
        $('button', e).onclick = async ev => { ev.target.disabled = true; try { await bukaCetak(semua.filter(o => pilih.has(o.id))); } catch (x) { $('#galat').textContent = x.message; } ev.target.disabled = false; };
    }

    // --- Susun ke kertas ---
    let C = null;
    async function bukaCetak(orders) {
        const items = [], gb = {};
        for (const o of orders) for (let i = 0; i < o.items.length; i++) {
            const f = await A.berkas(o.token, `item-${i + 1}.jpg`); if (!f) throw new Error(`Foto ${o.nama} tidak ditemukan.`);
            const key = o.id + '-' + i; items.push({ key, w: o.items[i].w, h: o.items[i].h, n: o.items[i].n }); gb[key] = f;
        }
        await susun(items, gb, orders.length === 1 ? orders[0].invoice : 'gabungan-' + orders.length + '-pesanan', orders.map(o => o.nama).join(', '));
    }
    async function susun(items, blob, nama, judul) {
        if (C) Object.values(C.gb).forEach(g => URL.revokeObjectURL(g.url));
        const gb = {}; for (const k in blob) { const m = await createImageBitmap(blob[k]); gb[k] = { url: url(blob[k]), pw: m.width, ph: m.height, bm: m, bytes: new Uint8Array(await blob[k].arrayBuffer()) }; }
        C = { items, gb, nama, kertas: null, jarak: atur.jarak, tepi: atur.tepi, garis: true, w: 100, h: 150 };
        $('#jcetak').textContent = judul ? 'Susunan cetak: ' + judul : 'Susunan cetak'; hitung(); $('#cetak').showModal();
    }
    function hitung(sisakanFokus) {
        const daftar = atur.kertas.filter(k => k.aktif), o = { jarak: C.jarak, tepi: C.tepi }, B = Tata.banding(C.items, daftar, o);
        const bebas = C.kertas === 'bebas', H = bebas ? Tata.tata(C.items, { nama: 'Kertas lain', w: C.w, h: C.h }, o) : B.find(r => r.kertas.nama === C.kertas) || B[0];
        C.hasil = H; const n = C.items.reduce((a, i) => a + i.n, 0);
        const pilihan = B.map((r, i) => `<label class="kertas"><input type="radio" name="k" value="${esc(r.kertas.nama)}" ${!bebas && r === H ? 'checked' : ''}><span><b>${esc(r.kertas.nama)}</b> ${r.lembar.length} lembar${r.kertas.biaya ? ', modal ' + rp(r.kertas.biaya * r.lembar.length) : ''}<small>${Math.round(r.pakai * 100)}% kertas terpakai${i === 0 && B.length > 1 ? ' · paling hemat' : ''}</small></span></label>`).join('');
        if (!sisakanFokus) {
            $('#catur').innerHTML = `<fieldset><legend>Kertas foto</legend><div id="pk"></div><label class="kertas"><input type="radio" name="k" value="bebas" ${bebas ? 'checked' : ''}><span><b>Ukuran lain</b></span></label>
<div class="dua" id="kb"><label>Lebar (cm)<input id="kw" inputmode="decimal" value="${C.w / 10}"></label><label>Tinggi (cm)<input id="kh" inputmode="decimal" value="${C.h / 10}"></label></div></fieldset>
<div class="dua"><label>Jarak antar foto (mm)<input id="kj" type="number" min="0" max="10" step="0.5" value="${C.jarak}"></label><label>Tepi kosong (mm)<input id="kt" type="number" min="0" max="20" step="0.5" value="${C.tepi}"></label></div>
<label class="centang"><input type="checkbox" id="kg" ${C.garis ? 'checked' : ''}> Garis potong</label><p id="ringkas"></p>
<div class="tombol"><button type="button" class="utama" id="cprint">Cetak</button><button type="button" class="kedua" id="cpdf">Unduh PDF</button><button type="button" class="kedua" id="cjpg">Unduh JPG</button></div>
<p class="redup">Saat mencetak pilih skala 100% (ukuran sebenarnya) dan ukuran kertas yang sama.</p>`;
            const angka = (id, k, a, b, m = 1) => $(id).oninput = e => { const v = parseFloat(e.target.value.replace(',', '.')) * m; if (v >= a && v <= b) { C[k] = v; hitung(true); } };
            angka('#kj', 'jarak', 0, 10); angka('#kt', 'tepi', 0, 20); angka('#kw', 'w', 30, 420, 10); angka('#kh', 'h', 30, 420, 10);
            $('#kg').onchange = e => { C.garis = e.target.checked; hitung(true); };
            $('#cprint').onclick = cetakLembar; $('#cpdf').onclick = () => unduh(new Blob([Tata.pdf(C.hasil, C.gb, C)], { type: 'application/pdf' }), `${C.nama}-${C.hasil.kertas.nama}.pdf`);
            $('#cjpg').onclick = async e => { e.target.disabled = true; try { for (let i = 0; i < C.hasil.lembar.length; i++) unduh(await jpgLembar(i), `${C.nama}-${C.hasil.kertas.nama}-${i + 1}.jpg`), await new Promise(r => setTimeout(r, 350)); } finally { e.target.disabled = false; } };
        }
        $('#pk').innerHTML = pilihan; $('#kb').hidden = !bebas;
        $$('#catur [name=k]').forEach(r => r.onchange = () => { C.kertas = r.value; hitung(true); });
        const ada = !!H; ['#cprint', '#cpdf', '#cjpg'].forEach(s => $(s).disabled = !ada);
        $('#ringkas').innerHTML = ada ? `<b>${n} foto di ${H.lembar.length} lembar ${esc(H.kertas.nama)}</b>` : '<span class="salah">Foto tidak muat di kertas ini. Pilih kertas lebih besar atau kecilkan tepi.</span>';
        $('#lembar').innerHTML = ada ? H.lembar.slice(0, 12).map((l, i) => `<figure>${lembarHtml(l, H.kertas, '%')}<figcaption>Lembar ${i + 1}, ${l.length} foto</figcaption></figure>`).join('') + (H.lembar.length > 12 ? `<p>dan ${H.lembar.length - 12} lembar lagi</p>` : '') : '';
    }
    function lembarHtml(l, k, sat) {
        const x = v => sat === '%' ? v / k.w * 100 + '%' : v + 'mm', y = v => sat === '%' ? v / k.h * 100 + '%' : v + 'mm';
        return `<div class="kertas-foto ${C.garis ? 'garis' : ''}" style="${sat === '%' ? `aspect-ratio:${k.w}/${k.h}` : `width:${k.w}mm;height:${k.h}mm`}">${l.map(p => // svg agar foto berputar tetap tepat ukurannya
            `<svg style="left:${x(p.x)};top:${y(p.y)};width:${x(p.w)};height:${y(p.h)}" viewBox="0 0 ${p.w} ${p.h}" preserveAspectRatio="none"><image href="${C.gb[p.key].url}" preserveAspectRatio="none" ${p.rot ? `width="${p.h}" height="${p.w}" transform="translate(${p.w} 0) rotate(90)"` : `width="${p.w}" height="${p.h}"`}/></svg>`).join('')}</div>`;
    }
    async function jpgLembar(i) {
        const k = C.hasil.kertas, s = PF.dpi / 25.4, c = document.createElement('canvas'); c.width = Math.round(k.w * s); c.height = Math.round(k.h * s);
        const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high';
        for (const p of C.hasil.lembar[i]) {
            x.save(); x.translate(p.x * s, p.y * s); if (p.rot) { x.translate(p.w * s, 0); x.rotate(Math.PI / 2); x.drawImage(C.gb[p.key].bm, 0, 0, p.h * s, p.w * s); } else x.drawImage(C.gb[p.key].bm, 0, 0, p.w * s, p.h * s); x.restore();
            if (C.garis) { x.strokeStyle = '#999'; x.lineWidth = 1; x.strokeRect(p.x * s, p.y * s, p.w * s, p.h * s); }
        }
        return jpeg(c, .96);
    }
    async function cetakHtml(html, ukuran, judul) {
        const a = $('#area-cetak'); a.innerHTML = `<style>@page{size:${ukuran};margin:${ukuran === 'A5' ? '12mm' : 0}}</style>` + html;
        await Promise.all($$('image', a).map(i => { const m = new Image(); m.src = i.getAttribute('href'); return m.decode().catch(() => { }); }));
        const j = document.title; document.title = judul; document.body.classList.add('mencetak'); print(); document.body.classList.remove('mencetak'); document.title = j;
    }
    const cetakLembar = () => { const k = C.hasil.kertas; cetakHtml(C.hasil.lembar.map(l => lembarHtml(l, k, 'mm')).join(''), `${k.w}mm ${k.h}mm`, C.nama); };
    $('#tutup').onclick = () => $('#cetak').close();
    $('#susun').onclick = async e => { e.target.disabled = true; try { const f = await ed.berkas(), b = {}; ed.item().forEach(i => b[i.key] = f[`item-${i.key}.jpg`]); await susun(ed.item(), b, 'pasfoto', ''); } catch (x) { ed.galat(x.message); } e.target.disabled = !ed.siap(); };

    // --- Pengaturan ---
    function formAtur() {
        const f = $('#fatur'), i = (n, v, p = '') => `<input name="${n}" type="number" min="0" step="any" value="${v}" ${p} required>`;
        f.innerHTML = `<label class="centang"><input type="checkbox" name="buka" ${atur.buka ? 'checked' : ''}> Terima pesanan online</label>
<h2>Harga</h2><label>Biaya edit per pesanan (Rp)${i('biaya_edit', atur.biaya_edit)}</label>
<table class="isian"><thead><tr><th>Luas foto sampai (cm²)</th><th>Harga per foto (Rp)</th></tr></thead><tbody>${atur.tier.map((t, k) => `<tr><td>${i('tl' + k, t.maks_cm2, `aria-label="Luas baris ${k + 1}"`)}</td><td>${i('th' + k, t.harga, `aria-label="Harga baris ${k + 1}"`)}</td></tr>`).join('')}</tbody></table>
<p class="redup">Luas = lebar × tinggi. Contoh: 2×3 = 6, 3×4 = 12, 4×6 = 24.</p>
<h2>Kertas</h2><table class="isian"><thead><tr><th>Dipakai</th><th>Nama</th><th>Lebar (mm)</th><th>Tinggi (mm)</th><th>Modal per lembar (Rp)</th></tr></thead><tbody>${atur.kertas.map((t, k) => `<tr><td><input type="checkbox" name="ka${k}" ${t.aktif ? 'checked' : ''} aria-label="Pakai ${esc(t.nama)}"></td><td>${esc(t.nama)}</td><td>${i('kw' + k, t.w, `aria-label="Lebar ${esc(t.nama)}"`)}</td><td>${i('kh' + k, t.h, `aria-label="Tinggi ${esc(t.nama)}"`)}</td><td>${i('kb' + k, t.biaya, `aria-label="Modal ${esc(t.nama)}"`)}</td></tr>`).join('')}</tbody></table>
<p class="redup">Isi modal semua kertas yang dipakai agar saran kertas dihitung dari biaya, bukan luas.</p>
<div class="dua"><label>Jarak antar foto (mm)${i('jarak', atur.jarak)}</label><label>Tepi kosong kertas (mm)${i('tepi', atur.tepi)}</label></div>
<p id="hatur" role="status"></p><button class="utama">Simpan pengaturan</button>`;
        f.onsubmit = async e => {
            e.preventDefault(); const v = n => +f.elements[n].value, h = $('#hatur');
            const b = { buka: f.elements.buka.checked, biaya_edit: Math.round(v('biaya_edit')), jarak: v('jarak'), tepi: v('tepi'), tier: atur.tier.map((_, k) => ({ maks_cm2: v('tl' + k), harga: Math.round(v('th' + k)) })), kertas: atur.kertas.map((t, k) => ({ nama: t.nama, w: v('kw' + k), h: v('kh' + k), biaya: Math.round(v('kb' + k)), aktif: f.elements['ka' + k].checked })) };
            try { if (!atur.aktif) throw new Error('jalankan supabase/pasfoto.sql dulu.'); if (!b.kertas.some(k => k.aktif)) throw new Error('pilih minimal satu kertas.'); await A.simpan(b); atur = { ...b, aktif: true }; h.className = 'baik'; h.textContent = 'Pengaturan tersimpan.'; }
            catch (x) { h.className = 'salah'; h.textContent = 'Belum tersimpan: ' + x.message; }
        };
    }

    $('#lemail').hidden = !A.butuhEmail;
    try { if (await A.cek()) return await mulai(); } catch (e) { $('.salah', fm).textContent = e.message; }
    fm.hidden = false;
})();
