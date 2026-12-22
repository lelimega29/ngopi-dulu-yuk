// Penata foto di kertas: memilih susunan dengan lembar paling sedikit. Semua satuan mm.
(function (root) {
    'use strict';
    const E = 1e-6;

    // --- Satu ukuran: potongan guillotine rekursif, boleh campur tegak & diputar ---
    function penuhi(W, H, w, h) {
        const memo = new Map();
        const kisi = (A, a, b) => { // posisi potong yang mungkin = kombinasi i*a + j*b
            const s = new Set();
            for (let i = 0; i * a <= A + E; i++) for (let j = 0; i * a + j * b <= A + E; j++) if (i + j) s.add(Math.round((i * a + j * b) * 100) / 100);
            return [...s].filter(v => v <= A / 2 + Math.max(a, b)).sort((x, y) => x - y);
        };
        const cepat = (A, B) => { // satu blok seragam, orientasi terbaik
            const t = Math.floor((A + E) / w) * Math.floor((B + E) / h), r = Math.floor((A + E) / h) * Math.floor((B + E) / w);
            return r > t ? { n: r, rot: true } : { n: t, rot: false };
        };
        function f(A, B, d) {
            const k = A.toFixed(2) + '|' + B.toFixed(2) + '|' + d;
            if (memo.has(k)) return memo.get(k);
            let best = cepat(A, B);
            const batas = Math.floor((A * B + E) / (w * h));
            if (d > 0 && best.n < batas) {
                for (const x of kisi(A, w, h)) {
                    if (x >= A - E) break;
                    const a = f(x, B, d - 1), b = f(A - x, B, d - 1);
                    if (a.n + b.n > best.n) best = { n: a.n + b.n, x, a, b };
                }
                for (const y of kisi(B, w, h)) {
                    if (y >= B - E) break;
                    const a = f(A, y, d - 1), b = f(A, B - y, d - 1);
                    if (a.n + b.n > best.n) best = { n: a.n + b.n, y, a, b };
                }
            }
            memo.set(k, best);
            return best;
        }
        const out = [];
        (function tulis(n, X, Y, A, B) {
            if (n.x) { tulis(n.a, X, Y, n.x, B); tulis(n.b, X + n.x, Y, A - n.x, B); return; }
            if (n.y) { tulis(n.a, X, Y, A, n.y); tulis(n.b, X, Y + n.y, A, B - n.y); return; }
            const pw = n.rot ? h : w, ph = n.rot ? w : h;
            for (let y = 0; y + ph <= B + E; y += ph) for (let x = 0; x + pw <= A + E; x += pw) out.push({ x: X + x, y: Y + y, w: pw, h: ph, rot: n.rot });
        })(f(W, H, Math.min(W, H) / Math.min(w, h) > 14 ? 1 : 3), 0, 0, W, H);
        return out.sort((a, b) => a.y - b.y || a.x - b.x);
    }

    // --- Campur ukuran: MaxRects ---
    function maxrects(urut, W, H, aturan) {
        const lembar = [];
        const baru = () => { const s = { bebas: [{ x: 0, y: 0, w: W, h: H }], isi: [] }; lembar.push(s); return s; };
        const cari = (s, it) => {
            let b = null;
            for (const r of s.bebas) for (const rot of it.w === it.h ? [false] : [false, true]) {
                const w = rot ? it.h : it.w, h = rot ? it.w : it.h;
                if (w > r.w + E || h > r.h + E) continue;
                const sx = r.w - w, sy = r.h - h;
                const n = aturan === 0 ? [r.y + h, r.x] : aturan === 1 ? [Math.min(sx, sy), Math.max(sx, sy)] : aturan === 2 ? [r.w * r.h - w * h, Math.min(sx, sy)] : [r.x + w, r.y];
                if (!b || n[0] < b.n[0] - E || (Math.abs(n[0] - b.n[0]) < E && n[1] < b.n[1] - E)) b = { n, x: r.x, y: r.y, w, h, rot };
            }
            return b;
        };
        for (const it of urut) {
            let s = null, p = null;
            for (const l of lembar) { p = cari(l, it); if (p) { s = l; break; } }
            if (!s) { s = baru(); p = cari(s, it); if (!p) return null; }
            s.isi.push({ key: it.key, x: p.x, y: p.y, w: p.w, h: p.h, rot: p.rot });
            const nb = [];
            for (const r of s.bebas) {
                if (p.x >= r.x + r.w - E || p.x + p.w <= r.x + E || p.y >= r.y + r.h - E || p.y + p.h <= r.y + E) { nb.push(r); continue; }
                if (p.x > r.x + E) nb.push({ x: r.x, y: r.y, w: p.x - r.x, h: r.h });
                if (p.x + p.w < r.x + r.w - E) nb.push({ x: p.x + p.w, y: r.y, w: r.x + r.w - p.x - p.w, h: r.h });
                if (p.y > r.y + E) nb.push({ x: r.x, y: r.y, w: r.w, h: p.y - r.y });
                if (p.y + p.h < r.y + r.h - E) nb.push({ x: r.x, y: p.y + p.h, w: r.w, h: r.y + r.h - p.y - p.h });
            }
            s.bebas = nb.filter((a, i) => !nb.some((b, j) => i !== j && a.x >= b.x - E && a.y >= b.y - E && a.x + a.w <= b.x + b.w + E && a.y + a.h <= b.y + b.h + E &&
                (j < i || a.w < b.w - E || a.h < b.h - E)));
        }
        return lembar.map(l => l.isi);
    }

    // Nilai susunan: lembar tersedikit, lalu lembar terakhir serapat mungkin agar sisa kertasnya utuh
    function nilai(ls, W, H) {
        const l = ls[ls.length - 1];
        const mx = Math.max(...l.map(p => p.x + p.w)) / W, my = Math.max(...l.map(p => p.y + p.h)) / H;
        return ls.length * 10 + Math.min(mx, my) + mx * my * .01;
    }

    /** items: [{key, w, h, n}] · kertas: {w,h} · opsi: {jarak, tepi}
     *  Hasil: {lembar:[[{key,x,y,w,h,rot}]], pakai (0..1), kertas} atau null jika ada foto yang tidak muat */
    function tata(items, kertas, opsi) {
        const g = opsi.jarak || 0, t = opsi.tepi || 0;
        const W = kertas.w - 2 * t + g, H = kertas.h - 2 * t + g;
        const J = items.filter(i => i.n > 0).map(i => ({ key: i.key, w: i.w + g, h: i.h + g, n: i.n }));
        if (!J.length) return { lembar: [], pakai: 0, kertas };
        for (const i of J) if (!((i.w <= W + E && i.h <= H + E) || (i.h <= W + E && i.w <= H + E))) return null;

        // Lembar yang bisa penuh dengan satu ukuran diisi dengan pola terpadat; sisanya dicampur.
        let terbaik = null, skor = Infinity;
        const coba = ls => { if (!ls || !ls.length) return; const s = nilai(ls, W, H); if (s < skor - E) { skor = s; terbaik = ls; } };
        const luas = J.reduce((a, i) => a + i.w * i.h * i.n, 0);
        const batas = Math.ceil(luas / (W * H) - 1e-9);
        const pola = J.map(i => penuhi(W, H, i.w, i.h));
        const acak = (() => { let s = 12345; return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; })();
        const total = J.reduce((a, i) => a + i.n, 0);
        const habis = Date.now() + (total > 150 ? 400 : 250);

        for (const penuh of [true, false]) {
            if (!penuh && total > 250) break;
            const awal = [], sisa = [];
            J.forEach((i, k) => {
                let n = i.n;
                if (penuh) while (n >= pola[k].length) { awal.push(pola[k].map(p => ({ ...p, key: i.key }))); n -= pola[k].length; }
                for (; n > 0; n--) sisa.push(i);
            });
            if (!sisa.length) { coba(awal); continue; }
            // Kandidat: sisa satu ukuran memakai sebagian pola
            const jenis = new Set(sisa);
            if (jenis.size === 1) { const k = J.indexOf(sisa[0]); if (sisa.length <= pola[k].length) coba([...awal, pola[k].slice(0, sisa.length).map(p => ({ ...p, key: sisa[0].key }))]); }
            const kunci = [i => -i.w * i.h, i => -Math.max(i.w, i.h), i => -Math.min(i.w, i.h), i => -(i.w + i.h)];
            for (const k of kunci) for (let a = 0; a < 4; a++) {
                const u = [...sisa].sort((x, y) => k(x) - k(y) || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
                const r = maxrects(u, W, H, a); if (r) coba([...awal, ...r]);
            }
            for (let c = 0; c < 400 && Date.now() < habis && terbaik.length > batas; c++) {
                const u = sisa.map(i => [i, -i.w * i.h * (.6 + .8 * acak())]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
                const r = maxrects(u, W, H, c & 3); if (r) coba([...awal, ...r]);
            }
        }
        const lembar = terbaik.map(l => l.map(p => ({ key: p.key, x: p.x + t, y: p.y + t, w: p.w - g, h: p.h - g, rot: p.rot })));
        const foto = items.reduce((a, i) => a + i.w * i.h * i.n, 0);
        return { lembar, pakai: foto / (lembar.length * kertas.w * kertas.h), kertas };
    }

    /** Bandingkan beberapa kertas; urut dari yang paling hemat (biaya bila semua diisi, jika tidak luas kertas) */
    function banding(items, daftar, opsi) {
        const h = daftar.map(k => tata(items, k, opsi)).filter(r => r && r.lembar.length);
        const uang = daftar.length > 0 && daftar.every(k => k.biaya > 0);
        const b = r => r.lembar.length * (uang ? r.kertas.biaya : r.kertas.w * r.kertas.h);
        return h.sort((x, y) => b(x) - b(y) || x.lembar.length - y.lembar.length);
    }

    // --- PDF ukuran persis (1:1) dengan garis potong ---
    // gambar: { key: {bytes: Uint8Array(JPEG), pw, ph} }
    function pdf(hasil, gambar, opsi) {
        const enc = s => Uint8Array.from(s, c => c.charCodeAt(0) & 255), K = 72 / 25.4, f = v => (v * K).toFixed(3);
        const bagian = [], pos = []; let len = 0;
        const tulis = b => { if (typeof b === 'string') b = enc(b); bagian.push(b); len += b.length; };
        const obj = (n, ...isi) => { pos[n] = len; tulis(n + ' 0 obj\n'); isi.forEach(tulis); tulis('\nendobj\n'); };
        const keys = Object.keys(gambar), P = hasil.kertas, L = hasil.lembar.length;
        const idG = i => 3 + i, idH = i => 3 + keys.length + i * 2;
        tulis('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
        obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>');
        obj(2, `<< /Type /Pages /Count ${L} /Kids [${hasil.lembar.map((_, i) => idH(i) + ' 0 R').join(' ')}] >>`);
        keys.forEach((k, i) => { const g = gambar[k]; obj(idG(i), `<< /Type /XObject /Subtype /Image /Width ${g.pw} /Height ${g.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${g.bytes.length} >>\nstream\n`, g.bytes, '\nendstream'); });
        hasil.lembar.forEach((l, i) => {
            let s = '';
            for (const p of l) {
                const x = f(p.x), y = f(P.h - p.y - p.h);
                s += p.rot ? `q 0 ${f(p.h)} ${f(-p.w)} 0 ${f(p.x + p.w)} ${y} cm /G${keys.indexOf(String(p.key))} Do Q\n`
                    : `q ${f(p.w)} 0 0 ${f(p.h)} ${x} ${y} cm /G${keys.indexOf(String(p.key))} Do Q\n`;
                if (opsi.garis) s += `0.6 G 0.25 w ${x} ${y} ${f(p.w)} ${f(p.h)} re S\n`;
            }
            obj(idH(i), `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(P.w)} ${f(P.h)}] /Contents ${idH(i) + 1} 0 R /Resources << /XObject << ${keys.map((_, k) => `/G${k} ${idG(k)} 0 R`).join(' ')} >> >> >>`);
            obj(idH(i) + 1, `<< /Length ${s.length} >>\nstream\n${s}endstream`);
        });
        const n = pos.length, x = len;
        tulis(`xref\n0 ${n}\n0000000000 65535 f \n` + pos.slice(1).map(p => String(p).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
        const out = new Uint8Array(len); let o = 0;
        for (const b of bagian) { out.set(b, o); o += b.length; }
        return out;
    }

    root.Tata = { tata, banding, pdf };
    if (typeof module === 'object' && module.exports) module.exports = root.Tata;
})(typeof self !== 'undefined' ? self : globalThis);
