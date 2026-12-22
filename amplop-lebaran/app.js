{
const $ = (i) => document.getElementById(i);
const clamp = (v, a, z) => Math.min(z, Math.max(a, v));
const FONT = '"Titan One","Arial Black",sans-serif', BODYF = '"Baloo 2","Trebuchet MS",sans-serif';
/* ukuran dalam mm. net 'v' = depan di atas belakang, 'h' = berdampingan */
const SIZES = {
  kecil: { W: 70, H: 100, net: 'v', n: 'Mini 7 × 10 cm', i: 'Uang dilipat dua.' },
  std: { W: 80, H: 120, net: 'v', n: 'Standar 8 × 12 cm', i: 'Uang dilipat dua, ukuran paling umum.' },
  pjg: { W: 85, H: 165, net: 'h', n: 'Panjang 8,5 × 16,5 cm', i: 'Uang masuk tanpa dilipat.' },
};
const PAPERS = { a4: [210, 297, 'A4 (21 × 29,7 cm)'], f4: [215, 330, 'F4 / Folio (21,5 × 33 cm)'], a3: [329, 483, 'A3+ (32,9 × 48,3 cm, percetakan)'] };
const SCENES = { duo: 'Depan & belakang', fan: 'Kipas', open: 'Isi uang', pack: 'Paket jual' };
const BGS = ['auto', '#ffffff', '#ffe08a', '#ffc3d3', '#a9def5', '#b8e6bf', '#2c3b6e'];
const BL = 2, FLAP = 26, TAB = 8, MARGIN = 5;

/* ---------- data tersimpan ---------- */
const KEY = 'amplop-lebaran-v1';
let st = { sel: 'd1', size: 'std', scene: 'duo', bg: 'auto', greet: 'Selamat Idul Fitri', shop: '', pack: 10, lines: true, cut: true, paper: 'a4', cat: 'Semua', txt: {}, cart: {} };
try { st = { ...st, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch {} };
let ups = [];                       // desain unggahan
let memOnly = false;
const idb = new Promise((ok) => { try { const q = indexedDB.open('amplop-lebaran', 1); q.onupgradeneeded = () => q.result.createObjectStore('up', { keyPath: 'id' }); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch { ok(null); } });
async function dbDo(mode, fn) { const d = await idb; if (!d) { memOnly = true; return null; } return new Promise((ok) => { try { const t = d.transaction('up', mode), q = fn(t.objectStore('up')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => { memOnly = true; ok(null); }; } catch { memOnly = true; ok(null); } }); }
const putUp = (u) => dbDo('readwrite', (s) => s.put({ id: u.id, name: u.name, blob: u.blob, back: u.back || null, c1: u.c1, fit: u.fit, zoom: u.zoom, x: u.x, y: u.y }));

const all = () => [...ups, ...DESIGNS];
const get = (id) => all().find((d) => d.id === id) || DESIGNS[0];
let mt; const say = (t, keep) => { $('msg').textContent = t; clearTimeout(mt); if (!keep) mt = setTimeout(() => $('msg').textContent = '', 4500); };

/* ---------- menggambar panel ---------- */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
const svgImg = (svg) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
const geo = (size) => { const z = SIZES[size]; return { ...z, uH: 400 * z.H / z.W, bl: BL * 400 / z.W }; };
const lum = (h) => { const n = parseInt(h.slice(1), 16); return (.3 * (n >> 16) + .59 * (n >> 8 & 255) + .11 * (n & 255)) / 255; };
const shade = (h, k) => { const n = parseInt(h.slice(1), 16), t = k > 0 ? 255 : 0, f = Math.abs(k); return '#' + [n >> 16, n >> 8 & 255, n & 255].map((v) => Math.round(v + (t - v) * f).toString(16).padStart(2, '0')).join(''); };

function title(x, d, H) {
  const text = (st.txt[d.id] ?? d.text).trim(); if (!text) return;
  const ls = text.split('\n').map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const boxH = H * .29, meas = ls.map((s) => { x.font = `100px ${FONT}`; return x.measureText(s).width; });
  let fs = meas.map((w) => Math.min(74, 34000 / w));
  const tot = fs.reduce((a, v) => a + v * 1.06, 0); if (tot > boxH) fs = fs.map((f) => f * boxH / tot);
  let y = 30 + (boxH - Math.min(tot, boxH)) / 2;
  const dark = d.tc.toLowerCase() === '#fff' || d.tc.toLowerCase() === '#ffe14d' || d.tc === '#a8ff7a';
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.lineJoin = 'round';
  ls.forEach((s, i) => {
    const f = fs[i]; y += f * 1.06;
    x.save(); x.translate(200, y - f * .2); x.rotate((i % 2 ? 1 : -1) * .025); x.font = `${f}px ${FONT}`;
    x.strokeStyle = x.fillStyle = dark ? K : '#fff'; x.lineWidth = f * .24; x.strokeText(s, 0, 0);
    if (dark) { x.strokeText(s, 0, f * .07); }
    x.fillStyle = d.tc; x.fillText(s, 0, 0); x.restore();
  });
}
function pill(x, text, cy, size, fg, bg) {
  if (!text) return; x.font = `700 ${size}px ${BODYF}`; let w = x.measureText(text).width; if (w > 320) { size *= 320 / w; x.font = `700 ${size}px ${BODYF}`; w = 320; }
  x.fillStyle = bg; x.beginPath(); x.roundRect(200 - w / 2 - 18, cy - size * .82, w + 36, size * 1.64, size); x.fill();
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 200, cy + size * .07);
}
function place(x, d, im, H, bl) {
  const w = 400 + 2 * bl, h = H + 2 * bl, s = (d.fit === 'contain' ? Math.min(400 / im.width, H / im.height) : Math.max(w / im.width, h / im.height)) * d.zoom;
  const iw = im.width * s, ih = im.height * s;
  x.fillStyle = d.c1; x.fillRect(-bl, -bl, w, h);
  const mx = Math.max(Math.abs(w - iw) / 2, d.zoom === 1 && d.fit === 'cover' ? 0 : 40), my = Math.max(Math.abs(h - ih) / 2, d.zoom === 1 && d.fit === 'cover' ? 0 : 40);
  x.drawImage(im, 200 - iw / 2 + d.x * mx, H / 2 - ih / 2 + d.y * my, iw, ih);
}
const imgOf = async (d, k) => { const f = '_' + k; if (!d[f]) { const u = URL.createObjectURL(d[k]); d[f] = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = u; }); } return d[f]; };
/* side: 'front' | 'back'; pxmm = piksel per mm; bleed termasuk bila bleed=true */
async function panel(d, side, size, pxmm, bleed) {
  const g = geo(size), bl = bleed ? g.bl : 0, u = pxmm * g.W / 400, c = mk((400 + 2 * bl) * u, (g.uH + 2 * bl) * u), x = c.getContext('2d');
  const inUnits = () => x.setTransform(u, 0, 0, u, bl * u, bl * u);
  if (d.blob && (side === 'front' || d.back)) { const im = await imgOf(d, side === 'front' ? 'blob' : 'back'); inUnits(); place(x, side === 'front' ? d : { ...d, fit: 'cover', zoom: 1, x: 0, y: 0 }, im, g.uH, bl); }
  else {
    const dd = d.blob ? { ...d, c2: shade(d.c1, lum(d.c1) > .75 ? -.12 : .22) } : d;
    x.drawImage(await svgImg((side === 'front' ? frontSVG : backSVG)(dd, g.uH, bl, c.width)), 0, 0, c.width, c.height); inUnits();
  }
  if (side === 'front' && !d.blob) { title(x, d, g.uH); pill(x, st.greet, g.uH - 34, 22, K, '#fffffff0'); }
  if (side === 'back') {
    if (st.lines) {
      const y = g.uH * .62, h = 118; x.fillStyle = '#fff'; x.strokeStyle = K; x.lineWidth = 5; x.beginPath(); x.roundRect(52, y, 296, h, 20); x.fill(); x.stroke();
      x.fillStyle = K; x.font = `700 22px ${BODYF}`; x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.lineWidth = 2.5; x.setLineDash([2, 7]); x.lineCap = 'round';
      [['Untuk', 46], ['Dari', 92]].forEach(([t, o]) => { x.fillText(t, 74, y + o); x.beginPath(); x.moveTo(144, y + o + 2); x.lineTo(326, y + o + 2); x.stroke(); }); x.setLineDash([]);
    }
    pill(x, st.shop, g.uH - 34, 18, K, '#fffffff0');
  }
  return c;
}

/* ---------- pola potong (mm) ---------- */
function net(size) {
  const { W, H, net: k } = SIZES[size], t = TAB, f = FLAP, q = 7;
  if (k === 'v') {
    const a = f + H, z = f + 2 * H;
    return { w: W + 2 * t, h: z, front: [t, f], back: [t, a], rot: true, flap: [t, W],
      cut: [[t, f], [t + q, 3], [t + q + 3, 0], [t + W - q - 3, 0], [t + W - q, 3], [t + W, f], [t + W, a], [t + W + t, a + 5], [t + W + t, z - 5], [t + W, z], [t, z], [0, z - 5], [0, a + 5], [t, a]],
      fold: [[t, f, t + W, f], [t, a, t + W, a], [t, a, t, z], [t + W, a, t + W, z]] };
  }
  const a = f + H, b = t + W, e2 = t + 2 * W;
  return { w: e2, h: a + 12, front: [b, f], back: [t, f], rot: false, flap: [b, W],
    cut: [[0, f + 5], [t, f], [b, f], [b + q, 3], [b + q + 3, 0], [e2 - q - 3, 0], [e2 - q, 3], [e2, f], [e2, a], [e2 - 5, a + 12], [b + 5, a + 12], [b, a], [t, a], [0, a - 5]],
    fold: [[t, f, t, a], [b, f, b, a], [b, f, e2, f], [b, a, e2, a]] };
}
const flapArt = (x, d, x0, y0, W, m) => { // hiasan tutup, y0 = garis lipat, tutup ke atas
  const c2 = d.c2 || shade(d.c1, lum(d.c1) > .75 ? -.12 : .22);
  x.fillStyle = c2; x.beginPath(); x.moveTo(x0, y0); x.lineTo(x0 + W, y0); x.lineTo(x0 + W, y0 - FLAP - m); x.lineTo(x0, y0 - FLAP - m); x.fill();
  x.fillStyle = d.c1; for (let i = 0; i < 7; i++) { x.beginPath(); x.arc(x0 + W * (i + .5) / 7, y0 - 5, 1.5, 0, 7); x.fill(); }
  x.save(); x.translate(x0 + W / 2, y0 - FLAP * .6); x.rotate(Math.PI); x.fillStyle = '#ffd84a'; x.strokeStyle = K; x.lineWidth = .9; x.lineJoin = 'round'; x.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r0 = i % 2 ? 2.9 : 6; x.lineTo(r0 * Math.cos(a), r0 * Math.sin(a)); } x.closePath(); x.fill(); x.stroke(); x.restore();
};
async function netCanvas(d, size, m) {
  const n = net(size), { W, H } = SIZES[size], c = mk((n.w + 2 * BL) * m, (n.h + 2 * BL) * m), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.setTransform(m, 0, 0, m, BL * m, BL * m);
  const path = () => { x.beginPath(); n.cut.forEach((a) => x.lineTo(a[0], a[1])); x.closePath(); };
  x.save(); path(); x.fillStyle = x.strokeStyle = d.c1; x.lineWidth = 2 * BL; x.lineJoin = 'miter'; x.fill(); x.stroke();
  // batasi gambar ke pola + bleed
  const reg = new Path2D(); reg.rect(n.front[0] - (n.rot ? BL : 0), FLAP, W + (n.rot ? 2 * BL : BL), H);
  x.save(); x.clip(reg); x.drawImage(await panel(d, 'front', size, m, true), n.front[0] - BL, n.front[1] - BL, W + 2 * BL, H + 2 * BL); x.restore();
  const bk = await panel(d, 'back', size, m, true);
  x.save(); const r2 = new Path2D(); r2.rect(n.back[0], n.back[1] - (n.rot ? 0 : BL), W, H + (n.rot ? BL : 2 * BL)); x.clip(r2);
  if (n.rot) { x.translate(n.back[0] + W / 2, n.back[1] + H / 2); x.rotate(Math.PI); x.drawImage(bk, -W / 2 - BL, -H / 2 - BL, W + 2 * BL, H + 2 * BL); } else x.drawImage(bk, n.back[0] - BL, n.back[1] - BL, W + 2 * BL, H + 2 * BL);
  x.restore();
  const fp = n.cut.filter((a) => a[1] < FLAP + .01 && a[0] >= n.flap[0] && a[0] <= n.flap[0] + W);
  x.save(); const g = new Path2D(); fp.forEach((a) => g.lineTo(a[0], a[1])); g.closePath(); x.lineWidth = 2 * BL; x.strokeStyle = d.c2 || shade(d.c1, lum(d.c1) > .75 ? -.12 : .22);
  const top = new Path2D(); top.rect(n.flap[0] - BL, -BL, W + 2 * BL, FLAP + BL); x.clip(top); x.stroke(g); x.clip(g); flapArt(x, d, n.flap[0], FLAP, W, BL); x.restore();
  x.restore(); return c;
}
/* tanda lipat: garis pendek di luar garis potong */
const ticks = (n) => n.fold.flatMap(([a, b, c, d]) => { const l = Math.hypot(c - a, d - b), ux = (c - a) / l, uy = (d - b) / l; return [[a, b, a - ux * BL, b - uy * BL], [c, d, c + ux * BL, d + uy * BL]]; });
function layout(size, paper) {
  const n = net(size), w = n.w + 2 * BL, h = n.h + 2 * BL, [pw, ph] = PAPERS[paper], aw = pw - 2 * MARGIN + .01, ah = ph - 2 * MARGIN + .01;
  const f = (a, b) => [Math.floor(aw / a), Math.floor(ah / b)], u = f(w, h), v = f(h, w), rot = v[0] * v[1] > u[0] * u[1], [nx, ny] = rot ? v : u, cw = rot ? h : w, ch = rot ? w : h;
  const ox = (pw - nx * cw) / 2, oy = (ph - ny * ch) / 2, cells = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cells.push([ox + i * cw, oy + j * ch]);
  return { n, w, h, pw, ph, rot, cells };
}
const jobs = () => Object.entries(st.cart).flatMap(([id, q]) => all().some((d) => d.id === id) ? Array(q).fill(id) : []);

/* ---------- PDF ---------- */
async function makePDF() {
  const L0 = layout(st.size, st.paper), js = jobs(), per = L0.cells.length, enc = new TextEncoder(), parts = [], off = []; let len = 0;
  const push = (v) => { const b = typeof v === 'string' ? enc.encode(v) : v; parts.push(b); len += b.length; };
  const obj = (i, s, bin) => { off[i] = len; push(`${i} 0 obj\n${s}`); if (bin) { push('\nstream\n'); push(bin); push('\nendstream'); } push('\nendobj\n'); };
  push('%PDF-1.4\n'); push(new Uint8Array([37, 226, 227, 207, 211, 10]));
  const ids = [...new Set(js)], im = {}; let no = 3;
  for (const [i, id] of ids.entries()) {
    say(`Menyiapkan desain ${i + 1} dari ${ids.length}…`, true); await new Promise((r0) => setTimeout(r0));
    const c = await netCanvas(get(id), st.size, 300 / 25.4), bl = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', .93)), by = new Uint8Array(await bl.arrayBuffer());
    im[id] = no; obj(no++, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${by.length} >>`, by); c.width = 0;
  }
  const k = 72 / 25.4, N = (v) => v.toFixed(3), kids = [], { n, w, h, pw, ph, rot } = L0;
  for (let i = 0; i < js.length; i += per) {
    const page = js.slice(i, i + per); let s = `${N(k)} 0 0 ${N(k)} 0 0 cm\n`;
    page.forEach((id, j) => {
      const [x, y] = L0.cells[j], pt = (a, b) => { a += BL; b += BL; return rot ? `${N(x + h - b)} ${N(ph - y - a)}` : `${N(x + a)} ${N(ph - y - b)}`; };
      s += `q ${rot ? `0 ${N(-w)} ${N(h)} 0 ${N(x)} ${N(ph - y)}` : `${N(w)} 0 0 ${N(h)} ${N(x)} ${N(ph - y - h)}`} cm /I${im[id]} Do Q\n`;
      if (st.cut) { s += '0.2 w 0 G ' + n.cut.map((a, q) => pt(...a) + (q ? ' l' : ' m')).join(' ') + ' h S\n'; }
      ticks(n).forEach((t) => { const ln = `${pt(t[0], t[1])} m ${pt(t[2], t[3])} l S\n`; s += '0.9 w 1 G ' + ln + '0.3 w 0 G ' + ln; });
    });
    const cs = enc.encode(s), c = no++, p0 = no++; obj(c, `<< /Length ${cs.length} >>`, cs);
    obj(p0, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${N(pw * k)} ${N(ph * k)}] /Contents ${c} 0 R /Resources << /XObject << ${[...new Set(page)].map((id) => `/I${im[id]} ${im[id]} 0 R`).join(' ')} >> >> >>`); kids.push(p0);
  }
  obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'); obj(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((q) => q + ' 0 R').join(' ')}] >>`);
  const xr = len; push(`xref\n0 ${no}\n0000000000 65535 f \n`); for (let i = 1; i < no; i++) push(String(off[i]).padStart(10, '0') + ' 00000 n \n');
  push(`trailer\n<< /Size ${no} /Root 1 0 R >>\nstartxref\n${xr}\n%%EOF`);
  return new Blob(parts, { type: 'application/pdf' });
}
const dl = window.claude?.use ? window.claude.use('downloads').catch(() => null) : null;
async function saveFile(filename, data) {
  if (!dl) { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return say('File diunduh.'); }
  const d = await dl; if (!d) return say('Unduhan tidak tersedia di tampilan ini. Buka halaman ini langsung di claude.ai.');
  try { await d.save({ filename, data }); say('File tersimpan.'); }
  catch (q) { say(q.code === 'declined' ? 'Unduhan dibatalkan.' : q.code === 'rate_limited' ? 'Tunggu sebentar, lalu coba lagi.' : q.code === 'too_large' ? 'File terlalu besar. Kurangi jumlah desain, lalu coba lagi.' : 'File gagal disimpan. Coba buka di browser komputer.'); }
}
const busy = (btn, fn) => async () => { btn.disabled = true; try { await fn(); } catch (q) { console.error(q); say('Gagal membuat file. Kurangi jumlah desain, lalu coba lagi.'); } btn.disabled = false; };

/* ---------- mockup ---------- */
function paperFx(x, w, h) { const g = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); g.addColorStop(0, '#ffffff38'); g.addColorStop(.45, '#ffffff00'); g.addColorStop(1, '#0000001f'); x.fillStyle = g; x.fillRect(-w / 2, -h / 2, w, h); x.strokeStyle = '#ffffff66'; x.lineWidth = 2; x.strokeRect(-w / 2 + 1, -h / 2 + 1, w - 2, h - 2); }
function env(x, im, cx, cy, h, rot, after) {
  const w = h * im.width / im.height; x.save(); x.translate(cx, cy); x.rotate(rot);
  x.shadowColor = '#00000055'; x.shadowBlur = 50; x.shadowOffsetX = 16; x.shadowOffsetY = 30; x.fillStyle = '#fff'; x.fillRect(-w / 2, -h / 2, w, h);
  x.shadowBlur = 8; x.shadowOffsetX = 3; x.shadowOffsetY = 5; x.fillRect(-w / 2, -h / 2, w, h); x.shadowColor = 'transparent';
  x.drawImage(im, -w / 2, -h / 2, w, h); paperFx(x, w, h); after?.(w, h); x.restore();
}
function flapPath(x, w, h, m, up) { const f = FLAP * m * (up ? -1 : 1), q = 7 * m, t = -h / 2, s = up ? -1 : 1; x.beginPath(); x.moveTo(-w / 2, t); x.lineTo(-w / 2 + q, t + f - 3 * m * s); x.lineTo(-w / 2 + q + 3 * m, t + f); x.lineTo(w / 2 - q - 3 * m, t + f); x.lineTo(w / 2 - q, t + f - 3 * m * s); x.lineTo(w / 2, t); x.closePath(); }
const closedFlap = (x, d, size) => (w, h) => {
  const m = w / SIZES[size].W; x.save(); x.shadowColor = '#00000060'; x.shadowBlur = 14; x.shadowOffsetY = 6; x.fillStyle = d.c1; flapPath(x, w, h, m); x.fill(); x.shadowColor = 'transparent'; x.clip();
  x.translate(-w / 2, -h / 2); x.scale(m, -m); flapArt(x, d, 0, 0, SIZES[size].W, 0); x.setTransform(1, 0, 0, 1, 0, 0); x.restore();
};
/* flapArt menggambar ke y negatif; skala -1 membaliknya sehingga tutup terlipat ke bawah */
let tick = 0;
async function stage(out = $('stage')) {
  const my = ++tick, d = get(st.sel), size = st.size, c = mk(1400, 1400), x = c.getContext('2d'), Z = SIZES[size];
  const bg = st.bg === 'auto' ? shade(d.c1, lum(d.c1) > .82 ? -.2 : .62) : st.bg;
  let g = x.createRadialGradient(500, 420, 80, 700, 700, 1100); g.addColorStop(0, shade(bg, .3)); g.addColorStop(1, shade(bg, -.1)); x.fillStyle = g; x.fillRect(0, 0, 1400, 1400);
  const hh = Z.H > 150 ? 1120 : 1000, m = hh / Z.H, F = (q) => panel(q, 'front', size, m), f = await F(d);
  if (st.scene === 'duo') {
    const bk = await panel(d, 'back', size, m);
    env(x, bk, 1010, 660, hh * .87, .08, closedFlap(x, d, size)); env(x, f, 402, 725, hh * .94, -.05);
  } else if (st.scene === 'fan') {
    const ls = all(), i = ls.findIndex((q) => q.id === d.id), inCart = Object.keys(st.cart).filter((q) => q !== d.id && ls.some((v) => v.id === q)).map(get);
    const o = [...inCart, ...[1, 2, 3, 4].map((k) => ls[(i + k) % ls.length])].filter((q, k, a) => a.indexOf(q) === k).slice(0, 4), h = hh * .72;
    const im = await Promise.all(o.map(F)); [[0, -.52], [3, .52], [1, -.27], [2, .27]].forEach(([k, a]) => { x.save(); x.translate(700, 1260); x.rotate(a); env(x, im[k], 0, -h * .83, h, 0); x.restore(); });
    env(x, f, 700, 1260 - h * .76, h * 1.06, 0);
  } else if (st.scene === 'open') {
    const h = hh * .76, w = h * Z.W / Z.H, q = w / Z.W, bk = await panel(d, 'back', size, m); x.save(); x.translate(700, 850); x.rotate(-.05);
    x.shadowColor = '#00000050'; x.shadowBlur = 40; x.shadowOffsetY = 20; x.fillStyle = '#fffaf0'; flapPath(x, w, h, q, true); x.fill(); x.shadowColor = 'transparent';
    [['#8fd0b0', -.11, -40], ['#a9b8ef', .09, 26], ['#ff9db0', -.02, -4]].forEach(([col, a, dx]) => {
      const nw = Z.W > 80 ? 65 * q : 62 * q, nh = Z.W > 80 ? 151 * q : 75 * q; x.save(); x.translate(dx, -h / 2 + nh * .32); x.rotate(a); x.shadowColor = '#0004'; x.shadowBlur = 14; x.fillStyle = col; x.beginPath(); x.roundRect(-nw / 2, -nh / 2 - nh * .28, nw, nh, 10); x.fill(); x.shadowColor = 'transparent';
      x.strokeStyle = '#ffffffb0'; x.lineWidth = 6; x.strokeRect(-nw / 2 + 18, -nh * .78 + 18, nw - 36, nh - 36); x.fillStyle = '#fff'; x.beginPath(); x.arc(0, -nh * .52, nw * .19, 0, 7); x.fill(); x.fillStyle = shade(col, -.45); x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `${nw * .13}px ${FONT}`; x.fillText('THR', 0, -nh * .515); x.restore();
    });
    env(x, bk, 0, 0, h, 0); x.restore();
  } else {
    const h = Math.min(hh * .82, 960), w = h * Z.W / Z.H, pw = w + 90, top = 1330 - h - 40;
    x.save(); x.translate(700, 0); x.shadowColor = '#00000050'; x.shadowBlur = 50; x.shadowOffsetY = 26; x.fillStyle = '#ffffff88'; x.beginPath(); x.roundRect(-pw / 2, top - 70, pw, h + 130, 12); x.fill(); x.restore();
    for (let i = 4; i > 0; i--) { x.save(); x.translate(700 + i * 6, 1330 - h / 2 - 14 - i * 5); x.fillStyle = shade(d.c1, -.06 * i); x.strokeStyle = '#0003'; x.fillRect(-w / 2, -h / 2, w, h); x.strokeRect(-w / 2, -h / 2, w, h); x.restore(); }
    env(x, f, 700, 1330 - h / 2 - 10, h, 0);
    x.save(); x.translate(700, 0); x.beginPath(); x.roundRect(-pw / 2, top - 70, pw, h + 130, 12); x.clip(); g = x.createLinearGradient(-pw / 2, top, pw / 2, 1330); [[0, '#ffffff66'], [.2, '#ffffff10'], [.38, '#ffffff10'], [.44, '#ffffff55'], [.52, '#ffffff08'], [1, '#ffffff30']].forEach((v) => g.addColorStop(...v)); x.fillStyle = g; x.fillRect(-pw / 2, top - 70, pw, h + 130); x.restore();
    const hy = top - 175, H0 = 190; x.save(); x.translate(700, hy); x.shadowColor = '#00000045'; x.shadowBlur = 18; x.shadowOffsetY = 8; x.fillStyle = '#12705a'; x.beginPath(); x.roundRect(-pw / 2 - 8, 0, pw + 16, H0, 14); x.fill(); x.shadowColor = 'transparent';
    x.fillStyle = shade(bg, .1); x.beginPath(); x.roundRect(-46, 16, 92, 22, 11); x.fill(); x.textAlign = 'center'; x.textBaseline = 'middle';
    const fit = (t, y, s, fam, col) => { x.font = `${s}px ${fam}`; const tw = x.measureText(t).width; if (tw > pw - 30) x.font = `${s * (pw - 30) / tw}px ${fam}`; x.fillStyle = col; x.fillText(t, 0, y); };
    fit(st.shop || 'Amplop Lebaran', 88, 58, FONT, '#ffe14d'); fit(`Isi ${st.pack} amplop`, 148, 34, BODYF, '#fff'); x.restore();
  }
  if (my !== tick) return; const o = out.getContext('2d'); o.drawImage(c, 0, 0, out.width, out.height);
}

/* ---------- galeri ---------- */
const thumbs = {};
async function thumb(cv, d) { try { const c = await panel(d, 'front', 'std', 3); cv.width = 240; cv.height = 360; cv.getContext('2d').drawImage(c, 0, 0, 240, 360); } catch (q) { console.error(q); } }
function gallery() {
  const q = $('q').value.trim().toLowerCase(), cats = ['Semua', ...(ups.length ? ['Desainku'] : []), ...new Set(DESIGNS.map((d) => d.cat))]; if (!cats.includes(st.cat)) st.cat = 'Semua';
  $('cats').replaceChildren(...cats.map((c) => { const b0 = document.createElement('button'); b0.textContent = `${c} (${c === 'Semua' ? all().length : c === 'Desainku' ? ups.length : DESIGNS.filter((d) => d.cat === c).length})`; b0.ariaPressed = c === st.cat; b0.onclick = () => { st.cat = c; save(); gallery(); }; return b0; }));
  const ls = all().filter((d) => (st.cat === 'Semua' || (d.blob ? 'Desainku' : d.cat) === st.cat) && (!q || `${d.name} ${d.text || ''} ${d.cat || 'desainku'}`.toLowerCase().includes(q)));
  $('none').hidden = !!ls.length;
  const up = document.createElement('div'); up.className = 'card'; up.innerHTML = '<label class="btn up"><svg viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 30V8M12 18L22 8L32 18M8 30V38H36V30"/></svg>Unggah atau seret gambar ke sini<input type="file" id="up2" accept="image/png,image/jpeg,image/webp,image/svg+xml" multiple></label>';
  up.querySelector('input').onchange = (v) => { addFiles(v.target.files); v.target.value = ''; };
  $('gal').replaceChildren(up, ...ls.map((d) => {
    const el = document.createElement('div'); el.className = 'card'; const b0 = document.createElement('button'); b0.ariaPressed = d.id === st.sel; b0.dataset.id = d.id;
    if (!thumbs[d.id]) { thumbs[d.id] = document.createElement('canvas'); thumb(thumbs[d.id], d); } b0.append(thumbs[d.id], d.name); b0.onclick = () => { pick(d.id); if (innerWidth < 681 || $('stage').getBoundingClientRect().bottom < 200) $('stage').scrollIntoView({ block: 'start' }); }; el.append(b0);
    if (d.blob) { const x = document.createElement('button'); x.className = 'x'; x.textContent = '×'; x.ariaLabel = 'Hapus ' + d.name; x.onclick = async () => { ups = ups.filter((u) => u !== d); delete thumbs[d.id]; delete st.cart[d.id]; await dbDo('readwrite', (s) => s.delete(d.id)); if (st.sel === d.id) st.sel = 'd1'; pick(st.sel); gallery(); cart(); }; el.append(x); }
    return el;
  }));
}
function form() {
  const d = get(st.sel), u = !!d.blob, Z = SIZES[st.size]; $('dname').textContent = d.name; $('tplOpt').hidden = u; $('upOpt').hidden = !u;
  $('sizeinfo').textContent = `${Z.i} Ukuran file unggahan ideal: ${Math.round(Z.W / 25.4 * 300)} × ${Math.round(Z.H / 25.4 * 300)} px.`;
  if (!u) $('ttl').value = st.txt[d.id] ?? d.text;
  else {
    $('zoom').value = d.zoom; $('px').value = d.x; $('py').value = d.y; $('bgc').value = d.c1; $('cover').ariaPressed = d.fit === 'cover'; $('contain').ariaPressed = d.fit === 'contain'; $('delback').hidden = !d.back;
    imgOf(d, 'blob').then((im) => { const s = (d.fit === 'contain' ? Math.min(Z.W / im.width, Z.H / im.height) : Math.max(Z.W / im.width, Z.H / im.height)) * d.zoom, dpi = Math.round(25.4 / s); $('lowres').hidden = dpi >= 180; $('lowres').textContent = `Gambar ini hanya ${dpi} dpi pada ukuran ini dan bisa buram saat dicetak. Pakai file yang lebih besar bila ada.`; });
  }
  $('stage').ariaLabel = `Mockup amplop ${d.name}, tampilan ${SCENES[st.scene]}`;
  document.querySelectorAll('#gal [data-id]').forEach((b0) => b0.ariaPressed = b0.dataset.id === st.sel);
}
function pick(id) { st.sel = id; save(); form(); stage(); }
const wait = {}; const later = (k, fn, ms = 200) => { clearTimeout(wait[k]); wait[k] = setTimeout(fn, ms); };

/* ---------- unggah ---------- */
async function readImg(file) {
  if (!/^image\/(png|jpeg|webp|svg\+xml)$/.test(file.type)) throw new Error('format');
  const u = URL.createObjectURL(file); try {
    const i = await new Promise((ok, no) => { const q = new Image(); q.onload = () => ok(q); q.onerror = no; q.src = u; }), w = i.naturalWidth || 1200, h = i.naturalHeight || 1800;
    const s = file.type.includes('svg') ? 2000 / Math.max(w, h) : Math.min(1, 3000 / Math.max(w, h)), c = mk(Math.max(1, w * s), Math.max(1, h * s)), x = c.getContext('2d'); x.drawImage(i, 0, 0, c.width, c.height);
    const t = mk(8, 8), y = t.getContext('2d'); y.drawImage(c, 0, 0, 8, 8); const p0 = y.getImageData(0, 0, 8, 8).data; let a = [0, 0, 0], n = 0;
    for (let k = 0; k < 64; k++) { const e0 = k % 8 === 0 || k % 8 === 7 || k < 8 || k > 55; if (e0 && p0[k * 4 + 3] > 200) { a = a.map((v, j) => v + p0[k * 4 + j]); n++; } }
    const c1 = n ? '#' + a.map((v) => Math.round(v / n).toString(16).padStart(2, '0')).join('') : '#ffffff';
    return { blob: await new Promise((ok) => file.type === 'image/jpeg' ? c.toBlob(ok, 'image/jpeg', .95) : c.toBlob(ok, 'image/png')), c1 };
  } finally { URL.revokeObjectURL(u); }
}
async function addFiles(fs) {
  const bad = [], neu = []; say('Memasang desain ke mockup…', true);
  for (const f of [...fs]) try { const q = await readImg(f), u = { id: 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Desainku', fit: 'cover', zoom: 1, x: 0, y: 0, ...q }; neu.push(u); await putUp(u); } catch { bad.push(f.name); }
  ups = [...neu, ...ups]; if (neu.length) { st.cat = 'Semua'; $('q').value = ''; gallery(); pick(neu[0].id); $('stage').scrollIntoView({ block: 'nearest' }); }
  say(bad.length ? `${bad.join(', ')} tidak bisa dibaca. Pakai JPG, PNG, WebP, atau SVG.` : `${neu.length} desain terpasang di mockup.` + (memOnly ? ' Browser ini tidak menyimpannya setelah halaman ditutup.' : ''));
}

/* ---------- lembar cetak ---------- */
let page = 0, stick = 0; const nets = new Map();
function cart() {
  const ids = Object.keys(st.cart).filter((id) => all().some((d) => d.id === id)); $('empty').hidden = !!ids.length; $('clear').disabled = $('pdf').disabled = !ids.length;
  $('cart').replaceChildren(...ids.map((id) => {
    const d = get(id), li = document.createElement('li'), c = document.createElement('canvas'), n = document.createElement('span'), q = document.createElement('div'), i = document.createElement('input'); thumb(c, d); n.textContent = d.name; q.className = 'qty';
    i.type = 'number'; i.min = 0; i.max = 500; i.value = st.cart[id]; i.id = 'qty-' + id; i.ariaLabel = 'Jumlah ' + d.name;
    const set = (v) => { v = clamp(Math.round(+v) || 0, 0, 500); if (v) st.cart[id] = v; else delete st.cart[id]; save(); if (v) { i.value = v; sheet(); } else cart(); };
    i.onchange = () => set(i.value); const mkb = (t, l, k) => { const b0 = document.createElement('button'); b0.textContent = t; b0.ariaLabel = l + ' ' + d.name; b0.onclick = () => set(+i.value + k); return b0; };
    q.append(mkb('−', 'Kurangi', -1), i, mkb('+', 'Tambah', 1)); li.append(c, n, q); return li;
  })); sheet();
}
async function sheet() {
  const my = ++stick, L0 = layout(st.size, st.paper), js = jobs(), per = L0.cells.length, pages = Math.ceil(js.length / per), demo = !js.length; page = clamp(page, 0, Math.max(0, pages - 1));
  $('sum').textContent = `${js.length} amplop, ${pages} lembar kertas (${per} amplop per lembar).`; $('pn').textContent = demo ? 'Contoh lembar' : `Lembar ${page + 1} dari ${pages}`; $('pp').disabled = page === 0; $('pnx').disabled = page >= pages - 1;
  const ls = demo ? Array(per).fill(st.sel) : js.slice(page * per, page * per + per), m = 900 / L0.ph, c = mk(L0.pw * m, 900), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, 900);
  for (const id of new Set(ls)) if (!nets.has(id)) nets.set(id, await netCanvas(get(id), st.size, m * 1.4));
  if (my !== stick) return;
  ls.forEach((id, j) => { const [a, b0] = L0.cells[j]; x.save(); x.scale(m, m); x.translate(a, b0); if (L0.rot) { x.translate(L0.h, 0); x.rotate(Math.PI / 2); } x.drawImage(nets.get(id), 0, 0, L0.w, L0.h); x.translate(BL, BL);
    if (st.cut) { x.beginPath(); L0.n.cut.forEach((q) => x.lineTo(...q)); x.closePath(); x.lineWidth = .35; x.strokeStyle = '#000'; x.stroke(); } x.restore(); });
  const s = $('sheet'); s.width = c.width; s.height = 900; s.getContext('2d').drawImage(c, 0, 0);
}
const stale = () => { nets.clear(); later('sheet', cart, 350); };
const redoThumbs = () => Object.entries(thumbs).forEach(([id, c]) => thumb(c, get(id)));

/* ---------- pasang kontrol ---------- */
const opts = (el, o, f) => el.append(...Object.entries(o).map(([k, v]) => new Option(f(v), k)));
opts($('size'), SIZES, (v) => v.n); opts($('paper'), PAPERS, (v) => v[2]);
if (!SIZES[st.size]) st.size = 'std';
$('size').value = st.size; $('paper').value = st.paper; $('greet').value = st.greet; $('shop').value = st.shop; $('pack').value = st.pack; $('lines').checked = st.lines; $('cut').checked = st.cut;
const scenes = () => $('scenes').replaceChildren(...Object.entries(SCENES).map(([k, v]) => { const b0 = document.createElement('button'); b0.textContent = v; b0.ariaPressed = st.scene === k; b0.onclick = () => { st.scene = k; save(); scenes(); form(); stage(); }; return b0; }));
const bgs = () => $('bgs').replaceChildren(...BGS.map((c, i) => { const b0 = document.createElement('button'); b0.className = 'sw'; b0.ariaPressed = st.bg === c; b0.ariaLabel = c === 'auto' ? 'Warna otomatis' : 'Warna latar ' + i; if (c === 'auto') { b0.textContent = 'Auto'; b0.style.cssText = 'width:auto;padding:0 14px;border-radius:22px'; } else b0.style.background = c; b0.onclick = () => { st.bg = c; save(); bgs(); stage(); }; return b0; }));
$('size').onchange = (v) => { st.size = v.target.value; page = 0; save(); form(); stage(); stale(); };
$('paper').onchange = (v) => { st.paper = v.target.value; page = 0; nets.clear(); save(); sheet(); };
$('ttl').oninput = (v) => { const id = st.sel; st.txt[id] = v.target.value; save(); later('t', () => { stage(); if (thumbs[id]) thumb(thumbs[id], get(id)); stale(); }); };
$('greet').oninput = (v) => { st.greet = v.target.value; save(); later('t', () => { stage(); redoThumbs(); stale(); }, 400); };
$('shop').oninput = (v) => { st.shop = v.target.value; save(); later('t', () => { stage(); stale(); }); };
$('pack').oninput = (v) => { st.pack = clamp(Math.round(+v.target.value) || 1, 1, 999); save(); later('t', stage); };
$('lines').onchange = (v) => { st.lines = v.target.checked; save(); stage(); stale(); };
$('cut').onchange = (v) => { st.cut = v.target.checked; save(); sheet(); };
const edit = (o) => { const d = get(st.sel); if (!d.blob) return; Object.assign(d, o); form(); later('u', () => { stage(); if (thumbs[d.id]) thumb(thumbs[d.id], d); stale(); putUp(d); }, 80); };
$('zoom').oninput = (v) => edit({ zoom: +v.target.value }); $('px').oninput = (v) => edit({ x: +v.target.value }); $('py').oninput = (v) => edit({ y: +v.target.value }); $('bgc').oninput = (v) => edit({ c1: v.target.value });
$('cover').onclick = () => edit({ fit: 'cover', zoom: 1, x: 0, y: 0 }); $('contain').onclick = () => edit({ fit: 'contain', zoom: 1, x: 0, y: 0 });
$('upback').onchange = async (v) => { const f = v.target.files[0]; v.target.value = ''; if (f) try { edit({ back: (await readImg(f)).blob, _back: null }); say('Gambar belakang terpasang.'); } catch { say('Gambar tidak bisa dibaca. Pakai JPG, PNG, WebP, atau SVG.'); } };
$('delback').onclick = () => edit({ back: null, _back: null });
$('up1').onchange = (v) => { addFiles(v.target.files); v.target.value = ''; };
addEventListener('dragover', (v) => { v.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', (v) => { if (!v.relatedTarget) document.body.classList.remove('drop'); });
addEventListener('drop', (v) => { v.preventDefault(); document.body.classList.remove('drop'); if (v.dataTransfer.files.length) addFiles(v.dataTransfer.files); });
const go = (k) => { const l = all(), i = l.findIndex((d) => d.id === st.sel); pick(l[(i + k + l.length) % l.length].id); if (!Object.keys(st.cart).length) sheet(); };
$('prev').onclick = () => go(-1); $('next').onclick = () => go(1); $('q').oninput = gallery;
$('add').onclick = () => { st.cart[st.sel] = Math.min(500, (st.cart[st.sel] || 0) + 1); save(); cart(); say(`${get(st.sel).name}: ${st.cart[st.sel]} amplop di lembar cetak.`); };
$('all').onclick = () => { all().forEach((d) => st.cart[d.id] ||= 1); save(); cart(); };
$('clear').onclick = () => { const old = st.cart; st.cart = {}; page = 0; save(); cart(); say('Cetakan dikosongkan.', true); const b0 = document.createElement('button'); b0.textContent = 'Urungkan'; b0.style.cssText = 'margin-left:12px;color:#123a30;background:#ffd233'; b0.onclick = () => { st.cart = old; save(); cart(); say(''); }; $('msg').append(b0); later('undo', () => { if (b0.isConnected) say(''); }, 8000); };
$('pp').onclick = () => { page--; sheet(); }; $('pnx').onclick = () => { page++; sheet(); };
const slug = () => get(st.sel).name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'amplop';
const toPNG = (c) => new Promise((ok) => c.toBlob(ok, 'image/png'));
$('png').onclick = busy($('png'), async () => { await stage(); await saveFile(`mockup-${slug()}-${st.scene}.png`, await toPNG($('stage'))); });
$('flat').onclick = busy($('flat'), async () => saveFile(`desain-${slug()}.png`, await toPNG(await panel(get(st.sel), 'front', st.size, 300 / 25.4))));
$('pdf').onclick = busy($('pdf'), async () => { const f = await makePDF(); say('PDF siap.'); await saveFile(`amplop-lebaran-${st.size}-${st.paper}.pdf`, f); });
addEventListener('claude:export', (v) => v.detail.setRows('#gal', all().map((d) => ({ Desain: d.name, Kategori: d.cat || 'Desainku', Tulisan: st.txt[d.id] ?? d.text ?? '', 'Jumlah cetak': st.cart[d.id] || 0 }))));

(async () => {
  try { await Promise.race([Promise.all([document.fonts.load(`40px "Titan One"`), document.fonts.load(`700 40px "Baloo 2"`)]), new Promise((ok) => setTimeout(ok, 4000))]); } catch {}
  ups = ((await dbDo('readonly', (s) => s.getAll())) || []).reverse(); scenes(); bgs(); gallery(); form(); stage(); cart();
  document.fonts.ready.then(() => later('fonts', () => { redoThumbs(); stage(); stale(); }, 1500));
})();
}
