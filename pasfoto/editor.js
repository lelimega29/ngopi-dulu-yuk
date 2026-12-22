// Editor pasfoto: dipakai halaman pelanggan (/pasfoto) dan admin (tab Cetak langsung)
(function () {
    'use strict';
    const $ = (s, r = document) => r.querySelector(s);
    const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const rp = n => 'Rp' + Number(n || 0).toLocaleString('id-ID');
    const cm = mm => String(Math.round(mm) / 10).replace('.', ',');
    const namaUkuran = u => cm(u.w) + '×' + cm(u.h) + ' cm';
    const px = mm => Math.round(mm / 25.4 * PF.dpi);

    const TAHAP = { siap: 'Menyiapkan foto…', unduh: 'Mengunduh mesin foto (hanya pertama kali)…', potong: 'Memisahkan background…', perjelas: 'Memperjelas foto…' };

    class Editor {
        constructor(el, opsi = {}) {
            this.el = el; this.opsi = opsi; this.foto = null; this.seri = 0; this.tunggu = new Map();
            this.ukuran = []; this.aktif = 0; this.bg = { id: 'merah', hex: '#d0021b' };
            this.cerah = 0; this.kontras = 0; this.kuat = 0; this.mode = 'biasa'; this.sibuk = false;
            this.gambarHtml(); this.tambah(30, 40, 4);
        }
        pekerja() {
            if (this.w) return this.w;
            this.w = new Worker('/pasfoto/mesin.js');
            this.w.onmessage = ({ data: m }) => {
                if (m.jenis === 'progres') return this.progres(TAHAP[m.tahap], m.p);
                const t = this.tunggu.get(m.id); if (!t) return; this.tunggu.delete(m.id);
                m.jenis === 'hasil' ? t[0](m.hasil) : t[1](new Error(m.pesan));
            };
            this.w.onerror = e => { const x = [...this.tunggu.values()]; this.tunggu.clear(); this.w.terminate(); this.w = null; x.forEach(t => t[1](new Error(e.message || 'Mesin foto berhenti'))); };
            return this.w;
        }
        minta(p, tr) { const id = ++this.seri; return new Promise((a, b) => { const w = this.pekerja(); this.tunggu.set(id, [a, b]); w.postMessage({ ...p, id }, tr || []); }); }

        gambarHtml() {
            const n = 'e' + Math.random().toString(36).slice(2, 7);
            this.el.innerHTML = `
<div class="editor">
  <div class="pratinjau">
    <label class="unggah" data-a="unggah"><input type="file" accept="image/*" data-a="file"><span class="unggah-ikon" aria-hidden="true"></span><b>Pilih atau ambil foto</b><small>Menghadap depan, wajah terang. Background bebas.</small></label>
    <div class="kanvas" data-a="wadah" hidden><canvas data-a="kanvas" tabindex="0" aria-label="Pratinjau pasfoto. Geser untuk mengatur posisi."></canvas></div>
    <div class="progres" data-a="progres" role="status" hidden><span data-a="ptext"></span><progress data-a="pbar" max="1"></progress></div>
    <div class="zoom" data-a="zoombox" hidden><button type="button" data-a="kecil" aria-label="Perkecil">−</button><input type="range" data-a="zoom" min="0.5" max="3" step="0.01" aria-label="Zoom foto"><button type="button" data-a="besar" aria-label="Perbesar">+</button><button type="button" class="tautan" data-a="pas">Atur otomatis</button></div>
    <p class="mutu" data-a="mutu" hidden></p>
    <button type="button" class="tautan" data-a="ganti" hidden>Ganti foto</button>
  </div>
  <div class="kendali">
    <fieldset><legend>Warna background</legend><div class="warna">${PF.warna.map(w => `<label><input type="radio" name="${n}bg" value="${w.id}" ${w.id === 'merah' ? 'checked' : ''}><i style="${w.hex ? 'background:' + w.hex : ''}" class="${w.hex ? '' : 'asli'}"></i>${w.nama}</label>`).join('')}<label><input type="radio" name="${n}bg" value="lain"><i data-a="contoh" style="background:#7a8794"></i>Lainnya</label></div>
      <input type="color" data-a="bebas" value="#7a8794" aria-label="Pilih warna background" hidden>
      <small>Untuk KTP: lahir tahun ganjil merah, tahun genap biru.</small></fieldset>
    <fieldset><legend>Perjelas foto</legend><div class="segmen">
      <label><input type="radio" name="${n}pj" value="0" checked><span>Tidak</span></label><label><input type="radio" name="${n}pj" value="biasa"><span>Perjelas</span></label><label><input type="radio" name="${n}pj" value="kuat"><span>Sangat buram</span></label></div>
      <label class="geser" data-a="kuatbox" hidden>Kekuatan<input type="range" data-a="kuat" min="0.2" max="1" step="0.05" value="0.85"></label></fieldset>
    <fieldset><legend>Cahaya</legend><label class="geser">Kecerahan<input type="range" data-a="cerah" min="-40" max="40" value="0"></label><label class="geser">Kontras<input type="range" data-a="kontras" min="-30" max="30" value="0"></label></fieldset>
    <fieldset><legend>Ukuran dan jumlah cetak</legend>
      <div class="cepat">${PF.ukuran.map(([a, b]) => `<button type="button" data-u="${a * 10}x${b * 10}">${cm(a * 10)}×${cm(b * 10)}</button>`).join('')}<button type="button" data-u="lain">+ Ukuran lain</button></div>
      <div data-a="daftar"></div><p class="salah" data-a="galat" role="alert"></p></fieldset>
  </div>
</div>`;
            const a = this.a = {}; this.el.querySelectorAll('[data-a]').forEach(e => a[e.dataset.a] = e);
            this.ctx = a.kanvas.getContext('2d');
            a.file.onchange = () => { const f = a.file.files[0]; a.file.value = ''; if (f) this.muat(f); };
            a.ganti.onclick = () => a.file.click();
            const u = a.unggah;
            u.ondragover = e => { e.preventDefault(); u.classList.add('atas'); }; u.ondragleave = () => u.classList.remove('atas');
            u.ondrop = e => { e.preventDefault(); u.classList.remove('atas'); const f = e.dataTransfer.files[0]; if (f) this.muat(f); };
            this.el.querySelectorAll(`[name=${n}bg]`).forEach(r => r.onchange = () => this.gantiBg(r.value));
            a.bebas.oninput = () => this.gantiBg('lain');
            this.el.querySelectorAll(`[name=${n}pj]`).forEach(r => r.onchange = () => { a.kuatbox.hidden = r.value === '0'; if (r.value !== '0') this.mode = r.value; this.kuat = r.value === '0' ? 0 : +a.kuat.value; this.proses(); });
            this.radioPj = v => this.el.querySelector(`[name=${n}pj][value="${v}"]`);
            a.kuat.onchange = () => { this.kuat = +a.kuat.value; this.proses(); };
            for (const k of ['cerah', 'kontras']) a[k].oninput = () => { this[k] = +a[k].value; this.lukis(); };
            this.el.querySelectorAll('[data-u]').forEach(b => b.onclick = () => { const [w, h] = b.dataset.u === 'lain' ? [0, 0] : b.dataset.u.split('x').map(Number); this.tambah(w, h, 4, true); });
            a.zoom.oninput = () => { const s = this.ukuran[this.aktif]; s.zoom = +a.zoom.value; this.lukis(); };
            a.kecil.onclick = () => this.zoomKe(-.05); a.besar.onclick = () => this.zoomKe(.05);
            a.pas.onclick = () => { Object.assign(this.ukuran[this.aktif], { zoom: 1, dx: 0, dy: 0 }); this.lukis(); };
            this.seret();
        }
        zoomKe(d) { const s = this.ukuran[this.aktif]; s.zoom = Math.min(3, Math.max(.5, s.zoom + d)); this.lukis(); }
        seret() {
            const k = this.a.kanvas, P = new Map(); let j = 0;
            const mm = () => this.ukuran[this.aktif].w / k.getBoundingClientRect().width;
            k.onpointerdown = e => { k.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); j = 0; };
            k.onpointermove = e => {
                const l = P.get(e.pointerId); if (!l) return; const s = this.ukuran[this.aktif];
                if (P.size === 1) { s.dx += (e.clientX - l[0]) * mm(); s.dy += (e.clientY - l[1]) * mm(); }
                P.set(e.pointerId, [e.clientX, e.clientY]);
                if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (j) s.zoom = Math.min(3, Math.max(.5, s.zoom * d / j)); j = d; }
                this.lukis();
            };
            k.onpointerup = k.onpointercancel = e => { P.delete(e.pointerId); j = 0; };
            k.addEventListener('wheel', e => { e.preventDefault(); this.zoomKe(e.deltaY < 0 ? .04 : -.04); }, { passive: false });
            k.onkeydown = e => { const g = { ArrowLeft: [-.5, 0], ArrowRight: [.5, 0], ArrowUp: [0, -.5], ArrowDown: [0, .5] }[e.key]; if (!g) return; e.preventDefault(); const s = this.ukuran[this.aktif]; s.dx += g[0]; s.dy += g[1]; this.lukis(); };
        }
        gantiBg(v) {
            const a = this.a; a.bebas.hidden = v !== 'lain'; a.contoh.style.background = a.bebas.value;
            this.bg = v === 'lain' ? { id: 'lain', hex: a.bebas.value } : PF.warna.find(w => w.id === v);
            this.lukis();
        }
        progres(t, p) { this.a.progres.hidden = !t; if (!t) return; this.a.ptext.textContent = t; if (p > 0) this.a.pbar.value = p; else this.a.pbar.removeAttribute('value'); }
        galat(t) { this.a.galat.textContent = t || ''; }

        async muat(file) {
            this.galat('');
            let b;
            try { b = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
            catch (e) { this.galat('Foto tidak bisa dibuka. Coba simpan sebagai JPG lalu pilih lagi.'); return; }
            const q = Math.min(1, 2600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
            c.width = Math.max(1, Math.round(b.width * q)); c.height = Math.max(1, Math.round(b.height * q));
            const x = c.getContext('2d', { willReadFrequently: true }); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(b, 0, 0, c.width, c.height); b.close();
            this.kanvasAsli = c; this.kuat = 0; this.radioPj('0').checked = true; this.a.kuatbox.hidden = true;
            this.ukuran.forEach(s => Object.assign(s, { zoom: 1, dx: 0, dy: 0 }));
            const g = x.getImageData(0, 0, c.width, c.height);
            await this.jalankan({ jenis: 'muat', gambar: g }, [g.data.buffer]);
        }
        proses() { if (this.foto) return this.jalankan({ jenis: 'perjelas', kuat: this.kuat, mode: this.mode }); }
        async jalankan(p, tr) {
            const no = this.no = (this.no || 0) + 1; this.sibuk = true; this.el.classList.add('sibuk'); this.progres(TAHAP.siap, 0);
            this.opsi.berubah && this.opsi.berubah();
            try {
                const h = await this.minta(p, tr); if (no !== this.no) return;
                this.pasang(h);
            } catch (e) {
                if (no !== this.no) return;
                if (p.jenis === 'muat') this.foto = null;
                this.galat('Foto gagal diproses: ' + e.message + '. Coba lagi, atau pakai browser Chrome/Safari terbaru.');
            } finally { if (no === this.no) { this.sibuk = false; this.el.classList.remove('sibuk'); this.progres(); this.lukis(); } }
        }
        pasang(h) {
            const k = d => { const c = document.createElement('canvas'); c.width = h.w; c.height = h.h; c.getContext('2d').putImageData(new ImageData(d, h.w, h.h), 0, 0); return c; };
            // baris pertama tempat tubuh menyentuh tepi kiri/kanan foto (agar potongan bahu tidak terlihat)
            const sentuh = x => { for (let y = 0; y < h.h; y++) if (h.potongan[(y * h.w + x) * 4 + 3] > 100) return y / h.h; return 2; };
            const f = this.foto = { w: h.w, h: h.h, kiri: sentuh(1), kanan: sentuh(h.w - 2), kepala: h.kepala, orang: h.orang, potongan: k(h.potongan), asli: k(h.asli) };
            f.dpi = () => { const s = this.ukuran[this.aktif]; if (!s || !s.w) return 999; const r = this.bingkai(s); return h.wDasar * h.detail / (r.w / 25.4); };
        }
        // Letak gambar dalam foto cetak, satuan mm
        bingkai(s) {
            const f = this.foto, k = f.kepala, W = s.w, H = s.h, asli = this.bg.id === 'asli', r = f.w / f.h;
            // t = tinggi seluruh gambar (mm). Kepala ± setengah tinggi pasfoto.
            let t = f.orang ? Math.min(.54 * H / k.t, .62 * W / (k.l * r)) : Math.max(H, W / r);
            // rambut terpotong di foto asli: rapatkan ke tepi atas
            const atas = t => f.orang ? (k.y < .012 ? 0 : .1 * H) - k.y * t : (H - t) / 2, kiri = t => (f.orang ? W / 2 - k.x * t * r : (W - t * r) / 2);
            for (let i = 0; i < 80; i++) {
                const x = kiri(t), y = atas(t), w = t * r;
                const bolongBawah = y + t < H - .01, bolongKiri = x > .01 && (asli || y + f.kiri * t < H), bolongKanan = x + w < W - .01 && (asli || y + f.kanan * t < H);
                if (!(bolongBawah || bolongKiri || bolongKanan)) break;
                t *= 1.02;
            }
            t *= s.zoom;
            const w = t * r;
            let x = W / 2 + (kiri(t / s.zoom) - W / 2) * s.zoom + s.dx, y = H / 2 + (atas(t / s.zoom) - H / 2) * s.zoom + s.dy;
            if (asli) { // foto asli harus menutup penuh
                const u = Math.max(1, W / w, H / t); if (u > 1) return { x: (W - w * u) / 2, y: (H - t * u) / 2, w: w * u, h: t * u };
                x = Math.min(0, Math.max(W - w, x)); y = Math.min(0, Math.max(H - t, y));
            }
            return { x, y, w, h: t };
        }
        render(s, k, c = document.createElement('canvas')) { // k = piksel per mm
            c.width = Math.round(s.w * k); c.height = Math.round(s.h * k);
            const x = c.getContext('2d'), kx = c.width / s.w, ky = c.height / s.h, b = this.bingkai(s);
            x.fillStyle = this.bg.hex || '#fff'; x.fillRect(0, 0, c.width, c.height);
            x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
            const g = this.bg.id === 'asli' ? this.foto.asli : this.terangkan();
            x.drawImage(g, b.x * kx, b.y * ky, b.w * kx, b.h * ky);
            if (this.bg.id === 'asli' && (this.cerah || this.kontras)) { const d = x.getImageData(0, 0, c.width, c.height); this.lut(d.data); x.putImageData(d, 0, 0); }
            return c;
        }
        lut(d) { const T = new Uint8ClampedArray(256), c = 1 + this.kontras / 100, g = Math.pow(2, -this.cerah / 40); for (let i = 0; i < 256; i++) T[i] = (Math.pow(i / 255, g) - .5) * c * 255 + 127.5; for (let i = 0; i < d.length; i += 4) { d[i] = T[d[i]]; d[i + 1] = T[d[i + 1]]; d[i + 2] = T[d[i + 2]]; } }
        terangkan() { // hanya orangnya yang diterangkan, warna background tetap
            const f = this.foto; if (!this.cerah && !this.kontras) return f.potongan;
            const k = this.cerah + '|' + this.kontras; if (f.tk === k) return f.tc;
            const c = f.tc || (f.tc = document.createElement('canvas')); c.width = f.w; c.height = f.h;
            const d = f.potongan.getContext('2d').getImageData(0, 0, f.w, f.h); this.lut(d.data); c.getContext('2d').putImageData(d, 0, 0); f.tk = k; return c;
        }
        lukis() {
            const a = this.a, ada = !!this.foto, s = this.ukuran[this.aktif];
            a.unggah.hidden = ada || this.sibuk; a.wadah.hidden = a.zoombox.hidden = a.ganti.hidden = !ada;
            const sah = s && this.sah(s);
            if (ada && sah) {
                cancelAnimationFrame(this.raf);
                this.raf = requestAnimationFrame(() => {
                    if (!this.foto || !this.sah(s)) return;
                    this.render(s, Math.min(px(s.w), 720) / s.w, a.kanvas); a.wadah.style.setProperty('--rasio', s.w / s.h); a.zoom.value = s.zoom;
                    const d = Math.round(this.foto.dpi()), m = a.mutu; m.hidden = false;
                    const jelas = this.kuat > 0;
                    m.className = 'mutu ' + (jelas || d >= 200 ? 'baik' : d >= 120 ? 'sedang' : 'kurang');
                    m.textContent = !this.foto.orang ? 'Wajah tidak terdeteksi. Atur posisi secara manual atau coba foto lain.' : jelas ? 'Foto sudah diperjelas. Periksa wajahnya sebelum mencetak.' : d >= 200 ? 'Ketajaman foto cukup untuk ukuran ' + namaUkuran(s) + '.' : d >= 120 ? 'Foto agak buram untuk ukuran ini. Coba “Perjelas”.' : 'Foto buram untuk ukuran ini. Coba “Perjelas” atau “Sangat buram”.';
                    if (!this.foto.orang) m.className = 'mutu sedang';
                });
            }
            this.opsi.berubah && this.opsi.berubah();
        }

        // --- Ukuran ---
        sah(s) { return s.w >= 10 && s.h >= 10 && s.w <= 297 && s.h <= 297 && Math.min(s.w, s.h) <= 210 && s.n >= 1 && s.n <= 200; }
        tambah(w, h, n, fokus) {
            const ada = w && this.ukuran.findIndex(s => s.w === w && s.h === h);
            if (w && ada >= 0) { this.aktif = ada; this.daftar(); this.lukis(); return; }
            if (this.ukuran.length >= 6) { this.galat('Maksimal 6 ukuran dalam satu pesanan.'); return; }
            this.ukuran.push({ w, h, n, zoom: 1, dx: 0, dy: 0 }); this.aktif = this.ukuran.length - 1; this.daftar(); this.lukis();
            if (fokus && !w) this.a.daftar.lastElementChild.querySelector('input').focus();
        }
        daftar() {
            const v = x => x ? String(x / 10).replace('.', ',') : '';
            this.a.daftar.innerHTML = this.ukuran.map((s, i) => `<div class="ukuran ${i === this.aktif ? 'aktif' : ''}" data-i="${i}">
<label>Lebar<span><input inputmode="decimal" data-k="w" value="${v(s.w)}" size="4"> cm</span></label><b aria-hidden="true">×</b><label>Tinggi<span><input inputmode="decimal" data-k="h" value="${v(s.h)}" size="4"> cm</span></label>
<label>Jumlah<span><input inputmode="numeric" data-k="n" value="${s.n}" size="3"> foto</span></label><button type="button" class="buang" aria-label="Hapus ukuran ini" ${this.ukuran.length < 2 ? 'hidden' : ''}>Hapus</button></div>`).join('');
            this.a.daftar.querySelectorAll('.ukuran').forEach(d => {
                const i = +d.dataset.i, s = this.ukuran[i];
                const pilih = () => { if (this.aktif === i) return; this.aktif = i; this.a.daftar.querySelectorAll('.ukuran').forEach((e, j) => e.classList.toggle('aktif', i === j)); this.lukis(); };
                d.addEventListener('focusin', pilih); d.onclick = pilih;
                d.querySelectorAll('input').forEach(e => e.oninput = () => {
                    const n = parseFloat(e.value.replace(',', '.')); s[e.dataset.k] = isFinite(n) ? (e.dataset.k === 'n' ? Math.floor(n) : Math.round(n * 10)) : 0;
                    const ok = this.ukuran.every(q => this.sah(q));
                    this.galat(ok ? '' : 'Ukuran 1 sampai 21 × 29,7 cm, jumlah 1 sampai 200.'); this.lukis();
                });
                d.querySelector('.buang').onclick = e => { e.stopPropagation(); this.ukuran.splice(i, 1); this.aktif = Math.min(this.aktif, this.ukuran.length - 1); this.galat(''); this.daftar(); this.lukis(); };
            });
        }
        siap() { return !!this.foto && !this.sibuk && this.ukuran.length > 0 && this.ukuran.every(s => this.sah(s)); }
        item() { return this.ukuran.map((s, i) => ({ key: String(i + 1), w: s.w, h: s.h, n: s.n })); }
        // JPEG siap cetak 300 dpi per ukuran
        async berkas() { const o = {}; for (let i = 0; i < this.ukuran.length; i++) o['item-' + (i + 1) + '.jpg'] = await jpeg(this.render(this.ukuran[i], PF.dpi / 25.4)); return o; }
        async asli() { const c = this.kanvasAsli, q = Math.min(1, 2000 / Math.max(c.width, c.height)), k = document.createElement('canvas'); k.width = Math.round(c.width * q); k.height = Math.round(c.height * q); const x = k.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, k.width, k.height); return jpeg(k, .9); }
    }

    // canvas → JPEG dengan penanda DPI agar terbuka di ukuran cetak yang benar
    async function jpeg(c, q = .95) {
        const b = await new Promise((a, r) => c.toBlob(x => x ? a(x) : r(new Error('Memori perangkat tidak cukup')), 'image/jpeg', q)), u = new Uint8Array(await b.arrayBuffer());
        if (u[2] === 0xff && u[3] === 0xe0 && u[6] === 0x4a) { u[13] = 1; u[14] = u[16] = PF.dpi >> 8; u[15] = u[17] = PF.dpi & 255; }
        return new Blob([u], { type: 'image/jpeg' });
    }
    function unduh(blob, nama) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); }

    window.Pasfoto = { Editor, jpeg, unduh, esc, rp, cm, namaUkuran, $ };
})();
