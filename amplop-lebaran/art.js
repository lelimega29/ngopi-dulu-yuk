/* Perpustakaan gambar kartun amplop Lebaran.
   Semua gambar asli, dibuat dari bentuk SVG. Lebar kanvas desain = 400 unit, tinggi mengikuti ukuran amplop.
   Tambah desain baru: tambahkan satu baris di DESIGNS (paling bawah). */
const K = '#33202b';
const S = `stroke="${K}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"`;
const P = (d, f, x = '') => `<path d="${d}" fill="${f}" ${S} ${x}/>`;
const p = (d, f) => `<path d="${d}" fill="${f}"/>`;
const L = (d, c = K, w = 6) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const E = (x, y, a, b, f) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${S}/>`;
const e = (x, y, a, b, f) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
const R = (x, y, w, h, r, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${S}/>`;
const r = (x, y, w, h, q, f) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${f}"/>`;
const G = (x, y, s, inner, rot = 0) => `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})">${inner}</g>`;
const flip = (inner) => `<g transform="scale(-1 1)">${inner}</g>`;
const limb = (d, c, w = 24) => L(d, K, w + 12) + L(d, c, w);
const star = (x, y, q, f, o = 1) => {
  let d = '';
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? q * .48 : q; d += (i ? 'L' : 'M') + (x + k * Math.cos(a)).toFixed(1) + ' ' + (y + k * Math.sin(a)).toFixed(1); }
  return o ? P(d + 'Z', f) : p(d + 'Z', f);
};
const heart = (x, y, s, f, o = 1) => G(x, y, s, (o ? P : p)('M0 12C-26 -6 -18 -24 -7 -22Q0 -21 0 -12Q0 -21 7 -22C18 -24 26 -6 0 12Z', f));
const crescent = (f, o = 1) => (o ? P : p)('M18 -48A50 50 0 1 0 48 22A40 40 0 1 1 18 -48Z', f);

/* ---------- wajah ---------- */
function face(x, y, s, mood = 'happy', mouth = 1) {
  const eye = (q) => e(q, 0, 10, 13, K) + e(q + 3, -5, 4, 5, '#fff');
  const arc = (q) => L(`M${q - 12} 4Q${q} -14 ${q + 12} 4`);
  const eyes = {
    happy: eye(-34) + eye(34), joy: arc(-34) + arc(34), wink: eye(-34) + L('M22 2Q34 -10 46 2'),
    love: heart(-34, 3, .95, '#f0394f') + heart(34, 3, .95, '#f0394f'),
    star: star(-34, 0, 18, '#ffd23f') + star(34, 0, 18, '#ffd23f'),
    money: [-34, 34].map(q => E(q, 0, 19, 19, '#fff') + `<text x="${q}" y="8" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="21" fill="#0f8a4b">Rp</text>`).join(''),
    cool: P('M-60 -14H60L54 8Q34 24 14 6L6 -4H-6L-14 6Q-34 24 -54 8Z', K) + L('M-46 -4L-36 8M22 -4L32 8', '#fff', 5),
    sleepy: L('M-46 0Q-34 12 -22 0M22 0Q34 12 46 0'),
    wow: E(-34, 0, 15, 18, '#fff') + E(34, 0, 15, 18, '#fff') + e(-32, 2, 7, 8, K) + e(32, 2, 7, 8, K),
    puppy: e(-34, 0, 17, 20, K) + e(34, 0, 17, 20, K) + e(-28, -8, 7, 8, '#fff') + e(40, -8, 7, 8, '#fff') + e(-39, 8, 4, 4, '#fff') + e(29, 8, 4, 4, '#fff'),
  }[mood];
  const m = !mouth ? '' : mood === 'wow' ? E(0, 30, 9, 12, '#a3283f')
    : mood === 'sleepy' || mood === 'puppy' ? L('M-9 24Q0 32 9 24')
    : P('M-17 18Q0 24 17 18Q15 42 0 42Q-15 42 -17 18Z', '#a3283f') + p('M-8 36Q0 29 8 36Q0 41 -8 36Z', '#ff8c9a');
  return G(x, y, s, e(-60, 20, 13, 8, '#ff8fa0') + e(60, 20, 13, 8, '#ff8fa0') + eyes + m);
}

/* ---------- barang pegangan (pusat 0,0; kira-kira 70 unit) ---------- */
const weave = (a, b) => P('M0 -44L44 0L0 44L-44 0Z', a) + p('M0 -40L10 -30L-30 10L-40 0ZM20 -20L30 -10L-10 30L-20 20Z', b) + L('M-22 -22L22 22M-33 -11L11 33M-11 -33L33 11', K, 3) + L('M22 -22L-22 22M11 -33L-33 11M33 -11L-11 33', K, 3);
const IT = {
  ketupat: L('M0 -44Q-14 -62 0 -72Q12 -62 0 -44M0 44L-10 66M0 44L10 66', '#2f8f3e', 7) + weave('#8fd14a', '#4fae3f'),
  amplop: R(-34, -44, 68, 88, 7, '#ff5d5d') + P('M-34 -40L0 -6L34 -40', '#ff8a7a') + star(0, 18, 13, '#ffd23f', 0),
  koin: E(0, 0, 36, 36, '#ffc52e') + `<circle r="26" fill="none" stroke="#d98a00" stroke-width="4"/>` + `<text y="10" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="28" fill="#9a5b00">Rp</text>`,
  uang: G(0, 0, 1, R(-46, -26, 92, 52, 6, '#ff9db0') + e(0, 0, 16, 16, '#fff') + `<text y="7" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="17" fill="#c22b4d">THR</text>`, -10),
  lentera: L('M0 -56V-70') + P('M-18 -40Q0 -64 18 -40Z', '#f28a1b') + P('M-26 -40H26L20 34H-20Z', '#ffe27a') + p('M0 -20Q16 6 0 22Q-16 6 0 -20Z', '#ff7a2e') + L('M-9 -38L-7 32M9 -38L7 32', K, 3) + R(-28, 32, 56, 12, 5, '#f28a1b'),
  toples: R(-34, -26, 68, 66, 14, '#e6f7ff') + [[-15, 24], [15, 24], [0, 8], [-18, 2], [18, 2]].map(a => E(a[0], a[1], 12, 11, '#ffb93b')).join('') + R(-30, -44, 60, 20, 7, '#f0394f'),
  balon: L('M0 40Q-8 60 4 80') + E(0, 0, 34, 42, '#ff5d8f') + e(-12, -16, 7, 11, '#ffc2d4'),
  bintang: star(0, 0, 44, '#ffd23f'),
  hati: heart(0, 4, 1.9, '#f0394f'),
  bedug: P('M-36 -34H36V34H-36Z', '#d9552b') + E(-36, 0, 14, 36, '#fff0cf') + E(36, 0, 14, 36, '#d9552b'),
  ikan: P('M30 0L52 -20V20Z', '#ff9f43') + P('M-44 0Q-10 -34 34 0Q-10 34 -44 0Z', '#ffb765') + e(-22, -4, 5, 5, K),
  bambu: R(-10, -46, 20, 92, 8, '#7ccb4c') + L('M-10 -14H10M-10 16H10') + P('M10 -14Q34 -34 44 -18Q30 -4 10 -14Z', '#4fae3f'),
  wortel: P('M-16 -26H16L0 50Z', '#ff8c2e') + P('M0 -26Q-26 -52 -8 -58Q0 -62 0 -40Q2 -62 12 -58Q26 -50 0 -26Z', '#58b947'),
  madu: R(-32, -26, 64, 62, 18, '#ffb52e') + R(-28, -42, 56, 18, 7, '#fff0cf') + r(-20, -2, 40, 22, 5, '#fff'),
  peluit: '',
};

/* ---------- hewan ---------- */
const peci = (y, c = '#2a2a3c', band = '#ffd23f') => P(`M-52 ${y}L-44 ${y - 48}Q0 ${y - 62} 44 ${y - 48}L52 ${y}Q0 ${y - 14} -52 ${y}Z`, c) + L(`M-46 ${y - 14}Q0 ${y - 27} 46 ${y - 14}`, band, 5);
const EARS = {
  cat: (c, i) => P('M-84 -226L-82 -300L-26 -272Z', c) + p('M-74 -250L-72 -282L-46 -268Z', i) + flip(P('M-84 -226L-82 -300L-26 -272Z', c) + p('M-74 -250L-72 -282L-46 -268Z', i)),
  bear: (c, i) => [-1, 1].map(q => E(q * 68, -266, 28, 28, c) + e(q * 68, -264, 14, 14, i)).join(''),
  mouse: (c, i) => [-1, 1].map(q => E(q * 80, -266, 44, 44, c) + e(q * 80, -264, 27, 27, i)).join(''),
  bunny: (c, i) => G(-40, -262, 1, E(0, -40, 23, 58, c) + e(0, -38, 11, 40, i), -14) + G(40, -262, 1, E(0, -40, 23, 58, c) + e(0, -38, 11, 40, i), 14),
  cow: (c, i) => [-1, 1].map(q => G(q * 92, -232, 1, E(0, 0, 34, 19, c) + e(0, 2, 20, 9, i), q * 18)).join('') + P('M-60 -262Q-86 -292 -66 -318Q-54 -292 -34 -276Z', '#fff0cf') + P('M60 -262Q86 -292 66 -318Q54 -292 34 -276Z', '#fff0cf'),
  goat: (c, i) => [-1, 1].map(q => G(q * 96, -206, 1, E(0, 0, 20, 40, c) + e(0, 4, 9, 24, i), q * -28)).join('') + P('M-46 -268Q-60 -322 -96 -308Q-74 -296 -72 -252Z', '#d9b88a') + P('M46 -268Q60 -322 96 -308Q74 -296 72 -252Z', '#d9b88a'),
  sheep: (c, i) => [-1, 1].map(q => G(q * 96, -208, 1, E(0, 0, 36, 17, c), q * 22)).join(''),
  elephant: (c, i) => [-1, 1].map(q => E(q * 104, -206, 56, 64, c) + e(q * 106, -204, 34, 42, i)).join(''),
  koala: (c, i) => [-1, 1].map(q => P(`M${q * 60} -250Q${q * 70} -300 ${q * 106} -282Q${q * 142} -276 ${q * 134} -240Q${q * 138} -204 ${q * 92} -206Z`, c) + e(q * 100, -244, 22, 22, i)).join(''),
  giraffe: (c, i) => [-1, 1].map(q => L(`M${q * 28} -272L${q * 34} -306`, K, 18) + L(`M${q * 28} -272L${q * 34} -306`, c, 7) + E(q * 35, -312, 13, 13, i) + G(q * 92, -238, 1, E(0, 0, 32, 16, c), q * -18)).join(''),
  owl: (c) => P('M-88 -230L-86 -306L-20 -276Z', c) + P('M88 -230L86 -306L20 -276Z', c),
  lion: (c, i) => { let s = ''; for (let k = 0; k < 14; k++) { const a = k * Math.PI / 7; s += E((106 * Math.cos(a)).toFixed(1), (-204 + 90 * Math.sin(a)).toFixed(1), 30, 30, i); } return s + e(0, -204, 100, 84, i) + [-1, 1].map(q => E(q * 70, -262, 22, 22, c)).join(''); },
  deer: (c, i) => L('M-40 -270L-60 -322M-52 -300L-84 -312M40 -270L60 -322M52 -300L84 -312', K, 17) + L('M-40 -270L-60 -322M-52 -300L-84 -312M40 -270L60 -322M52 -300L84 -312', '#b0743c', 7) + [-1, 1].map(q => G(q * 94, -240, 1, E(0, 0, 34, 17, c) + e(0, 1, 18, 7, i), q * -20)).join(''),
  frog: (c) => [-1, 1].map(q => E(q * 48, -274, 34, 32, c)).join(''),
  dino: (c, i) => P('M-22 -274L0 -318L22 -274Z', i) + P('M-66 -254L-58 -300L-20 -276Z', i) + P('M66 -254L58 -300L20 -276Z', i),
  axo: (c, i) => [-1, 1].map(q => [-34, 0, 34].map(t => limb(`M${q * 78} ${-205 + t * .7}L${q * 128} ${-205 + t * 1.5}`, i, 13)).join('')).join(''),
  comb: () => P('M-34 -272Q-42 -312 -16 -304Q-6 -336 10 -306Q38 -316 32 -272Z', '#f0394f'),
  tuft: (c) => P('M-10 -276Q-26 -312 0 -300Q8 -326 18 -300Q34 -306 14 -274Z', c),
  camel: (c, i) => [-1, 1].map(q => G(q * 80, -262, 1, E(0, 0, 17, 26, c) + e(0, 2, 7, 14, i), q * 28)).join('') + P('M-26 -274Q-24 -304 0 -296Q24 -306 26 -274Z', '#8a5526'),
  hog: (c, i) => { let d = 'M-112 -160'; for (let k = 0; k <= 12; k++) { const a = Math.PI + k * Math.PI / 12, z = 128, b = a + Math.PI / 24; d += `L${(z * Math.cos(a)).toFixed(0)} ${(-200 + z * .9 * Math.sin(a)).toFixed(0)}L${(98 * Math.cos(b)).toFixed(0)} ${(-200 + 88 * Math.sin(b)).toFixed(0)}`; } return P(d + 'L112 -160Z', i) + [-1, 1].map(q => E(q * 72, -254, 18, 18, c)).join(''); },
  none: () => '',
};
const SNOUT = {
  cat: () => p('M-8 -193H8L0 -184Z', '#d9466a') + L('M0 -184Q-2 -174 -14 -176M0 -184Q2 -174 14 -176') + L('M-104 -196L-74 -190M-104 -174L-74 -176M104 -196L74 -190M104 -174L74 -176', K, 4),
  bear: (c, b) => e(0, -178, 34, 25, b) + e(0, -190, 12, 9, K) + L('M0 -182V-174M-13 -174Q0 -160 13 -174'),
  koala: () => E(0, -190, 17, 24, '#4a4356') + L('M-12 -158Q0 -150 12 -158'),
  cow: (c, b) => E(0, -168, 52, 28, b) + e(-18, -172, 6, 8, K) + e(18, -172, 6, 8, K) + L('M-14 -156Q0 -146 14 -156', K, 5),
  goat: (c, b) => e(0, -176, 32, 26, b) + p('M-10 -192H10L0 -180Z', K) + L('M0 -180V-172M-12 -172Q0 -162 12 -172') + P('M-14 -134Q0 -98 14 -134Z', b),
  beak: () => P('M-28 -190Q0 -212 28 -190Q0 -152 -28 -190Z', '#ff9f2e') + L('M-22 -188Q0 -178 22 -188', K, 4),
  bill: () => P('M-46 -184Q0 -212 46 -184Q34 -158 0 -160Q-34 -158 -46 -184Z', '#ff9f2e') + L('M-34 -180Q0 -168 34 -180', K, 4),
  trunk: (c) => limb('M0 -192Q-4 -146 14 -128Q34 -116 44 -136', c, 26) + L('M-10 -170H12M-6 -152H16', K, 4),
  frog: () => L('M-52 -186Q0 -140 52 -186') + e(-7, -202, 3, 3, K) + e(7, -202, 3, 3, K),
  smile: () => P('M-18 -184Q0 -178 18 -184Q16 -158 0 -158Q-16 -158 -18 -184Z', '#a3283f'),
};
const MARK = {
  tiger: () => p('M-10 -282L0 -246L10 -282ZM-42 -272L-26 -244L-24 -278ZM42 -272L26 -244L24 -278ZM-92 -216L-68 -210L-91 -200ZM92 -216L68 -210L91 -200Z', K),
  tabby: () => L('M-20 -276V-254M0 -280V-252M20 -276V-254', '#d9691a', 9),
  panda: () => G(-35, -208, 1, e(0, 0, 25, 31, '#3a3142'), 20) + G(35, -208, 1, e(0, 0, 25, 31, '#3a3142'), -20) + e(-34, -208, 15, 17, '#fff') + e(34, -208, 15, 17, '#fff'),
  cowp: () => p('M22 -278Q88 -268 88 -212Q50 -180 24 -214Q6 -250 22 -278Z', '#5a4148'),
  raccoon: () => p('M-90 -216Q-50 -246 -4 -204Q-30 -172 -86 -186ZM90 -216Q50 -246 4 -204Q30 -172 86 -186Z', '#4f4a5c') + e(-34, -206, 17, 17, '#fff') + e(34, -206, 17, 17, '#fff'),
  penguin: () => p('M0 -238Q-24 -262 -58 -244Q-84 -220 -70 -176Q-40 -134 0 -134Q40 -134 70 -176Q84 -220 58 -244Q24 -262 0 -238Z', '#fff'),
  owl: () => E(-35, -206, 34, 34, '#fff6df') + E(35, -206, 34, 34, '#fff6df'),
  spots: () => e(-60, -246, 14, 11, '#c9772a') + e(62, -238, 13, 14, '#c9772a') + e(8, -262, 15, 9, '#c9772a') + e(-74, -180, 9, 10, '#c9772a'),
  fox: () => p('M-90 -196Q-40 -210 0 -176Q40 -210 90 -196Q74 -128 0 -127Q-74 -128 -90 -196Z', '#fff'),
  fluff: () => [[-60, -262], [-32, -284], [0, -292], [32, -284], [60, -262]].map(a => E(a[0], a[1], 26, 24, '#fff')).join('') + p('M-70 -264Q0 -300 70 -264L56 -246Q0 -262 -56 -246Z', '#fff'),
  hedgehog: (c) => '',
  frog: () => [-1, 1].map(q => e(q * 48, -276, 21, 21, '#fff')).join(''),
};
const BODY = 'M-70 -10C-94 -90 -64 -156 0 -156C64 -156 94 -90 70 -10Q0 12 -70 -10Z';
const sarung = (a, b) => P('M-83 -68Q0 -50 83 -68C86 -44 78 -22 70 -10Q0 12 -70 -10C-78 -22 -86 -44 -83 -68Z', a) + L('M-50 -58L-44 -4M-16 -54V2M20 -54V2M52 -58L46 -4', b, 6) + L('M-78 -36Q0 -18 78 -36', b, 6);
function beast(o) {
  const { c, b = '#fff', i = '#ffb3bf', ear = 'bear', sn = 'bear', mk, mood = 'happy', hat, fit, hold, pose = 'wave', shirt, tail, eyeY = -206 } = o;
  const arm = shirt || o.arm || c, hand = o.arm || c;
  let s = '';
  if (tail) s += tail;
  s += E(-36, -8, 32, 17, o.foot || c) + E(36, -8, 32, 17, o.foot || c);
  s += P(BODY, shirt || c);
  if (shirt) s += L('M0 -128V-70', '#fff', 5) + e(-0, -112, 4, 4, K) + e(0, -90, 4, 4, K);
  else s += e(0, -62, 46, 50, b);
  if (fit) s += sarung(fit[0], fit[1]);
  s += EARS[ear](c, i);
  if (o.hijab) s += P('M0 -308C-74 -308 -112 -262 -110 -200C-110 -150 -104 -112 -84 -92Q0 -58 84 -92C104 -112 110 -150 110 -200C112 -262 74 -308 0 -308Z', o.hijab) + L('M-58 -128Q0 -92 58 -128', K, 4) + E(0, -204, 82, 70, c);
  else s += E(0, -205, 94, 78, c);
  if (mk) s += MARK[mk](c);
  s += face(0, mk === 'frog' ? -276 : eyeY, mk === 'frog' ? 1.38 : 1, mood, 0);
  if (sn) s += SNOUT[sn](c, b);
  if (hat === 'peci') s += peci(-262);
  if (hat === 'putih') s += peci(-262, '#fff', '#2aa876');
  if (hat === 'pita') s += P('M0 -276L-36 -300V-256ZM0 -276L36 -300V-256Z', '#ff5d8f') + E(0, -277, 10, 10, '#ffd23f');
  if (hat === 'koki') s += P('M-46 -262V-292Q-82 -312 -50 -336Q-28 -362 0 -346Q28 -362 50 -336Q82 -312 46 -292V-262Q0 -276 -46 -262Z', '#fff');
  const it = hold ? IT[hold] : '';
  if (pose === 'wave') s += limb('M-66 -112Q-104 -118 -112 -146', arm) + E(-113, -150, 15, 15, hand) + (it ? G(102, -84, 1.05, it, 8) : '') + limb('M66 -108Q92 -92 80 -66', arm) + E(78, -64, 14, 14, hand);
  if (pose === 'hug') s += (it ? G(0, -66, 1.05, it) : '') + limb('M-68 -108Q-86 -74 -48 -62', arm) + limb('M68 -108Q86 -74 48 -62', arm) + E(-44, -62, 14, 14, hand) + E(44, -62, 14, 14, hand);
  if (pose === 'cheer') s += (it ? G(-124, -178, .9, it, -12) + G(124, -178, .9, it, 12) : '') + limb('M-66 -112Q-108 -112 -116 -144', arm) + limb('M66 -112Q108 -112 116 -144', arm) + E(-117, -148, 15, 15, hand) + E(117, -148, 15, 15, hand);
  return s;
}

/* ---------- benda berwajah (kaki di 0,0) ---------- */
const legs = (c = K) => L('M-30 -40V-10H-42M30 -40V-10H42', c, 11);
const arms = (y, w, up = 1) => L(`M${-w} ${y}Q${-w - 34} ${y + 6} ${-w - 36} ${y - 40 * up}`, K, 11) + L(`M${w} ${y}Q${w + 34} ${y + 6} ${w + 36} ${y - 40 * up}`, K, 11);
const T = {
  ketupat: (m = 'happy', hat) => legs() + L('M0 -300Q-34 -336 0 -350Q32 -336 0 -300', '#2f8f3e', 11) + G(0, -168, 3.05, `<g stroke-width="2">${P('M0 -44L44 0L0 44L-44 0Z', '#9ddb52').replace('stroke-width="6"', 'stroke-width="2.4"')}${p('M0 -42L10.5 -31.5L-31.5 10.5L-42 0ZM21 -21L31.5 -10.5L-10.5 31.5L-21 21Z', '#63bf45')}${L('M-22 -22L22 22M-33 -11L11 33M-11 -33L33 11M22 -22L-22 22M11 -33L-33 11M33 -11L-11 33', '#2f8f3e', 1.3)}</g>`) + E(0, -164, 82, 52, '#c9f08a') + face(0, -172, .95, m) + arms(-150, 112) + (hat ? G(0, 0, 1, peci(-254)) : ''),
  bedug: (m = 'joy') => P('M-120 0L-96 -70M120 0L96 -70', 'none') + limb('M-104 -4L-84 -70', '#8a4a25', 14) + limb('M104 -4L84 -70', '#8a4a25', 14) + E(0, -158, 128, 124, '#d9552b') + E(0, -158, 100, 96, '#fff0cf') + [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(k => e((114 * Math.cos(k * Math.PI / 6)).toFixed(1), (-158 + 110 * Math.sin(k * Math.PI / 6)).toFixed(1), 6, 6, '#ffd23f')).join('') + face(0, -170, 1.15, m) + G(118, -262, 1, limb('M0 0L44 -52', '#c98b4a', 10) + E(-4, 4, 17, 17, '#fff'), 0),
  moon: (m = 'sleepy') => G(0, -150, 1, P('M34 -150A150 150 0 1 0 128 92A124 124 0 0 1 34 -150Z', '#ffd84a') + p('M-116 20A150 150 0 0 0 100 104A150 130 0 0 1 -116 20Z', '#f7b52c') + face(-50, 6, .92, m) + P('M-60 -128L-78 -196Q20 -206 44 -146Z', '#5a6be0') + E(-84, -200, 17, 17, '#fff')),
  lantern: (m = 'happy') => L('M0 -300V-340') + P('M-64 -238Q0 -330 64 -238Z', '#ef6a32') + P('M-86 -238H86L66 -44H-66Z', '#ffe27a') + L('M-86 -238L-66 -44M86 -238L66 -44', '#ef6a32', 12) + face(0, -150, 1, m) + R(-84, -44, 168, 30, 10, '#ef6a32') + arms(-140, 80),
  mosque: (m = 'joy') => [-1, 1].map(q => R(q * 116 - 18, -200, 36, 198, 6, '#fff6df') + P(`M${q * 116 - 24} -200Q${q * 116} -262 ${q * 116 + 24} -200Z`, '#2aa8a0') + L(`M${q * 116} -236V-254`)).join('') + R(-92, -140, 184, 138, 8, '#fff6df') + P('M-84 -140C-128 -224 -40 -250 0 -292C40 -250 128 -224 84 -140Z', '#3cc4b8') + G(4, -314, .4, crescent('#ffd23f')) + face(0, -186, .9, m) + P('M-28 -4V-64Q0 -108 28 -64V-4Z', '#ef8a3c') + [-62, 62].map(q => P(`M${q - 13} -42V-74Q${q} -96 ${q + 13} -74V-42Z`, '#8fe0ff')).join(''),
  nastar: (m = 'love') => legs() + E(0, -142, 122, 108, '#ffc04a') + p('M-116 -120Q0 -40 116 -120Q96 -36 0 -36Q-96 -36 -116 -120Z', '#f09a2a') + L('M-70 -212L-34 -234M-20 -218L26 -236M34 -214L74 -214', '#fff0b8', 9) + E(0, -250, 15, 13, '#5b2c22') + face(0, -146, 1.1, m) + arms(-130, 116),
  jar: (m = 'cool') => R(-104, -236, 208, 232, 34, '#e3f6ff') + [[-66, -34], [-22, -34], [22, -34], [66, -34], [-46, -68], [0, -68], [46, -68]].map(a => E(a[0], a[1], 25, 21, '#ffb93b')).join('') + face(0, -160, 1.05, m) + R(-94, -290, 188, 56, 16, '#f0394f') + L('M-60 -262H60', '#ff9db0', 9) + arms(-130, 104) + L('M-82 -206V-120', '#fff', 10),
  opor: (m = 'joy') => L('M-60 -270Q-78 -294 -60 -314M0 -282Q-18 -306 0 -326M60 -270Q42 -294 60 -314', '#fff', 11) + E(0, -186, 134, 44, '#ffcf5a') + P('M-70 -196Q-96 -262 -40 -256Q4 -250 -8 -190Z', '#e08a3a') + limb('M-66 -246L-92 -276', '#fff6df', 10) + E(50, -204, 34, 28, '#fff') + e(50, -204, 14, 12, '#ffb52e') + P('M-138 -186Q0 -140 138 -186Q132 -20 40 -8H-40Q-132 -20 -138 -186Z', '#4f8fe8') + face(0, -98, 1.05, m) + L('M-112 -84L-96 -66M112 -84L96 -66', '#fff', 7),
  syrup: (m = 'wink') => R(-34, -330, 68, 34, 8, '#ffd23f') + P('M-28 -296V-250Q-82 -226 -82 -170V-22Q-82 -4 -62 -4H62Q82 -4 82 -22V-170Q82 -226 28 -250V-296Z', '#f0394f') + r(-76, -190, 152, 118, 0, '#fff') + L('M-82 -190H82M-82 -72H82') + face(0, -138, .95, m) + L('M-54 -222L-60 -206', '#ff9db0', 9) + arms(-120, 84),
  date: (m = 'happy') => legs() + G(0, -150, 1, E(0, 0, 92, 126, '#8a4325') + L('M-52 -70Q-66 0 -48 70M52 -70Q66 0 48 70', '#6a2f18', 6) + P('M-30 -114Q0 -150 30 -114Q0 -98 -30 -114Z', '#c98b4a') + e(-40, -76, 10, 20, '#b86a42')) + face(0, -158, 1, m) + arms(-130, 88),
  coin: (m = 'money') => legs() + E(0, -156, 124, 124, '#ffc52e') + `<circle cy="-156" r="100" fill="none" stroke="#e09a10" stroke-width="7"/>` + face(0, -160, 1.15, m) + arms(-140, 120) + L('M-78 -222Q-60 -244 -36 -250', '#fff3b8', 11),
  wallet: (m = 'puppy') => legs() + G(0, -240, 1, IT.uang, -8) + R(-128, -224, 256, 180, 26, '#a8623a') + L('M-112 -198H112', '#e0a878', 5) + face(-14, -130, 1.1, m) + R(84, -156, 58, 46, 14, '#ffc52e') + e(108, -133, 7, 7, K) + arms(-100, 122, .2),
  note: (m = 'cool') => legs() + G(0, -150, 1, R(-138, -86, 276, 172, 18, '#ff9db0') + `<rect x="-120" y="-68" width="240" height="136" rx="10" fill="none" stroke="#e0567a" stroke-width="5"/>` + e(0, 0, 76, 60, '#ffe0e6'), -5) + face(0, -160, 1, m) + arms(-150, 134),
  env: (m = 'joy') => legs() + G(-34, -262, .9, IT.uang, -14) + G(36, -262, .9, IT.uang, 14) + R(-104, -258, 208, 218, 18, '#ff5d5d') + P('M-104 -240Q0 -130 104 -240V-226Q0 -110 -104 -226Z', '#ff8a7a') + face(0, -124, 1, m) + arms(-120, 104),
  lapis: (m = 'happy') => legs() + ['#ff7aa8', '#fff0cf', '#7ccb4c', '#fff0cf', '#ff7aa8', '#7ccb4c'].map((c, k) => R(-108, -256 + k * 36, 216, 42, 10, c)).join('') + E(0, -150, 80, 48, '#fff0cf') + face(0, -158, .92, m) + arms(-130, 108),
  chili: (m = 'wow') => legs() + P('M-66 -220C-112 -130 -60 -40 40 -34C100 -30 130 -60 138 -92C84 -74 74 -130 66 -220Q0 -262 -66 -220Z', '#f0394f') + P('M-74 -214Q-40 -262 0 -258Q-4 -300 24 -312L34 -296Q18 -284 22 -256Q56 -254 76 -214Q40 -226 26 -206Q0 -228 -26 -206Q-46 -226 -74 -214Z', '#4fae3f') + face(0, -150, .92, m) + L('M-108 -240Q-124 -258 -108 -274M112 -240Q96 -258 112 -274', '#ff8c2e', 10),
  drink: (m = 'joy') => L('M30 -270L58 -346L96 -340', K, 20) + L('M30 -270L58 -346L96 -340', '#ff5d8f', 9) + P('M-98 -262H98L72 -4H-72Z', '#fff') + p('M-91 -220H91L69 -8H-69Z', '#ff86a0') + [[-46, -204, '#8fd14a'], [6, -210, '#ffd23f'], [50, -200, '#8fd14a'], [-20, -40, '#ffd23f'], [34, -44, '#fff']].map(a => R(a[0] - 16, a[1] - 14, 32, 30, 8, a[2])).join('') + face(0, -126, 1, m) + arms(-140, 90),
  phone: (m = 'money') => legs() + R(-86, -304, 172, 268, 28, '#3a3f6b') + r(-70, -284, 140, 214, 14, '#bff3ff') + face(0, -192, .95, m) + R(-54, -126, 108, 38, 14, '#2aa876') + `<text y="-99" text-anchor="middle" font-family="Arial,sans-serif" font-weight="900" font-size="22" fill="#fff">+ THR</text>` + arms(-160, 86),
  sandals: () => [[-68, -8, '#4f8fe8', 'wow'], [72, 8, '#ff5d8f', 'wink']].map(a => G(a[0], -140, 1, P('M-56 -96Q-56 -142 0 -142Q56 -142 56 -96Q56 -40 46 20Q56 130 0 132Q-56 130 -46 20Q-56 -40 -56 -96Z', a[2]) + L('M-50 -10Q-20 -56 0 -92Q20 -56 50 -10', K, 24) + L('M-50 -10Q-20 -56 0 -92Q20 -56 50 -10', '#fff', 12) + face(0, 50, .62, a[3]), a[1])).join(''),
  krupuk: (m = 'joy') => { let d = ''; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; d += (k ? 'Q' + (140 * Math.cos(a - .26)).toFixed(0) + ' ' + (-156 + 140 * Math.sin(a - .26)).toFixed(0) + ' ' : 'M') + (114 * Math.cos(a)).toFixed(0) + ' ' + (-156 + 114 * Math.sin(a)).toFixed(0); } return legs() + P(d + 'Q135 -192 114 -156Z', '#fff0cf') + L('M-84 -196Q-60 -240 -20 -236Q10 -260 50 -232Q92 -220 88 -170M-86 -120Q-60 -70 0 -76Q60 -60 86 -118', '#ff9db0', 9) + face(0, -160, 1, m) + arms(-140, 118); },
  suitcase: (m = 'joy') => L('M-40 -240V-286H40V-240', K, 20) + L('M-40 -240V-286H40V-240', '#c98b4a', 8) + E(-70, -12, 18, 16, K) + E(70, -12, 18, 16, K) + R(-122, -240, 244, 222, 30, '#26b3a6') + L('M-78 -238V-20M78 -238V-20', '#178077', 12) + face(0, -138, 1, m) + G(-96, -52, .42, IT.ketupat, -12) + G(98, -208, .5, IT.bintang, 10),
  lontong: (m = 'sleepy') => legs() + G(0, -154, 1, R(-70, -132, 140, 256, 56, '#5fbf4a') + L('M-40 -120V112M40 -120V112', '#3b9a35', 7) + R(-72, -84, 144, 16, 6, '#ffd23f') + R(-72, 72, 144, 16, 6, '#ffd23f'), 0) + face(0, -158, .88, m) + arms(-140, 72),
  star: (m = 'star') => legs() + star(0, -160, 146, '#ffd23f') + face(0, -156, .95, m),
  hen: (m = 'happy') => E(-40, -8, 30, 13, '#ff9f2e') + E(40, -8, 30, 13, '#ff9f2e') + P('M-60 -262Q-70 -306 -40 -296Q-28 -334 -8 -300Q22 -316 18 -266Z', '#f0394f') + P('M-20 -276C-110 -276 -92 -190 -112 -130C-128 -50 -70 -14 10 -14C110 -14 150 -90 138 -196Q112 -152 60 -170C52 -240 30 -276 -20 -276Z', '#ff8c4a') + P('M20 -128Q76 -140 96 -100Q62 -56 24 -78Z', '#ffd23f') + e(-46, -70, 30, 22, '#ffc08a') + face(-24, -206, .74, m, 0) + P('M-46 -196L-24 -176L-2 -196Q-24 -210 -46 -196Z', '#ffd23f') + r(-2, -270, 34, 9, 4, K) + G(26, -312, .72, IT.koin),
};
const wheel = (x, y, q) => E(x, y, q, q, '#3a3142') + e(x, y, q * .45, q * .45, '#fff');
const rider = (o, x, y, s) => G(x, y, s, beast({ pose: 'none', ...o }));
const A = {
  oren: { c: '#ffa53e', b: '#fff0d8', ear: 'cat', sn: 'cat', mk: 'tabby' }, abu: { c: '#b9bccb', b: '#fff', ear: 'cat', sn: 'cat' },
  putih: { c: '#fff', b: '#ffe6ee', ear: 'cat', sn: 'cat' }, panda: { c: '#fff', i: '#5a5264', b: '#fff', mk: 'panda', foot: '#4a4155', arm: '#4a4155' },
  bear: { c: '#b9774a', b: '#f3d3ae', i: '#f3d3ae' }, bunny: { c: '#fff', ear: 'bunny', sn: 'cat', b: '#ffe6ee' },
  goat: { c: '#f6ead8', ear: 'goat', sn: 'goat', b: '#e2c9a3' }, sheep: { c: '#5a4d5c', b: '#8b7b8c', ear: 'sheep', sn: 'smile', mk: 'fluff' },
  cow: { c: '#fff', b: '#ffc0c8', ear: 'cow', sn: 'cow', mk: 'cowp' }, camel: { c: '#e2aa63', b: '#f8dcae', ear: 'camel', sn: 'cow', tail: P('M40 -30Q60 -150 112 -140Q160 -130 140 -30Z', '#d1954b') },
  tiger: { c: '#ff9b3a', b: '#fff0d8', mk: 'tiger', i: '#fff0d8' }, lion: { c: '#ffc75a', b: '#fff0d8', ear: 'lion', i: '#d9772b' },
  gajah: { c: '#93b4e8', b: '#c9dbf8', ear: 'elephant', sn: 'trunk' }, koala: { c: '#a9b0c4', b: '#e8ebf4', ear: 'koala', sn: 'koala', i: '#f3f4fa' },
  giraffe: { c: '#ffd05a', b: '#fff0cf', ear: 'giraffe', sn: 'cow', mk: 'spots', i: '#a85e22' }, fox: { c: '#ff7f3e', b: '#fff', ear: 'cat', sn: 'bear', mk: 'fox', i: '#5a3030' },
  owl: { c: '#a8703f', b: '#f3d3ae', ear: 'owl', sn: 'beak', mk: 'owl', foot: '#ff9f2e' }, penguin: { c: '#3b4c78', b: '#fff', ear: 'none', sn: 'beak', mk: 'penguin', foot: '#ff9f2e' },
  duck: { c: '#ffd93b', b: '#fff0a8', ear: 'tuft', sn: 'bill', foot: '#ff9f2e' }, chick: { c: '#fff', b: '#fff0cf', ear: 'comb', sn: 'beak', foot: '#ff9f2e' },
  frog: { c: '#7ccb4c', b: '#d6f2a8', ear: 'frog', sn: 'frog', mk: 'frog' }, dino: { c: '#5cc9a0', b: '#d3f7dc', ear: 'dino', sn: 'smile', i: '#ff8c4a' },
  axo: { c: '#ffb3cf', b: '#ffe0ec', ear: 'axo', sn: 'smile', i: '#ff5d8f' }, deer: { c: '#d08a4e', b: '#fbe3c2', ear: 'deer' },
  mouse: { c: '#c4b6d9', b: '#f0e8fb', ear: 'mouse', sn: 'cat' }, hog: { c: '#f3cf9f', b: '#fff0d8', ear: 'hog', i: '#7a5038' },
  raccoon: { c: '#a7a3b5', b: '#fff', mk: 'raccoon', i: '#4f4a5c' }, hippo: { c: '#b79ae0', b: '#d9c6f5', sn: 'cow' },
};
const b = (k, o) => () => beast({ ...A[k], ...o });
const V = {
  car: () => L('M-60 -246H60', K, 8) + R(-84, -306, 78, 54, 10, '#c98b4a') + R(0, -290, 74, 40, 10, '#4f8fe8') + G(48, -314, .5, IT.ketupat, 20) + P('M-104 -140L-74 -236Q-70 -244 -58 -244H58Q70 -244 74 -236L104 -140Z', '#ff5d5d') + P('M-80 -148L-58 -222H58L80 -148Z', '#c5f1ff') + rider(A.oren, -36, -96, .32) + rider(A.bunny, 36, -96, .32) + R(-142, -150, 284, 118, 30, '#ff5d5d') + E(-104, -106, 21, 21, '#ffe27a') + E(104, -106, 21, 21, '#ffe27a') + face(0, -104, .86, 'happy') + wheel(-88, -24, 30) + wheel(88, -24, 30),
  scooter: () => wheel(-92, -36, 38) + wheel(96, -36, 38) + rider({ ...A.bear, shirt: '#2aa876', hat: 'peci', mood: 'joy' }, 12, -92, .72) + P('M-104 -56L-84 -190H-58L-44 -76H26Q40 -124 104 -116Q140 -100 136 -52H-20Z', '#4fc4e8') + E(-88, -168, 20, 20, '#ffe27a') + limb('M-70 -192L-34 -206', '#3a3142', 8) + R(78, -196, 78, 66, 9, '#c98b4a') + L('M78 -164H156M117 -196V-130', '#fff0cf', 7) + G(120, -226, .55, IT.ketupat, 12),
  train: () => L('M-160 -4H160', K, 9) + R(-20, -262, 150, 200, 14, '#4f8fe8') + R(-34, -286, 178, 30, 12, '#ffd23f') + R(6, -232, 98, 84, 10, '#c5f1ff') + rider({ ...A.panda, mood: 'joy' }, 55, -118, .36) + r(9, -150, 92, 10, 0, '#4f8fe8') + L('M6 -146H104') + R(-118, -262, 46, 74, 8, '#3a3f6b') + E(-94, -296, 25, 20, '#fff') + E(-60, -326, 32, 24, '#fff') + R(-146, -192, 150, 130, 44, '#ff5d5d') + face(-74, -128, .82, 'happy') + R(-150, -70, 288, 34, 10, '#ffd23f') + [-108, -40, 32, 100].map(x => wheel(x, -28, 25)).join(''),
  plane: () => G(0, -40, 1, P('M70 -150L122 -226H154L138 -130Z', '#ff5d8f') + P('M-154 -100Q-150 -168 -60 -170H90Q150 -164 156 -120Q130 -52 20 -46H-70Q-146 -46 -154 -100Z', '#fff') + P('M-22 -170Q-14 -234 36 -234Q76 -230 78 -170Z', '#c5f1ff') + rider({ ...A.penguin, mood: 'joy' }, 28, -140, .28) + L('M-22 -168H80') + face(-82, -112, .74, 'happy') + P('M-10 -86H92L56 2H18Z', '#ff5d8f') + G(-60, 26, .8, IT.ketupat, 14)),
  ship: () => L('M0 -160V-316', K, 13) + P('M10 -310Q120 -250 112 -172H10Z', '#fff6df') + P('M-10 -290Q-86 -230 -88 -172H-10Z', '#ffd23f') + G(50, -214, .4, crescent('#2aa876')) + rider({ ...A.frog, mood: 'joy' }, -56, -112, .42) + rider({ ...A.duck, mood: 'happy' }, 60, -112, .42) + P('M-154 -146H154Q136 -26 70 -20H-70Q-136 -26 -154 -146Z', '#d9552b') + L('M-146 -118H146', '#ffd23f', 9) + face(0, -76, .85, 'wink'),
  rocket: () => P('M-26 -48Q-34 20 0 34Q34 20 26 -48Z', '#ffb52e') + P('M-62 -120Q-118 -80 -104 -26L-52 -60ZM62 -120Q118 -80 104 -26L52 -60Z', '#ff5d5d') + P('M0 -330C-84 -250 -84 -120 -54 -46H54C84 -120 84 -250 0 -330Z', '#fff') + P('M0 -330C-34 -298 -54 -260 -63 -222H63C54 -260 34 -298 0 -330Z', '#ff5d5d') + E(0, -166, 48, 48, '#8fe0ff') + rider({ ...A.oren, mood: 'wow' }, 0, -104, .33) + face(0, -84, .5, 'happy'),
  ufo: () => p('M-60 -120L-130 0H130L60 -120Z', '#fff6a8') + G(0, -36, .72, IT.ketupat, 10) + P('M-74 -186Q-70 -300 0 -300Q70 -300 74 -186Z', '#c5f1ff') + rider({ c: '#9be36a', b: '#d6f2a8', ear: 'giraffe', i: '#ff5d8f', sn: 'smile', mood: 'wow' }, 0, -154, .4) + E(0, -164, 150, 48, '#8f7ae8') + [-96, -34, 34, 96].map(x => E(x, -156, 13, 13, '#ffd23f')).join(''),
  bajaj: () => P('M-112 -60L-86 -246Q-80 -270 -50 -270H92Q126 -268 126 -230V-60Z', '#ffb52e') + P('M-70 -150L-58 -236H8V-150Z', '#c5f1ff') + P('M28 -236H100V-80H28Z', '#7a4a2a') + rider({ ...A.tiger, hat: 'peci', mood: 'cool' }, -28, -128, .3) + rider({ ...A.koala, mood: 'joy' }, 66, -92, .36) + P('M-134 -148H20V-54H-124Q-146 -96 -134 -148Z', '#f0394f') + face(-60, -104, .66, 'happy') + wheel(-84, -26, 27) + wheel(84, -26, 27),
};
const duo = (l, q, item) => () => G(-74, 0, .74, beast({ ...l, pose: 'none' })) + G(78, 0, .74, beast({ ...q, pose: 'none' })) + G(2, -44, .95, IT[item]);
const peek = (o, item) => () => G(0, 44, 1.16, beast({ ...o, pose: 'none' })) + G(-112, -46, .95, IT[item], -10) + G(112, -46, .95, IT[item], 10) + E(-70, -28, 22, 18, o.c) + E(70, -28, 22, 18, o.c);

/* ---------- latar ---------- */
const rnd = (n) => { let x = n * 9301 + 49297; return () => (x = (x * 9301 + 49297) % 233280) / 233280; };
const BG = {
  rays: (H, a, c) => { let s = '', y = H * .62; for (let k = 0; k < 18; k += 2) { const t = k * Math.PI / 9, u = t + Math.PI / 9; s += `M200 ${y}L${200 + 900 * Math.cos(t)} ${y + 900 * Math.sin(t)}L${200 + 900 * Math.cos(u)} ${y + 900 * Math.sin(u)}Z`; } return p(s, c); },
  dots: (H, a, c) => { let s = ''; for (let y = -20, i = 0; y < H + 40; y += 38, i++) for (let x = -20 + (i % 2) * 24; x < 430; x += 48) s += e(x, y, 8, 8, c); return s; },
  check: (H, a, c) => { let s = ''; for (let x = -25; x < 430; x += 50) s += `<rect x="${x}" y="-20" width="25" height="${H + 40}" fill="${c}" opacity=".5"/>`; for (let y = -25; y < H + 30; y += 50) s += `<rect x="-20" y="${y}" width="440" height="25" fill="${c}" opacity=".5"/>`; return s; },
  stripe: (H, a, c) => { let s = ''; for (let x = -25; x < 430; x += 64) s += r(x, -20, 32, H + 40, 0, c); return s; },
  weave: (H, a, c) => { let s = ''; for (let y = 0, i = 0; y < H + 60; y += 34, i++) for (let x = (i % 2) * 34; x < 440; x += 68) s += p(`M${x} ${y - 28}L${x + 28} ${y}L${x} ${y + 28}L${x - 28} ${y}Z`, c); return s; },
  confetti: (H, a, c) => { const q = rnd(7), z = ['#ffd23f', '#ff5d8f', '#fff', '#4fc4e8', '#8fd14a']; let s = ''; for (let k = 0; k < 54; k++) s += `<rect x="${(q() * 410).toFixed(0)}" y="${(q() * H).toFixed(0)}" width="16" height="8" rx="3" fill="${z[k % 5]}" transform="rotate(${(q() * 90).toFixed(0)} ${(200).toFixed(0)} ${(H / 2).toFixed(0)})"/>`; return s + e(200, H + 40, 330, 150, c); },
  night: (H, a, c) => { const q = rnd(3); let s = ''; for (let k = 0; k < 34; k++) s += star(q() * 400, q() * H * .8, 4 + q() * 7, '#fff3b0', 0); return s + p(`M-20 ${H + 20}V${H - 150}H20V${H - 230}L32 ${H - 262}L44 ${H - 230}V${H - 150}H70Q70 ${H - 206} 120 ${H - 236}Q170 ${H - 206} 170 ${H - 150}H262Q264 ${H - 190} 300 ${H - 214}Q336 ${H - 190} 338 ${H - 150}H360V${H - 220}L371 ${H - 248}L382 ${H - 220}V${H - 150}H420V${H + 20}Z`, c); },
  hills: (H, a, c) => [[70, 60], [310, 96]].map(g => e(g[0], H * .4 + g[1], 46, 18, '#ffffffb0') + e(g[0] + 24, H * .4 + g[1] - 14, 28, 20, '#ffffffb0')).join('') + e(90, H + 30, 260, 190, c) + e(340, H + 60, 240, 190, c) + e(200, H + 90, 340, 150, '#ffffff38'),
  lamps: (H, a, c) => L(`M-20 ${H * .34}Q100 ${H * .46} 200 ${H * .37}T420 ${H * .34}`, c, 5) + [[38, .393], [118, .405], [282, .355], [362, .345]].map((g, i) => p(`M${g[0] - 13} ${H * g[1]}h26l-5 38h-16Z`, ['#ffd23f', '#ff8c4a'][i % 2])).join('') + e(200, H + 40, 330, 170, c),
  sea: (H, a, c) => { let s = ''; for (let j = 0; j < 4; j++) { const y = H - 150 + j * 44; let d = `M-60 ${y}`; for (let x = -60; x < 460; x += 52) d += 'q26 -26 52 0'; s += `<path d="${d}V${H + 20}H-60Z" fill="${c}" opacity="${.4 + j * .15}"/>`; } return s; },
  road: (H, a, c) => e(80, H - 60, 230, 150, c) + e(350, H - 50, 210, 130, c) + r(-20, H - 108, 440, 130, 0, '#5a5570') + [0, 1, 2, 3].map(k => r(k * 118 - 10, H - 62, 62, 9, 4, '#ffd23f')).join(''),
  space: (H, a, c) => { const q = rnd(11); let s = ''; for (let k = 0; k < 44; k++) s += e(q() * 400, q() * H, 1.5 + q() * 3, 1.5 + q() * 3, '#fff'); return s + e(56, H * .47, 34, 34, '#ff8c4a') + L(`M8 ${H * .49}Q56 ${H * .5} 106 ${H * .445}`, '#ffd23f', 7) + e(350, H * .6, 20, 20, '#4fc4e8') + e(200, H + 90, 340, 200, c); },
};

/* ---------- 60 desain: [nama, kategori, tulisan, latar, warna1, warna2, warna tulisan, gambar] ---------- */
const DESIGNS = [
  ['Kucing Oren Nagih THR', 'Hewan', 'THR-nya\nmana, Kak?', 'rays', '#ff6b57', '#ff8a6b', '#ffe14d', b('oren', { mood: 'puppy', hat: 'peci', hold: 'amplop' })],
  ['Ketupat Senyum', 'Makanan', 'Aku padamu\nketupatku', 'weave', '#ffd23f', '#ffc21a', '#fff', () => T.ketupat('love')],
  ['Kambing Minta Maaf', 'Hewan', 'Mbeeek...\nmaaf ya!', 'hills', '#7fd6f0', '#66bb52', '#fff', b('goat', { fit: ['#7a4fd0', '#ffd23f'], hold: 'ketupat', mood: 'joy' })],
  ['Bedug Heboh', 'Lebaran', 'Dug dug dug\nLebaran!', 'rays', '#2b9f92', '#3bb4a5', '#ffe14d', () => T.bedug('joy')],
  ['Motor Mudik', 'Mudik', 'Mudik dulu,\ngaes!', 'road', '#ffb84a', '#77c25a', '#fff', V.scooter],
  ['Bulan Ngantuk', 'Lebaran', 'Kurang tidur\ndemi takbiran', 'night', '#34408f', '#222b69', '#ffe14d', () => T.moon('sleepy')],
  ['Panda Kue Kering', 'Hewan', 'Diet mulai\nbesok ya', 'dots', '#ff9fc0', '#ffb5d0', '#fff', b('panda', { mood: 'joy', hold: 'toples', pose: 'hug' })],
  ['Dompet Pasrah', 'THR', 'Dompetku\nkuat kok...', 'stripe', '#7ec8f2', '#94d5f8', '#fff', () => T.wallet('puppy')],
  ['Kelinci Berhijab', 'Hewan', 'Cantik itu\nmemaafkan', 'check', '#ffe0ea', '#ffb0c8', '#e83f79', b('bunny', { hijab: '#ff7aa8', shirt: '#ff7aa8', hold: 'hati', pose: 'hug', mood: 'joy' })],
  ['Koin Sultan', 'THR', 'Hari ini\naku sultan', 'rays', '#7a45c9', '#8f5cdb', '#ffe14d', () => T.coin('money')],
  ['Sapi Selow', 'Hewan', 'Tenang,\nbelum Idul Adha', 'hills', '#ffd97a', '#8bcf5b', '#fff', b('cow', { mood: 'cool', hold: 'ketupat' })],
  ['Nastar Bucin', 'Makanan', 'Nas-tarikan\nhatiku', 'dots', '#f0506e', '#f76c86', '#ffe14d', () => T.nastar('love')],
  ['Unta Ekspres', 'Hewan', 'THR diantar\nunta ekspres', 'hills', '#ffb36b', '#f2cf86', '#fff', b('camel', { hat: 'putih', hold: 'amplop', mood: 'happy' })],
  ['Mobil Mudik', 'Mudik', 'Sudah sampai\nmana?', 'road', '#8adcf0', '#6bbd58', '#fff', V.car],
  ['Lentera Ceria', 'Lebaran', 'Terang terus\nrezekinya', 'lamps', '#3d2c80', '#56419f', '#ffe14d', () => T.lantern('happy')],
  ['Dino Lebaran', 'Hewan', 'Rawr!\nartinya maaf', 'confetti', '#ffb52e', '#ff9a2e', '#fff', b('dino', { mood: 'happy', hold: 'bintang', pose: 'cheer' })],
  ['HP Transfer', 'THR', 'Transfer\njuga boleh', 'check', '#c9f2e4', '#8fe0c5', '#118a63', () => T.phone('money')],
  ['Opor Juara', 'Makanan', 'Opor dulu,\ntimbangan nanti', 'rays', '#ff8a3c', '#ff9d58', '#fff', () => T.opor('joy')],
  ['Gajah Ingat Janji', 'Hewan', 'Gajah nggak\nlupa THR', 'dots', '#ffd84f', '#ffe27a', '#fff', b('gajah', { hold: 'uang', mood: 'wink', hat: 'peci' })],
  ['Sandal Tertukar', 'Lebaran', 'Sandal boleh\ntertukar', 'stripe', '#ffd97a', '#ffe39a', '#f0506e', T.sandals],
  ['Bebek Komplit', 'Hewan', 'Wek wek!\nWe-kasih THR', 'sea', '#aee9f7', '#3aa9d8', '#fff', b('duck', { mood: 'joy', hold: 'uang', pose: 'cheer' })],
  ['Roket Rezeki', 'THR', 'Rezekimu\nmeluncur!', 'space', '#2a2466', '#4a3fa0', '#ffe14d', V.rocket],
  ['Beruang Beneran', 'Hewan', 'Beruang:\nyang ber-uang', 'rays', '#36a77a', '#49b98b', '#ffe14d', b('bear', { hold: 'uang', pose: 'cheer', mood: 'money', shirt: '#fff0cf' })],
  ['Toples Misterius', 'Makanan', 'Isinya bukan\nrengginang', 'check', '#ffe6b8', '#ffc86e', '#e0452f', () => T.jar('cool')],
  ['Kereta Kampung', 'Mudik', 'Tut tut...\nkampung!', 'hills', '#ffe08a', '#74c465', '#f0503c', V.train],
  ['Penguin Kutub', 'Hewan', 'Dingin-dingin\nada THR', 'sea', '#cdeefd', '#7cc4ee', '#fff', b('penguin', { mood: 'joy', hold: 'amplop', hat: 'peci' })],
  ['Masjid Bahagia', 'Lebaran', 'Kembali\nke fitri', 'night', '#12706d', '#0c5553', '#ffe14d', () => T.mosque('joy')],
  ['Sirup Merah', 'Makanan', 'Manisnya\nLebaran', 'dots', '#ffb0bf', '#ffc6d0', '#fff', () => T.syrup('wink')],
  ['Kodok Koko', 'Hewan', 'Kodok pakai\nbaju koko', 'weave', '#ffc83d', '#ffb51f', '#fff', b('frog', { shirt: '#fff', fit: ['#3a62c9', '#ffd23f'], hat: null, mood: 'happy' })],
  ['Uang Kaget', 'THR', 'Baru cetak,\nmasih wangi', 'rays', '#1f9d8a', '#33b09c', '#fff', () => T.note('cool')],
  ['Kucing Berhijab', 'Hewan', 'Meong lahir\ndan batin', 'lamps', '#8fd3f5', '#5fb5e6', '#fff', b('abu', { hijab: '#7a5bd6', shirt: '#7a5bd6', hold: 'lentera', mood: 'happy' })],
  ['Pesawat Rindu', 'Mudik', 'Terbang\nke rumah nenek', 'sea', '#ffb7a1', '#fff0df', '#fff', V.plane],
  ['Kurma Kalem', 'Makanan', 'Kurma-afkan\nkamu', 'stripe', '#f6d08a', '#fadfab', '#a3431f', () => T.date('happy')],
  ['Singa Raja THR', 'Hewan', 'Raja THR\nsejagat', 'rays', '#e84a5f', '#f26375', '#ffe14d', b('lion', { mood: 'cool', hold: 'koin', pose: 'cheer' })],
  ['UFO Ketupat', 'Mudik', 'Ketupat kami\ndiculik!', 'space', '#1d2f5f', '#2f8f7a', '#a8ff7a', V.ufo],
  ['Koala Peluk', 'Hewan', 'Peluk jauh,\nmaaf dekat', 'hills', '#ffc3d3', '#8fd08a', '#fff', b('koala', { mood: 'sleepy', hold: 'ketupat', pose: 'hug' })],
  ['Amplop Happy', 'THR', 'Isinya\ndoa & duit', 'confetti', '#4a7de0', '#3567c8', '#ffe14d', () => T.env('joy')],
  ['Domba Wangi', 'Hewan', 'Sudah mandi\nsudah wangi', 'check', '#d9f1ff', '#9fd6f5', '#2f77c9', b('sheep', { mood: 'joy', shirt: '#fff', fit: ['#ff7a5a', '#ffe14d'], hold: 'bintang' })],
  ['Cabai Kaget', 'Makanan', 'Pedasnya\nkapan nikah?', 'rays', '#ffc93d', '#ffd766', '#e8353f', () => T.chili('wow')],
  ['Jerapah Tinggi', 'Hewan', 'Setinggi\ndoaku untukmu', 'hills', '#63c5e8', '#f2c14a', '#fff', b('giraffe', { mood: 'happy', hold: 'bintang' })],
  ['Koper Pulang', 'Mudik', 'Berangkat 1 tas\npulang 5 tas', 'dots', '#ffcf5c', '#ffdb80', '#fff', () => T.suitcase('joy')],
  ['Rubah Berubah', 'Hewan', 'Rubah jadi\nlebih baik', 'lamps', '#1f6f78', '#2b8a90', '#ffe14d', b('fox', { hat: 'peci', shirt: '#fff0cf', hold: 'lentera', mood: 'joy' })],
  ['Kue Lapis', 'Makanan', 'Maafku\nberlapis-lapis', 'stripe', '#a6e3c0', '#b9ecce', '#f04f86', () => T.lapis('happy')],
  ['Burung Hantu Takbir', 'Hewan', 'Begadang\ntakbiran', 'night', '#4a2f86', '#331f63', '#ffe14d', b('owl', { mood: 'wow', hold: 'bedug', hat: 'putih' })],
  ['Kapal Kampung', 'Mudik', 'Berlayar\nke hati ibu', 'sea', '#ffd98f', '#2f9fd0', '#fff', V.ship],
  ['Axolotl Imut', 'Hewan', 'Imut-imut\nminta THR', 'sea', '#8a6fe0', '#6f54cc', '#ffe14d', b('axo', { mood: 'puppy', hold: 'amplop', pose: 'hug' })],
  ['Es Buah Segar', 'Makanan', 'Segarnya\nsilaturahmi', 'confetti', '#35b7c9', '#25a0b5', '#fff', () => T.drink('joy')],
  ['Macan Jinak', 'Hewan', 'Macan jinak\nkalau ada THR', 'weave', '#5ecb9b', '#4abb89', '#fff', b('tiger', { mood: 'money', hold: 'uang', pose: 'hug' })],
  ['Bintang Keluarga', 'Lebaran', 'Kamu bintang\nLebaran', 'space', '#5b2a86', '#7a3fae', '#ffe14d', () => T.star('star')],
  ['Landak Lembut', 'Hewan', 'Luar tajam\ndalam lembut', 'hills', '#ffcf9a', '#9acb6a', '#d9482f', b('hog', { mood: 'happy', hold: 'hati', pose: 'hug' })],
  ['Bajaj Silaturahmi', 'Mudik', 'Keliling\nsalam-salaman', 'road', '#a5dcf7', '#7cc668', '#f0503c', V.bajaj],
  ['Tikus Kecil', 'Hewan', 'Kecil orangnya\nbesar THR-nya', 'dots', '#ff8f6b', '#ffa384', '#fff', b('mouse', { mood: 'star', hold: 'koin', pose: 'cheer' })],
  ['Kerupuk Kriuk', 'Makanan', 'Kriuk kriuk\nmaafin aku', 'check', '#ffd1c4', '#ff9f8a', '#d92f45', () => T.krupuk('joy')],
  ['Rusa Rasa', 'Hewan', 'Rusa-rusanya\naku kangen', 'lamps', '#e86a5a', '#c94f45', '#ffe14d', b('deer', { mood: 'love', hold: 'lentera', hat: null })],
  ['Celengan Ayam', 'THR', 'Tabung dulu,\njajan nanti', 'weave', '#8fc9ff', '#7bbcf8', '#fff', () => T.hen('happy')],
  ['Rakun Baik', 'Hewan', 'Bukan maling,\ncuma nagih', 'stripe', '#5cc2a8', '#6fd0b8', '#fff', b('raccoon', { mood: 'wink', hold: 'amplop', fit: ['#d94a5a', '#ffd23f'] })],
  ['Kuda Nil Kenyang', 'Hewan', 'Kenyang itu\nibadah juga', 'rays', '#ffb8d2', '#ffc8dc', '#8d4fd0', b('hippo', { mood: 'sleepy', hold: 'ketupat', pose: 'cheer' })],
  ['Ketupat Berpeci', 'Lebaran', 'Mohon maaf\nlahir & batin', 'lamps', '#f0503c', '#d43c2e', '#ffe14d', () => T.ketupat('joy', 1)],
  ['Lontong Mager', 'Makanan', 'Rebahan dulu\nhabis opor', 'dots', '#c6b2f5', '#d5c6fa', '#fff', () => T.lontong('sleepy')],
  ['Ayam Selamat', 'Hewan', 'Selamat dari\nopor!', 'hills', '#ffd23f', '#e88a4a', '#e8353f', b('chick', { mood: 'wow', hold: 'balon', pose: 'cheer' })],
  ['Sahabat Panda & Oren', 'Hewan', 'Musuhan?\nkosong-kosong', 'confetti', '#ff7d9c', '#f0608a', '#fff', duo({ ...A.panda, hat: 'peci', mood: 'joy' }, { ...A.oren, mood: 'joy' }, 'ketupat')],
  ['Koki Beruang', 'Makanan', 'Chef Lebaran\nsiap masak', 'check', '#fff0cf', '#ffd27a', '#e0452f', b('bear', { hat: 'koki', shirt: '#f0506e', hold: 'toples', mood: 'joy' })],
  ['Kucing Ngintip', 'THR', 'Ngintip\nisi amplop', 'rays', '#38b2d8', '#55c2e3', '#ffe14d', peek({ ...A.putih, mood: 'wow' }, 'koin')],
  ['Pasangan Kelinci', 'Lebaran', 'Kami sekeluarga\nmohon maaf', 'lamps', '#4aa88c', '#38937a', '#ffe14d', duo({ ...A.bunny, hat: null, shirt: '#4a7de0', mood: 'joy' }, { ...A.bunny, hijab: '#ff7aa8', shirt: '#ff7aa8', mood: 'joy' }, 'lentera')],
].map((a, i) => ({ id: 'd' + (i + 1), name: a[0], cat: a[1], text: a[2], bg: a[3], c1: a[4], c2: a[5], tc: a[6], art: a[7] }));

/* H = tinggi desain (unit), bl = bleed (unit) */
const svgWrap = (H, bl, pxW, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${pxW}" height="${Math.round(pxW * (H + 2 * bl) / (400 + 2 * bl))}" viewBox="${-bl} ${-bl} ${400 + 2 * bl} ${H + 2 * bl}">${inner}</svg>`;
function frontSVG(d, H, bl, pxW) {
  const base = H - 74, top = 34 + H * .31, s = Math.min(1.14, (base - top) / 318);
  return svgWrap(H, bl, pxW, r(-20, -20, 440, H + 40, 0, d.c1) + BG[d.bg](H, d.c1, d.c2) + `<ellipse cx="200" cy="${base}" rx="${128 * s}" ry="${15 * s}" fill="${K}" opacity=".22"/>` + G(200, base, s, d.art()));
}
function backSVG(d, H, bl, pxW) {
  let s = r(-20, -20, 440, H + 40, 0, d.c1);
  const m = [star(0, 0, 15, d.c2, 0), G(0, 0, .34, crescent(d.c2, 0)), p('M0 -17L17 0L0 17L-17 0Z', d.c2)];
  for (let y = 24, i = 0; y < H + 30; y += 56, i++) for (let x = 28 + (i % 2) * 34, j = 0; x < 420; x += 68, j++) s += G(x, y, 1, m[(i + j) % 3], 10);
  if (d.art) s += G(200, H * .59, .3 * H / 600, d.art());
  return svgWrap(H, bl, pxW, s);
}
