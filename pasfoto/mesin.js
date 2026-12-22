// Web Worker: hapus background (MODNet) & perjelas foto (Real-ESRGAN). Semua di perangkat, foto tidak dikirim ke mana pun.
importScripts('/vendor/pasfoto/ort.wasm.min.js');
ort.env.wasm.wasmPaths = '/vendor/pasfoto/';
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1;
ort.env.logLevel = 'error';

const kabar = (tahap, p) => postMessage({ jenis: 'progres', tahap, p });
const sesi = {};
async function ambil(url, tahap) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('Gagal mengunduh model (' + r.status + ')');
    const total = +r.headers.get('content-length') || 0;
    if (!r.body || !total) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), b = []; let n = 0;
    for (; ;) { const { done, value } = await rd.read(); if (done) break; b.push(value); n += value.length; kabar(tahap, Math.min(1, n / total)); }
    const o = new Uint8Array(n); let k = 0; for (const x of b) { o.set(x, k); k += x.length; }
    return o;
}
const model = nama => sesi[nama] || (sesi[nama] = ambil('/vendor/pasfoto/' + nama + '.onnx', 'unduh')
    .then(b => ort.InferenceSession.create(b, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }))
    .catch(e => { delete sesi[nama]; throw e; }));

// Gambar = {w,h,c,d:Float32Array} selang-seling, nilai 0..1
const gbr = (w, h, c) => ({ w, h, c, d: new Float32Array(w * h * c) });
function dariRGBA(id) { const g = gbr(id.width, id.height, 3), s = id.data; for (let i = 0, j = 0; i < s.length; i += 4) { g.d[j++] = s[i] / 255; g.d[j++] = s[i + 1] / 255; g.d[j++] = s[i + 2] / 255; } return g; }
function sumbu(src, dst) { // bobot segitiga: perkecil = rata-rata area, perbesar = bilinear
    const r = src / dst, s = Math.max(1, r), out = [];
    for (let i = 0; i < dst; i++) {
        const c = (i + .5) * r - .5, a = Math.ceil(c - s), b = Math.floor(c + s), k = [], w = []; let t = 0;
        for (let j = a; j <= b; j++) { const v = 1 - Math.abs(j - c) / s; if (v > 0) { k.push(Math.min(src - 1, Math.max(0, j))); w.push(v); t += v; } }
        out.push([k, w.map(v => v / t)]);
    }
    return out;
}
function ubah(g, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    if (w === g.w && h === g.h) return g;
    const c = g.c, t = gbr(w, g.h, c), o = gbr(w, h, c), X = sumbu(g.w, w), Y = sumbu(g.h, h);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < w; x++) { const [k, b] = X[x]; for (let q = 0; q < c; q++) { let v = 0; for (let i = 0; i < k.length; i++) v += g.d[(y * g.w + k[i]) * c + q] * b[i]; t.d[(y * w + x) * c + q] = v; } }
    const n = w * c;
    for (let y = 0; y < h; y++) { const [k, b] = Y[y], q = y * n; for (let i = 0; i < k.length; i++) { const p = k[i] * n, f = b[i]; for (let x = 0; x < n; x++) o.d[q + x] += t.d[p + x] * f; } }
    return o;
}
function potong(g, x, y, w, h) { const o = gbr(w, h, g.c); for (let i = 0; i < h; i++) o.d.set(g.d.subarray(((y + i) * g.w + x) * g.c, ((y + i) * g.w + x + w) * g.c), i * w * g.c); return o; }
function kotak(d, w, h, r) { // box blur satu kanal
    const t = new Float32Array(w * h), o = new Float32Array(w * h);
    for (let y = 0; y < h; y++) { let s = 0, n = 0; const p = y * w; for (let x = 0; x < Math.min(r, w); x++) { s += d[p + x]; n++; } for (let x = 0; x < w; x++) { if (x + r < w) { s += d[p + x + r]; n++; } if (x - r - 1 >= 0) { s -= d[p + x - r - 1]; n--; } t[p + x] = s / n; } }
    const s = new Float32Array(w); let n = 0;
    for (let y = 0; y < Math.min(r, h); y++) { n++; for (let x = 0; x < w; x++) s[x] += t[y * w + x]; }
    for (let y = 0; y < h; y++) {
        if (y + r < h) { n++; for (let x = 0; x < w; x++) s[x] += t[(y + r) * w + x]; }
        if (y - r - 1 >= 0) { n--; for (let x = 0; x < w; x++) s[x] -= t[(y - r - 1) * w + x]; }
        for (let x = 0; x < w; x++) o[y * w + x] = s[x] / n;
    }
    return o;
}
const terang = g => { const o = new Float32Array(g.w * g.h); for (let i = 0, j = 0; i < o.length; i++, j += 3) o[i] = .299 * g.d[j] + .587 * g.d[j + 1] + .114 * g.d[j + 2]; return o; };
const jepit = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

async function matte(g) {
    // MODNet gagal pada foto buram/kecil (kepala bisa ikut terhapus), jadi pertajam dulu masukannya
    const ef = Math.min(g.w, g.h) * detail(g, { x: .5, y: 0, t: 1, l: 1 / 1.2 });
    if (ef < 480) g = await perjelas(g, Math.min(1, Math.max(ef, 128) / Math.min(g.w, g.h)), 320, 'potong');
    const s = await model('modnet');
    const k = Math.min(512 / Math.min(g.w, g.h), 896 / Math.max(g.w, g.h)), b32 = v => Math.max(32, Math.round(v * k / 32) * 32);
    const i = ubah(g, b32(g.w), b32(g.h)), n = i.w * i.h, x = new Float32Array(n * 3);
    for (let p = 0; p < n; p++) for (let c = 0; c < 3; c++) x[c * n + p] = i.d[p * 3 + c] * 2 - 1;
    const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, i.h, i.w]) });
    const y = r[s.outputNames[0]], a = gbr(i.w, i.h, 1); a.d.set(y.data); y.dispose && y.dispose();
    return a;
}

// Letak kepala dari bentuk siluet: puncak rambut → titik tersempit (leher) sebelum bahu melebar
function kepala(a) {
    const { w, h, d } = a, L = [], T = [];
    for (let y = 0; y < h; y++) { let n = 0, s = 0; for (let x = 0; x < w; x++) if (d[y * w + x] > .5) { n++; s += x; } L.push(n); T.push(n ? s / n : 0); }
    const min = w * .025;
    let y0 = 0; while (y0 < h && !(L[y0] > min && L[Math.min(h - 1, y0 + 3)] > min)) y0++;
    if (y0 >= h - 8) return null;
    const S = L.map((_, i) => { let s = 0, n = 0; for (let j = -2; j <= 2; j++) if (L[i + j] !== undefined) { s += L[i + j]; n++; } return s / n; });
    let puncak = y0, leher = 0;
    for (let y = y0; y < h; y++) {
        if (S[y] > S[puncak]) {
            // melebar lagi setelah menyempit jelas = bahu
            let m = puncak; for (let j = puncak; j <= y; j++) if (S[j] < S[m]) m = j;
            if (S[m] < S[puncak] * .88 && m - y0 > S[puncak] * .6) { leher = m; break; }
            puncak = y;
        }
    }
    let tinggi, lebar, cx;
    if (leher) { lebar = S[puncak]; tinggi = leher - y0; cx = 0; let n = 0; for (let y = y0; y < leher; y++) { cx += T[y] * L[y]; n += L[y]; } cx /= n; }
    else { // rambut panjang / hijab: tidak ada leher; pakai bahu (lebar naik cepat) atau perkiraan
        const mak = Math.max(...S); let y = y0; while (y < h - 1 && S[y] < mak * .5) y++;
        tinggi = Math.min(h - y0, Math.max((y - y0) * 1.35, S[y] * 1.1)); lebar = tinggi * .78;
        let s = 0, n = 0; for (let q = y0; q < Math.min(h, y0 + tinggi * .7); q++) { s += T[q] * L[q]; n += L[q]; } cx = s / n;
    }
    tinggi = Math.min(tinggi, lebar * 1.65);
    return { x: cx / w, y: y0 / h, t: tinggi / h, l: lebar / w };
}

// Tutup lubang di wajah: area kosong yang terkurung siluet dan menyentuh bagian tengah kepala
function tambal(a, k) {
    const { w, h, d } = a, L = new Uint8Array(w * h), q = [];
    const isi = (i, t) => { if (!L[i] && d[i] < .9) { L[i] = t; q.push(i); } };
    const alir = t => { while (q.length) { const i = q.pop(), x = i % w; if (x) isi(i - 1, t); if (x < w - 1) isi(i + 1, t); if (i >= w) isi(i - w, t); if (i < w * h - w) isi(i + w, t); } };
    for (let x = 0; x < w; x++) { isi(x, 1); isi((h - 1) * w + x, 1); }
    for (let y = 0; y < h; y++) { isi(y * w, 1); isi(y * w + w - 1, 1); }
    alir(1);
    const x1 = Math.max(0, Math.round((k.x - k.l * .35) * w)), x2 = Math.min(w, Math.round((k.x + k.l * .35) * w)), y1 = Math.round((k.y + k.t * .15) * h), y2 = Math.min(h, Math.round((k.y + k.t * .9) * h));
    for (let y = y1; y < y2; y++) for (let x = x1; x < x2; x++) isi(y * w + x, 2);
    alir(2);
    for (let i = 0; i < L.length; i++) if (L[i] === 2) d[i] = 1;
}

// Resolusi yang benar-benar terisi detail: skala terkecil yang bila dikecilkan lalu dibesarkan nyaris tak berubah
function detail(g, k) {
    const x = Math.max(0, Math.round((k.x - k.l * .6) * g.w)), y = Math.max(0, Math.round(k.y * g.h));
    const p = potong(g, x, y, Math.max(8, Math.min(g.w - x, Math.round(k.l * 1.2 * g.w))), Math.max(8, Math.min(g.h - y, Math.round(k.t * g.h))));
    const l = { w: p.w, h: p.h, c: 1, d: terang(p) };
    let baik = 1;
    for (const s of [.8, .65, .5, .4, .32, .25, .18]) {
        if (Math.min(l.w, l.h) * s < 12) break;
        const b = ubah(ubah(l, l.w * s, l.h * s), l.w, l.h); let e = 0;
        for (let i = 0; i < l.d.length; i++) { const v = l.d[i] - b.d[i]; e += v * v; }
        if (Math.sqrt(e / l.d.length) > .0075) break;
        baik = s;
    }
    return baik;
}

async function perjelas(g, skala, maks = 480, tahap = 'perjelas') {
    const s = await model('perjelas');
    let k = skala * Math.min(1, maks / (Math.max(g.w, g.h) * skala));
    k = Math.max(k, Math.min(1, 96 / Math.min(g.w, g.h)));
    const i = ubah(g, g.w * k, g.h * k), o = gbr(i.w * 4, i.h * 4, 3), U = 128, T = 10;
    const nx = Math.ceil(i.w / U), ny = Math.ceil(i.h / U); let n = 0;
    kabar(tahap, 0);
    for (let ty = 0; ty < ny; ty++) for (let tx = 0; tx < nx; tx++) {
        const x0 = tx * U, y0 = ty * U, x1 = Math.min(i.w, x0 + U), y1 = Math.min(i.h, y0 + U);
        const a = Math.max(0, x0 - T), b = Math.max(0, y0 - T), W = Math.min(i.w, x1 + T) - a, H = Math.min(i.h, y1 + T) - b, m = W * H;
        const x = new Float32Array(m * 3);
        for (let y = 0; y < H; y++) for (let q = 0; q < W; q++) for (let c = 0; c < 3; c++) x[c * m + y * W + q] = jepit(i.d[((b + y) * i.w + a + q) * 3 + c]);
        const r = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, 3, H, W]) });
        const t = r[s.outputNames[0]], y4 = t.data, m4 = m * 16;
        for (let y = y0 * 4; y < y1 * 4; y++) for (let q = x0 * 4; q < x1 * 4; q++) { const p = (y - b * 4) * W * 4 + q - a * 4, z = (y * o.w + q) * 3; for (let c = 0; c < 3; c++) o.d[z + c] = jepit(y4[c * m4 + p]); }
        t.dispose && t.dispose();
        kabar(tahap, ++n / (nx * ny));
    }
    return o;
}

// Haluskan tepi mengikuti rambut asli, lalu buang sisa warna background lama dari tepi
function guntingan(g, a0) {
    const { w, h } = g, n = w * h, a = ubah(a0, w, h).d, I = terang(g);
    const r = Math.max(2, Math.round(Math.max(w, h) / 260)), e = 4e-4;
    const f = (p, q) => { const t = new Float32Array(n); for (let i = 0; i < n; i++) t[i] = p[i] * q[i]; return kotak(t, w, h, r); };
    const mI = kotak(I, w, h, r), mp = kotak(a, w, h, r), Ip = f(I, a), II = f(I, I), A = new Float32Array(n), B = new Float32Array(n);
    for (let i = 0; i < n; i++) { A[i] = (Ip[i] - mI[i] * mp[i]) / (II[i] - mI[i] * mI[i] + e); B[i] = mp[i] - A[i] * mI[i]; }
    const mA = kotak(A, w, h, r), mB = kotak(B, w, h, r), al = new Float32Array(n);
    for (let i = 0; i < n; i++) { const v = a[i] < .02 ? 0 : a[i] > .985 ? 1 : .5 * a[i] + .5 * jepit(mA[i] * I[i] + mB[i]); al[i] = jepit((v - .08) / .86); }
    const R = Math.max(4, Math.round(Math.max(w, h) / 90)), o = new Uint8ClampedArray(n * 4), ba = kotak(al, w, h, R);
    for (let c = 0; c < 3; c++) {
        const F = new Float32Array(n), G = new Float32Array(n);
        for (let i = 0; i < n; i++) { const v = g.d[i * 3 + c]; F[i] = v * al[i]; G[i] = v * (1 - al[i]); }
        const bF = kotak(F, w, h, R), bG = kotak(G, w, h, R);
        for (let i = 0; i < n; i++) { const x = al[i], v = g.d[i * 3 + c]; if (x > .995 || x < .003) { o[i * 4 + c] = v * 255; continue; } const q = bF[i] / (ba[i] + 1e-5), z = bG[i] / (1 - ba[i] + 1e-5); o[i * 4 + c] = jepit(q + x * (v - x * q - (1 - x) * z)) * 255; }
    }
    for (let i = 0; i < n; i++) o[i * 4 + 3] = al[i] * 255 + .5;
    return o;
}

let S = null; // {dasar, alfa, kep, jelas:{skala:gambar}}
function hasil(kuat, mode) {
    let g = S.dasar;
    if (kuat > 0 && S.jelas[mode]) {
        const j = S.jelas[mode], d = ubah(g, j.w, j.h), o = gbr(j.w, j.h, 3);
        for (let i = 0; i < o.d.length; i++) o.d[i] = d.d[i] + (j.d[i] - d.d[i]) * kuat;
        g = o;
    }
    const potongan = guntingan(g, S.alfa), asli = new Uint8ClampedArray(g.w * g.h * 4);
    for (let i = 0, j = 0; i < asli.length; i += 4) { asli[i] = g.d[j++] * 255; asli[i + 1] = g.d[j++] * 255; asli[i + 2] = g.d[j++] * 255; asli[i + 3] = 255; }
    // px detail = resolusi efektif sebelum/sesudah diperjelas
    return { w: g.w, h: g.h, potongan, asli, kepala: S.kep, detail: S.detail, wDasar: S.dasar.w, orang: S.orang };
}

onmessage = async ({ data: m }) => {
    try {
        if (m.jenis === 'muat') {
            S = null;
            kabar('siap', 0);
            let g = dariRGBA(m.gambar);
            await model('modnet');
            kabar('potong', .2);
            let a = await matte(g), k = kepala(a), tot = 0;
            for (const v of a.d) tot += v;
            const orang = !!k && tot / a.d.length > .03;
            if (!orang) k = { x: .5, y: .1, t: .5, l: .5 };
            kabar('potong', .6);
            // Potong di sekitar kepala lalu ulangi pada resolusi lebih tinggi
            const T = k.t * g.h, cx = k.x * g.w, y0 = k.y * g.h;
            const x1 = Math.max(0, Math.floor(cx - 3 * T)), x2 = Math.min(g.w, Math.ceil(cx + 3 * T)), y1 = Math.max(0, Math.floor(y0 - T)), y2 = Math.min(g.h, Math.ceil(y0 + 6 * T));
            if (orang && (x2 - x1) * (y2 - y1) < g.w * g.h * .75) {
                g = potong(g, x1, y1, x2 - x1, y2 - y1); a = await matte(g); k = kepala(a) || { x: (cx - x1) / g.w, y: (y0 - y1) / g.h, t: T / g.h, l: k.l * m.gambar.width / g.w };
            }
            if (orang) tambal(a, k);
            const q = Math.min(1, 1600 / Math.max(g.w, g.h));
            if (q < 1) g = ubah(g, g.w * q, g.h * q);
            kabar('potong', .85);
            S = { dasar: g, alfa: a, kep: k, orang, detail: detail(g, k), jelas: {} };
            kirim(m.id, hasil(0));
        } else if (m.jenis === 'perjelas') {
            if (!S) throw new Error('Belum ada foto');
            const s = S;
            if (m.kuat > 0 && !s.jelas[m.mode]) { const j = await perjelas(s.dasar, m.mode === 'kuat' ? Math.min(.5, s.detail * .75) : s.detail); if (S !== s) return; s.jelas[m.mode] = j; }
            kirim(m.id, hasil(m.kuat, m.mode));
        }
    } catch (e) { postMessage({ jenis: 'gagal', id: m.id, pesan: e && e.message || String(e) }); }
};
const kirim = (id, h) => postMessage({ jenis: 'hasil', id, hasil: h }, [h.potongan.buffer, h.asli.buffer]);
