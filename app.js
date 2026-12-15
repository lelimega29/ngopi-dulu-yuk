/* =====================================================================
   NGOPI DULU YUK! — TOKO v2 · app.js
   Tanpa framework. Data dari config.js, catalog.js, outlets.js.
   ===================================================================== */
(function () {
  'use strict';

  // ---------- Helpers ----------
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const rp = n => 'Rp' + Math.round(n).toLocaleString('id-ID');
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem('ndy2.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ndy2.' + k, JSON.stringify(v)); } catch (e) {} }
  };
  const ICON = {
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>',
    geo: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="7"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="m9 6 6 6-6 6"/></svg>',
    trophy: '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/></svg>',
    wa: '<svg viewBox="0 0 24 24"><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 1-.6 1.6c-3.3.4-7.3-3.6-6.9-6.9L10.6 8l1 2z"/></svg>',
    bell: '<svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    copy: '<svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/></svg>'
  };
  const MODE_ORDER = ['tiket', 'menu', 'seliter', 'bundling'];
  const SORTS = { pop: 'Populer', cheap: 'Termurah', pricey: 'Termahal', az: 'A–Z', save: 'Paling hemat' };

  // ---------- State ----------
  const brandIds = Object.keys(BRANDS);
  const fromUrl = (new URLSearchParams(location.search).get('b') || location.hash.slice(1) || '').toLowerCase();
  const S = {
    brand: brandIds.includes(fromUrl) ? fromUrl : store.get('brand', 'kopken'),
    outlets: store.get('outlets2', {}),     // brandId -> id outlet
    mode: null, cat: 'Semua', q: '', sort: 'pop',
    cart: store.get('cart2', { brand: null, outlet: null, lines: [] }),
    form: store.get('form', { name: '', phone: '', address: '' }),
    pickup: 'now', tz: 'WIB', bag: false, voucher: null, cartNote: ''   // voucher: { code, cut, min, label }
  };
  if (!BRANDS[S.brand]) S.brand = 'kopken';

  const B = () => BRANDS[S.brand];
  const outletId = (bid = S.brand) => S.outlets[bid];
  const outletOf = (bid = S.brand) => { const id = outletId(bid); return id == null ? null : (OUTLET_CACHE[bid] || []).find(o => o.id === id) || null; };
  const outletTitle = (o, bid = S.brand) => o ? `${BRANDS[bid].name} ${o.name}` : '';
  const modesOf = b => MODE_ORDER.filter(m => b.modes[m] && b.modes[m].length);
  const priceOf = (it, bid = S.brand) => it.price + ((outletOf(bid)?.premium && it.mode !== 'tiket') ? PREMIUM_SURCHARGE : 0);
  let ITEMS = new Map();
  const findItem = key => ITEMS.get(key);
  function indexItems() {
    ITEMS = new Map();
    Object.values(BRANDS).forEach(b => Object.values(b.modes).forEach(list => list.forEach(it => ITEMS.set(it.key, it))));
  }

  // ---------- Supabase (REST, tanpa library) ----------
  // Jika supabaseUrl/supabaseKey di config.js diisi, menu, stok, outlet, jam buka, biaya, voucher,
  // leaderboard & pesanan memakai database. Jika gagal, website memakai data cadangan lokal.
  const DB = SITE.supabaseUrl && SITE.supabaseKey ? (() => {
    const base = SITE.supabaseUrl.replace(/\/+$/, '') + '/rest/v1/';
    const headers = { apikey: SITE.supabaseKey };
    async function fail(r) {
      let j = {}; try { j = await r.json(); } catch (e) {}
      const err = new Error(j.message || 'HTTP ' + r.status); err.code = j.code; err.status = r.status; return err;
    }
    const timeout = ms => (window.AbortSignal && AbortSignal.timeout) ? AbortSignal.timeout(ms) : undefined;
    return {
      async get(path, range) {
        const r = await fetch(base + path, { headers: range ? { ...headers, Range: range } : headers, signal: timeout(12000) });
        if (!r.ok) throw await fail(r);
        return r.json();
      },
      async rpc(fn, body) {
        const r = await fetch(base + 'rpc/' + fn, { method: 'POST', headers: { ...headers, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: timeout(15000) });
        if (!r.ok) throw await fail(r);
        return r.json();
      }
    };
  })() : null;
  const isBusinessError = e => e && e.code === 'P0001';   // pesan dari `raise exception` di fungsi database

  // Menu dari tabel products → format katalog
  const inferMode = p => p.mode || (p.bundle ? 'bundling' : /(1l|liter|seliter)/i.test(p.category) ? 'seliter' : 'menu');
  const inferOpt = (p, mode) => p.options || (mode === 'bundling' || mode === 'tiket' ? 'none' : mode === 'seliter' ? 'liter'
    : /(snack|roti|food|deli|makan|nasi|pasta|ayam|korean|bakery|toast)/i.test(p.category) ? 'food' : 'drink');
  const DEFAULT_EMOJI = { tiket: '🎟️', seliter: '🫙', bundling: '🎁', food: '🍽️', tea: '🧋' };
  function mapProduct(p, b) {
    const mode = inferMode(p), opt = inferOpt(p, mode);
    const it = {
      id: Number(p.id), key: 'p' + p.id, mode, opt, cat: mode === 'bundling' ? 'Bundling' : p.category, name: p.name,
      price: p.price, normal: p.normal_price || 0, desc: p.description || '', image: p.image_url || '',
      emoji: p.emoji || DEFAULT_EMOJI[mode] || DEFAULT_EMOJI[opt] || b.emoji, best: !!p.best_seller, soldout: !p.available
    };
    if (mode === 'tiket') it.seat = true;
    if (mode === 'bundling') {
      it.bundle = true;
      if (p.pick) { it.pick = p.pick_slots ? p.pick_slots.length : p.pick; it.from = p.pick_from || [].concat(...(p.pick_slots || [])); it.slots = p.pick_slots || null; }
      else { it.fixed = (p.bundle || []).map(x => x.name + (x.size ? ` (${x.size})` : '')); it.pick = it.fixed.length || 1; }
      if (!it.desc) it.desc = it.fixed ? it.fixed.join(' + ') : `Pilih ${it.pick} item.`;
    }
    return it;
  }
  const brandByDb = name => brandIds.find(id => BRANDS[id].db === name || BRANDS[id].name === name);

  let catalogAt = 0;
  async function loadCatalog() {
    if (!DB) return false;
    const [products, settings] = await Promise.all([
      DB.get('products?select=*&order=sort_order.asc,id.asc'),
      DB.get('settings?select=key,value').catch(() => [])
    ]);
    const grouped = {};
    products.forEach(p => { const bid = brandByDb(p.brand); if (bid) (grouped[bid] = grouped[bid] || []).push(p); });
    Object.entries(grouped).forEach(([bid, rows]) => {
      const b = BRANDS[bid], modes = {};
      rows.forEach(p => { const it = mapProduct(p, b); (modes[it.mode] = modes[it.mode] || []).push(it); });
      b.modes = modes; b.fromDb = true;
    });
    applySettings(settings);
    indexItems();
    catalogAt = Date.now();
    return true;
  }
  function applySettings(rows) {
    rows.forEach(({ key, value: v }) => {
      if (!v) return;
      if (key === 'toko') {
        if (v.open) SITE.openHour = v.open;
        if (v.close) SITE.closeHour = v.close;
        if (v.closed != null) SITE.forceClosed = !!v.closed;
        if (v.closed_message) SITE.closedMessage = v.closed_message;
        const f = v.fees || {};
        const set = (k, src) => { if (f[src] != null) SITE.fees[k] = +f[src]; };
        set('servicePerCup', 'service_per_cup'); set('singleCupFee', 'single_cup'); set('bag', 'bag'); set('seliterDelivery', 'seliter_delivery');
        if (f.premium != null) PREMIUM_SURCHARGE = +f.premium;
        ['drink', 'tea'].forEach(o => { const add = f.large?.[o]; const g = OPTION_SETS[o]?.find(x => x.id === 'size'); if (add != null && g) g.choices[1][1] = +add; });
      }
      if (key === 'wifi') brandIds.forEach(id => { const w = v[BRANDS[id].db] || v[BRANDS[id].name]; if (Array.isArray(w) && w.length) BRANDS[id].wifi = w; });
      if (key === 'announcement' && String(v.status).toUpperCase() === 'TUTUP') SITE.forceClosed = true;
    });
  }

  // Outlet: dari database per brand (bertahap 1000 baris), cadangan dari outlets.js
  const OUTLET_CACHE = {};
  const localOutlets = bid => (OUTLETS[bid] || []).map((o, i) => ({ id: 'L' + i, local: true, name: o[0], city: o[1], address: o[2], hours: o[3], premium: !!o[4] }));
  async function loadOutlets(bid) {
    if (OUTLET_CACHE[bid]) return OUTLET_CACHE[bid];
    let list = [];
    const b = BRANDS[bid];
    if (DB) {
      try {
        for (let from = 0; ; from += 1000) {
          const rows = await DB.get(`outlets?select=*&brand=eq.${encodeURIComponent(b.db)}&order=id.asc`, `${from}-${from + 999}`);
          rows.forEach(r => {
            let name = r.name;
            [b.db, b.name].forEach(pre => { if (name.toLowerCase().startsWith(pre.toLowerCase() + ' ')) name = name.slice(pre.length + 1); });
            list.push({ id: Number(r.id), name, city: r.city || 'Lainnya', address: r.address || '', hours: r.hours || '', premium: !!r.premium });
          });
          if (rows.length < 1000) break;
        }
      } catch (e) { console.warn('Gagal memuat outlet dari server:', e); list = []; }
    }
    if (!list.length) list = localOutlets(bid);
    OUTLET_CACHE[bid] = list;
    return list;
  }

  // ---------- Time / open state (WIB) ----------
  function nowWIB() {
    const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const h = +p.find(x => x.type === 'hour').value % 24, m = +p.find(x => x.type === 'minute').value;
    return h * 60 + m;
  }
  const toMin = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const isOpen = () => !SITE.forceClosed && nowWIB() >= toMin(SITE.openHour) && nowWIB() < toMin(SITE.closeHour);

  // ---------- Theme & brand color ----------
  function applyBrandColor() {
    const b = B();
    document.documentElement.style.setProperty('--brand', b.color);
    if (document.documentElement.dataset.theme !== 'dark') document.documentElement.style.setProperty('--brand-soft', b.soft);
    else document.documentElement.style.removeProperty('--brand-soft');
  }
  function setTheme(t) {
    if (t === 'dark') document.documentElement.dataset.theme = 'dark'; else delete document.documentElement.dataset.theme;
    store.set('theme', t);
    $('#themeBtn').innerHTML = t === 'dark' ? ICON.sun : ICON.moon;
    $('meta[name="theme-color"]').content = t === 'dark' ? '#15110E' : '#FFF8F1';
    applyBrandColor();
  }

  // ---------- Toast ----------
  let toastT;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------- Sheets ----------
  let lastFocus = null;
  function openSheet(id, html, { center = false } = {}) {
    let bg = document.getElementById(id);
    if (!bg) {
      bg = document.createElement('div'); bg.className = 'sheet-bg'; bg.id = id;
      bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"></div>`;
      bg.addEventListener('click', e => { if (e.target === bg) closeSheet(id); });
      $('#sheets').appendChild(bg);
    }
    const sh = bg.firstElementChild;
    sh.className = 'sheet' + (center ? ' center-mobile' : '');
    sh.innerHTML = (center ? '' : '<div class="handle"></div>') + html;
    $$('[data-close]', sh).forEach(b => b.addEventListener('click', () => closeSheet(id)));
    if (!bg.classList.contains('open')) {
      lastFocus = document.activeElement;
      requestAnimationFrame(() => bg.classList.add('open'));
      document.body.style.overflow = 'hidden';
      setTimeout(() => { const f = sh.querySelector('[autofocus]') || sh.querySelector('.close'); f && f.focus({ preventScroll: true }); }, 60);
    }
    return sh;
  }
  function closeSheet(id) {
    const bg = document.getElementById(id); if (!bg) return;
    bg.classList.remove('open');
    if (!$$('.sheet-bg.open').length && !$('#drawer').classList.contains('open')) document.body.style.overflow = '';
    lastFocus && lastFocus.focus && lastFocus.focus({ preventScroll: true });
  }
  const head = (eyebrow, title) => `<div class="sheet-head"><div><div class="eyebrow">${eyebrow}</div><h3 class="sheet-title">${title}</h3></div><button class="close" data-close aria-label="Tutup">${ICON.close}</button></div>`;
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const open = $$('.sheet-bg.open'); if (open.length) closeSheet(open[open.length - 1].id); else closeDrawer();
  });

  // ---------- Drawer ----------
  function openDrawer() { renderDrawer(); $('#drawer').classList.add('open'); $('#drawer').setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; }
  function closeDrawer() { $('#drawer').classList.remove('open'); $('#drawer').setAttribute('aria-hidden', 'true'); if (!$$('.sheet-bg.open').length) document.body.style.overflow = ''; }
  function renderDrawer() {
    const admins = SITE.admins.map(a => `<a class="drawer-item" href="https://wa.me/${a.wa}" target="_blank" rel="noopener"><span class="di-ico">${ICON.wa}</span><span>Chat ${esc(a.name)}<small>${esc(a.display)}</small></span></a>`).join('');
    $('#drawerBody').innerHTML = `
      <div class="drawer-label">Brand</div>
      ${brandIds.map(id => `<button class="drawer-item ${id === S.brand ? 'active' : ''}" data-brand="${id}"><span class="di-ico" style="background:${BRANDS[id].soft}">${BRANDS[id].emoji}</span><span>${esc(BRANDS[id].name)}<small>${modesOf(BRANDS[id]).map(m => MODE_LABELS[m].label).join(' · ')}</small></span></button>`).join('')}
      <div class="drawer-label">Lainnya</div>
      <button class="drawer-item" data-act="orders"><span class="di-ico">${ICON.clock}</span><span>Riwayat pesanan<small>Tersimpan di perangkat ini</small></span></button>
      <button class="drawer-item" data-act="lb"><span class="di-ico">${ICON.trophy}</span><span>Leaderboard<small>Pelanggan paling setia</small></span></button>
      <button class="drawer-item" data-act="rules"><span class="di-ico">${ICON.book}</span><span>Cara order</span></button>
      ${admins}
      ${SITE.waChannel ? `<a class="drawer-item" href="${SITE.waChannel}" target="_blank" rel="noopener"><span class="di-ico">${ICON.bell}</span><span>Saluran promo<small>Info promo & jam buka</small></span></a>` : ''}
      ${DB ? `<a class="drawer-item" href="lama/?admin=1"><span class="di-ico">🔐</span><span>Admin Panel<small>Pesanan & stok menu</small></span></a>` : ''}`;
    $$('[data-brand]', $('#drawerBody')).forEach(b => b.onclick = () => { closeDrawer(); setBrand(b.dataset.brand); });
    $$('[data-act]', $('#drawerBody')).forEach(b => b.onclick = () => {
      closeDrawer();
      ({ orders: openOrders, lb: openLeaderboard, rules: () => openWelcome(true) })[b.dataset.act]();
    });
  }

  // ---------- Brand / outlet ----------
  function setBrand(id) {
    if (!BRANDS[id]) return;
    S.brand = id; S.mode = null; S.cat = 'Semua'; S.q = ''; $('#search').value = '';
    store.set('brand', id);
    history.replaceState(null, '', id === 'kopken' ? location.pathname : `?b=${id}`);
    applyBrandColor(); renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    loadOutlets(id).then(() => {
      if (S.brand !== id) return;
      renderOutletCard(); renderMenu();
      if (outletOf() == null) setTimeout(openOutlets, 250);
    });
  }
  function renderHero() {
    const b = B();
    $('#heroBadge').textContent = b.emoji;
    $('#heroKicker').textContent = b.cinema ? 'Nonton lebih hemat' : 'Hemat sampai 40%';
    $('#heroTitle').innerHTML = b.cinema ? `Tiket & snack<br>${esc(b.name)} lebih murah.` : `${esc(b.name)} favoritmu,<br>harga lebih ramah.`;
    $('#heroSub').textContent = b.cinema ? 'Pilih bioskop, kursi, dan combo snack. Admin bantu belikan, kamu tinggal nonton.' : 'Pilih outlet, pilih menu, kirim ke WhatsApp admin. Tinggal ambil, gak pake antri.';
    $('#wifiBtn').classList.toggle('hidden', !b.wifi?.length);
  }
  function renderBrandStrip() {
    $('#brandStrip').innerHTML = brandIds.map(id => {
      const b = BRANDS[id];
      return `<button class="brand-pill ${id === S.brand ? 'active' : ''}" data-id="${id}" style="--bc:${b.color};--bs:${b.soft}" aria-pressed="${id === S.brand}"><span class="bp-ico">${b.emoji}</span>${esc(b.name)}</button>`;
    }).join('');
    $$('.brand-pill').forEach(p => p.onclick = () => p.dataset.id !== S.brand && setBrand(p.dataset.id));
    const act = $('.brand-pill.active'); act && act.scrollIntoView({ inline: 'center', block: 'nearest' });
  }
  function renderOutletCard() {
    const o = outletOf(), c = $('#outletCard');
    c.classList.toggle('empty', !o);
    c.innerHTML = `<span class="oc-pin">${ICON.pin}</span><span class="oc-txt">${o
      ? `<small>${B().cinema ? 'Bioskop' : 'Pickup di'} · ${esc(o.hours)}</small><b>${esc(outletTitle(o))}${o.premium ? '<span class="tag">Outlet premium</span>' : ''}</b>`
      : `<small>Belum pilih outlet</small><b>Pilih outlet ${esc(B().name)} dulu</b>`}</span><span class="oc-change">${o ? 'Ganti' : 'Pilih'}</span>`;
  }

  async function openOutlets(sortGeo) {
    const bid = S.brand;
    if (!OUTLET_CACHE[bid]) {
      openSheet('outletSheet', `${head('Outlet pesanan', `Pilih outlet ${esc(B().name)}`)}<div class="empty-state"><div class="em">⏳</div><b>Memuat daftar outlet…</b></div>`);
      await loadOutlets(bid);
      if (S.brand !== bid || !document.getElementById('outletSheet').classList.contains('open')) return;
    }
    const list = [...OUTLET_CACHE[bid]];
    const sh = openSheet('outletSheet', `${head('Outlet pesanan', `Pilih outlet ${esc(B().name)}`)}
      <label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input type="search" id="outletQ" placeholder="Cari nama outlet atau daerah…" autocomplete="off" /></label>
      <button class="geo" id="geoBtn"><span class="ri">${ICON.geo}</span><span><b>Pakai lokasi saya</b><small>Urutkan dari yang terdekat</small></span></button>
      <div class="list" id="outletList"></div>`);
    let geo = sortGeo || null;
    const draw = () => {
      const q = $('#outletQ', sh).value.trim().toLowerCase();
      let rowsList = list.filter(o => !q || (o.name + ' ' + o.city + ' ' + o.address).toLowerCase().includes(q));
      if (geo) {
        rowsList = rowsList.map(o => ({ ...o, d: CITY_COORDS[o.city] ? dist(geo, CITY_COORDS[o.city]) : 9e9 })).sort((a, b) => a.d - b.d);
      }
      let html = '', city = null;
      rowsList.slice(0, 200).forEach(o => {
        if (!geo && o.city !== city) { city = o.city; html += `<div class="city-head">${esc(city)}</div>`; }
        html += `<button class="row-btn ${o.id === outletId() ? 'active' : ''}" data-i="${o.id}"><span class="ri">${ICON.pin}</span><span class="rt"><b>${esc(o.name)}${o.premium ? '<span class="tag">Premium</span>' : ''}</b><small>${esc(o.address)}</small></span><span class="rr">${geo && o.d < 9e9 ? `±${o.d.toFixed(o.d < 10 ? 1 : 0)} km` : esc(o.hours)}</span></button>`;
      });
      if (!rowsList.length) html = `<div class="empty-state"><div class="em">🔍</div><b>Outlet tidak ditemukan</b>Coba kata kunci lain.</div>`;
      else if (rowsList.length > 200) html += `<p class="muted center-txt">Tampil 200 dari ${rowsList.length} outlet. Ketik nama untuk mempersempit.</p>`;
      $('#outletList', sh).innerHTML = html;
      $$('[data-i]', sh).forEach(b => b.onclick = () => chooseOutlet(list.find(o => String(o.id) === b.dataset.i).id));
    };
    // Kelompokkan per kota
    list.sort((a, b) => a.city.localeCompare(b.city) || a.name.localeCompare(b.name));
    $('#outletQ', sh).oninput = draw;
    $('#geoBtn', sh).onclick = () => {
      if (!navigator.geolocation) return toast('Browser tidak mendukung lokasi');
      toast('Mencari lokasimu…');
      navigator.geolocation.getCurrentPosition(p => { geo = [p.coords.latitude, p.coords.longitude]; draw(); toast('Diurutkan dari yang terdekat'); },
        () => toast('Izin lokasi ditolak'), { timeout: 10000, maximumAge: 600000 });
    };
    draw();
  }
  function dist(a, b) {
    const R = 6371, r = x => x * Math.PI / 180, dLat = r(b[0] - a[0]), dLon = r(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function chooseOutlet(i) {
    const prev = outletId();
    S.outlets[S.brand] = i; store.set('outlets2', S.outlets);
    if (S.cart.brand === S.brand && S.cart.lines.length && prev !== i) {
      S.cart.outlet = i; recalcCartPrices(); saveCart();
      toast('Outlet diganti, harga keranjang disesuaikan');
    } else toast('Outlet dipilih ✓');
    closeSheet('outletSheet'); renderOutletCard(); renderMenu(); renderCartBar();
  }

  // ---------- Toolbar ----------
  function renderModes() {
    const ms = modesOf(B());
    if (!ms.includes(S.mode)) S.mode = ms.includes('menu') && !B().cinema ? 'menu' : ms[0];
    $('#modeTabs').innerHTML = ms.map(m => `<button class="mode-tab ${m === S.mode ? 'active' : ''}" role="tab" aria-selected="${m === S.mode}" data-m="${m}">${MODE_LABELS[m].icon} ${MODE_LABELS[m].label}</button>`).join('');
    $('#modeTabs').classList.toggle('hidden', ms.length < 2);
    $$('.mode-tab').forEach(t => t.onclick = () => { S.mode = t.dataset.m; S.cat = 'Semua'; renderModes(); renderCats(); renderMenu(); });
    const note = MODE_LABELS[S.mode].note;
    $('#modeNote').textContent = note; $('#modeNote').classList.toggle('hidden', !note);
  }
  const currentList = () => B().modes[S.mode] || [];
  function renderCats() {
    const list = currentList(), counts = {};
    list.forEach(it => counts[it.cat] = (counts[it.cat] || 0) + 1);
    const cats = Object.keys(counts);
    const hasBest = list.some(i => i.best);
    if (S.cat !== 'Semua' && S.cat !== 'Best Seller' && !counts[S.cat]) S.cat = 'Semua';
    const chips = [['Semua', list.length], ...(hasBest ? [['Best Seller', list.filter(i => i.best).length]] : []), ...(cats.length > 1 ? cats.map(c => [c, counts[c]]) : [])];
    $('#cats').innerHTML = chips.map(([c, n]) => `<button class="cat ${c === S.cat ? 'active' : ''}" role="tab" aria-selected="${c === S.cat}" data-c="${esc(c)}">${c === 'Best Seller' ? '🔥 ' : ''}${esc(c)}<span class="n">${n}</span></button>`).join('');
    $$('.cat').forEach(b => b.onclick = () => { S.cat = b.dataset.c; renderCats(); renderMenu(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
    $('#sortLabel').textContent = SORTS[S.sort];
  }
  function openSort() {
    const sh = openSheet('sortSheet', `${head('Urutkan', 'Urutkan menu')}<div class="list">${Object.entries(SORTS).map(([k, v]) => `<button class="row-btn ${k === S.sort ? 'active' : ''}" data-s="${k}"><span class="rt"><b>${v}</b></span>${k === S.sort ? '✓' : ''}</button>`).join('')}</div>`);
    $$('[data-s]', sh).forEach(b => b.onclick = () => { S.sort = b.dataset.s; closeSheet('sortSheet'); renderCats(); renderMenu(); });
  }

  // ---------- Menu grid ----------
  function cartCountFor(key) { return S.cart.brand === S.brand ? S.cart.lines.filter(l => l.key === key).reduce((s, l) => s + l.qty, 0) : 0; }
  function cardHTML(it) {
    const p = priceOf(it), off = it.normal > p ? Math.round((1 - p / it.normal) * 100) : 0, n = cartCountFor(it.key);
    const sub = it.bundle ? (it.fixed ? it.desc : `Pilih ${it.pick} item`) : (it.desc || it.cat);
    return `<button class="card ${it.soldout ? 'soldout' : ''}" data-key="${it.key}" ${it.soldout ? 'aria-disabled="true"' : ''} aria-label="${esc(it.name)}, ${rp(p)}${it.soldout ? ', habis' : ''}">
      <div class="tile">${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" />` : `<span class="em">${it.emoji || B().emoji}</span>`}
        <div class="badges">${it.best ? '<span class="badge best">🔥 Best</span>' : ''}${off >= 5 ? `<span class="badge off">-${off}%</span>` : ''}</div>
        ${n ? `<span class="in-cart">${n}</span>` : ''}
        ${it.soldout ? '<div class="soldout-tag"><span>Stok habis</span></div>' : ''}
      </div>
      <div class="body"><div class="name">${esc(it.name)}</div><div class="sub">${esc(sub)}</div>
        <div class="foot-row"><div>${it.normal > p ? `<span class="strike">${rp(it.normal)}</span>` : ''}<span class="price">${rp(p)}</span></div><span class="add" aria-hidden="true">${ICON.plus}</span></div>
      </div></button>`;
  }
  function renderMenu() {
    let list = currentList();
    const q = S.q.trim().toLowerCase();
    if (S.cat === 'Best Seller') list = list.filter(i => i.best);
    else if (S.cat !== 'Semua') list = list.filter(i => i.cat === S.cat);
    if (q) list = list.filter(i => (i.name + ' ' + i.cat + ' ' + (i.desc || '')).toLowerCase().includes(q));
    const sorters = {
      pop: (a, b) => (b.best - a.best) || 0,
      cheap: (a, b) => a.price - b.price, pricey: (a, b) => b.price - a.price,
      az: (a, b) => a.name.localeCompare(b.name),
      save: (a, b) => ((b.normal || b.price) - b.price) - ((a.normal || a.price) - a.price)
    };
    list = [...list].sort((a, b) => (a.soldout - b.soldout) || sorters[S.sort](a, b));
    let html;
    if (!list.length) {
      html = `<div class="empty-state"><div class="em">🫥</div><b>Menu tidak ditemukan</b>${q ? `Tidak ada hasil untuk “${esc(S.q)}”.` : 'Belum ada menu di kategori ini.'}</div>`;
    } else if (S.cat === 'Semua' && S.sort === 'pop' && !q && new Set(list.map(i => i.cat)).size > 1) {
      const groups = {};
      currentList().forEach(i => { (groups[i.cat] = groups[i.cat] || []); });
      list.forEach(i => groups[i.cat].push(i));
      html = Object.entries(groups).filter(([, v]) => v.length).map(([c, v]) => `<h2 class="group-title">${esc(c)} <span>${v.length} menu</span></h2><div class="grid">${v.map(cardHTML).join('')}</div>`).join('');
    } else {
      html = `<div class="grid" style="margin-top:6px">${list.map(cardHTML).join('')}</div>`;
    }
    $('#menu').innerHTML = html;
    $$('#menu .card').forEach(c => c.onclick = () => {
      const it = findItem(c.dataset.key); if (!it) return;
      if (it.soldout) return toast('Yah, stok lagi habis 😢');
      it.bundle ? openBundle(it) : openItem(it);
    });
  }

  // ---------- Guard: outlet + cart dari brand lain ----------
  function ensureReady(cb) {
    if (outletOf() == null) { toast('Pilih outlet dulu ya'); openOutlets(); return; }
    if (S.cart.lines.length && (S.cart.brand !== S.brand || S.cart.outlet !== outletId())) {
      const ob = BRANDS[S.cart.brand], oo = outletOf(S.cart.brand);
      const sh = openSheet('switchSheet', `<div class="center-txt"><div class="big-ico" style="background:var(--brand-soft)">🛒</div>
        <h3 class="sheet-title">Ganti keranjang?</h3>
        <p class="muted">Keranjangmu masih berisi pesanan dari <b>${esc(oo ? outletTitle(oo, S.cart.brand) : ob.name)}</b>. Satu pesanan hanya untuk satu outlet.</p></div>
        <div class="actions"><button class="btn btn-soft" data-close>Batal</button><button class="btn btn-primary" id="swYes">Kosongkan & lanjut</button></div>`, { center: true });
      $('#swYes', sh).onclick = () => { S.cart = { brand: S.brand, outlet: outletId(), lines: [] }; saveCart(); closeSheet('switchSheet'); renderCartBar(); cb(); };
      return;
    }
    cb();
  }

  // ---------- Item sheet ----------
  function seatLayout(it) {
    // Kursi terisi dibuat acak tapi tetap (seed dari nama + tanggal)
    let seed = [...(it.key + new Date().toDateString())].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    const rowsL = 'ABCDEFGH'.split(''), taken = new Set();
    rowsL.forEach(r => { for (let n = 1; n <= 12; n++) if (rnd() < 0.28) taken.add(r + n); });
    return { rowsL, taken };
  }
  function openItem(it) {
    ensureReady(() => {
      const sets = OPTION_SETS[it.opt] || [];
      const sel = Object.fromEntries(sets.map(g => [g.id, 0]));
      let qty = 1, seats = [];
      const layout = it.seat ? seatLayout(it) : null;
      const sh = openSheet('itemSheet', `
        <div class="item-hero">${it.image ? `<img src="${esc(it.image)}" alt="" />` : it.emoji || B().emoji}</div>
        <div class="eyebrow">${esc(it.cat)}</div>
        <h3 class="item-name">${esc(it.name)}</h3>
        ${it.desc ? `<p class="item-desc">${esc(it.desc)}</p>` : ''}
        <div class="price-row"><span class="price" id="ipPrice"></span>${it.normal ? `<span class="strike">${rp(it.normal)}</span>` : ''}</div>
        ${outletOf()?.premium && !it.seat ? `<div class="note-box">Outlet premium: +${rp(PREMIUM_SURCHARGE)} per item.</div>` : ''}
        ${sets.map(g => `<div class="opt-group"><div class="field-label">${g.label}</div><div class="opt-choices" data-g="${g.id}">${g.choices.map(([l, add], i) => `<button class="chip ${i === 0 ? 'active' : ''}" data-i="${i}">${esc(l)}${add ? `<small>+${rp(add)}</small>` : ''}</button>`).join('')}</div></div>`).join('')}
        ${it.seat ? `<div class="field-label">Pilih kursi <span class="muted" id="seatInfo">(belum dipilih)</span></div><div class="screen">LAYAR</div>
          <div class="seats">${layout.rowsL.map(r => `<div class="seat-row"><span class="rl">${r}</span>${Array.from({ length: 12 }, (_, n) => { const id = r + (n + 1); return `<button class="seat ${layout.taken.has(id) ? 'taken' : ''} ${n === 6 ? 'gap' : ''}" data-seat="${id}" aria-label="Kursi ${id}${layout.taken.has(id) ? ' terisi' : ''}" ${layout.taken.has(id) ? 'disabled' : ''}>${id}</button>`; }).join('')}<span class="rl">${r}</span></div>`).join('')}</div>
          <div class="seat-legend"><span><i></i>Kosong</span><span><i class="sel"></i>Pilihanmu</span><span><i class="taken"></i>Terisi</span></div>
          <label class="field-label" for="ipFilm">Judul film & jam tayang</label><input class="field" id="ipFilm" maxlength="80" placeholder="Contoh: Film X, 19:15" />` : ''}
        <label class="field-label" for="ipNote">Catatan</label>
        <textarea class="field" id="ipNote" rows="2" maxlength="200" placeholder="${it.seat ? 'Contoh: kalau penuh, cari jam berikutnya' : 'Contoh: es dipisah, extra shot…'}"></textarea>
        ${it.seat ? '' : `<div class="qty-row"><span class="field-label" style="margin:0">Jumlah</span><div class="qty"><button id="qMinus" aria-label="Kurangi">−</button><span id="qVal">1</span><button id="qPlus" aria-label="Tambah">+</button></div></div>`}
        <div class="actions"><button class="btn btn-soft" data-close>Batal</button><button class="btn btn-primary" id="ipAdd"></button></div>`);
      const unit = () => priceOf(it) + sets.reduce((s, g) => s + g.choices[sel[g.id]][1], 0);
      const count = () => it.seat ? seats.length : qty;
      const upd = () => {
        $('#ipPrice', sh).textContent = rp(unit());
        const btn = $('#ipAdd', sh);
        btn.textContent = it.seat && !seats.length ? 'Pilih kursi dulu' : `Tambah · ${rp(unit() * count())}`;
        btn.disabled = it.seat && !seats.length;
        if (it.seat) $('#seatInfo', sh).textContent = seats.length ? `(${seats.sort().join(', ')})` : '(belum dipilih)';
        if (!it.seat) $('#qVal', sh).textContent = qty;
      };
      $$('.opt-choices', sh).forEach(g => $$('.chip', g).forEach(c => c.onclick = () => {
        sel[g.dataset.g] = +c.dataset.i; $$('.chip', g).forEach(x => x.classList.toggle('active', x === c)); upd();
      }));
      $$('[data-seat]', sh).forEach(s => s.onclick = () => {
        const id = s.dataset.seat, i = seats.indexOf(id);
        if (i >= 0) seats.splice(i, 1); else { if (seats.length >= 10) return toast('Maksimal 10 kursi'); seats.push(id); }
        s.classList.toggle('sel', i < 0); upd();
      });
      if (!it.seat) {
        $('#qMinus', sh).onclick = () => { qty = Math.max(1, qty - 1); upd(); };
        $('#qPlus', sh).onclick = () => { qty = Math.min(20, qty + 1); upd(); };
      }
      $('#ipAdd', sh).onclick = () => {
        const opts = sets.map(g => g.choices[sel[g.id]][0]);
        const film = it.seat ? $('#ipFilm', sh).value.trim() : '';
        if (it.seat) opts.push('Kursi ' + seats.sort().join(', ')), film && opts.push(film);
        addLine({ key: it.key, name: it.name, emoji: it.emoji, base: it.price, add: sets.reduce((s, g) => s + g.choices[sel[g.id]][1], 0), unit: unit(), qty: count(), opts, note: $('#ipNote', sh).value.trim(), mode: it.mode, cups: it.seat ? 0 : 1, perUnitSeat: !!it.seat,
          sel: Object.fromEntries(sets.map(g => [g.id, g.choices[sel[g.id]][0]])), seats: it.seat ? [...seats].sort() : null, film });
        closeSheet('itemSheet');
      };
      upd();
    });
  }

  // ---------- Bundle sheet ----------
  function openBundle(bd) {
    ensureReady(() => {
      const menu = B().modes.menu || [];
      const fixed = bd.fixed;   // paket isi tetap (kolom products.bundle)
      const slotsCats = fixed ? fixed.map(() => []) : bd.slots || Array.from({ length: bd.pick }, () => bd.from || []);
      const picks = fixed ? fixed.map(n => ({ name: n, emoji: '✔️' })) : Array(slotsCats.length).fill(null);
      const ok = (cats, it) => !cats.length || cats.includes(it.cat);
      const pool = fixed ? [] : menu.filter(i => slotsCats.some(c => ok(c, i)));
      const sh = openSheet('bundleSheet', `${head(fixed ? 'Bundling' : 'Bundling · pilih ' + bd.pick, esc(bd.name))}
        <div class="item-hero" style="height:120px;font-size:64px">${bd.image ? `<img src="${esc(bd.image)}" alt="" />` : bd.emoji}</div>
        <div class="price-row"><span class="price">${rp(priceOf(bd))}</span>${bd.normal ? `<span class="strike">${rp(bd.normal)}</span>` : ''}</div>
        <div class="note-box">${esc(bd.desc)}${fixed ? '' : ' Ukuran Regular, es & gula normal (bisa ditulis di catatan).'}</div>
        <div class="slots" id="bSlots"></div>
        <div class="field-label" id="bTitle"></div>
        <div class="pick-grid" id="bGrid"></div>
        <label class="field-label" for="bNote">Catatan</label>
        <textarea class="field" id="bNote" rows="2" maxlength="200" placeholder="Contoh: semua less sugar"></textarea>
        <div class="actions"><button class="btn btn-soft" data-close>Batal</button><button class="btn btn-primary" id="bAdd"></button></div>`);
      const nextSlot = () => picks.findIndex(p => !p);
      const draw = () => {
        const ns = nextSlot();
        $('#bSlots', sh).innerHTML = picks.map((p, i) => p
          ? `<button class="slot filled" data-slot="${i}" aria-label="${fixed ? esc(p.name) : 'Hapus ' + esc(p.name)}"><span class="em">${p.emoji}</span>${esc(p.name)}${fixed ? '' : '<span class="x">ketuk untuk hapus</span>'}</button>`
          : `<div class="slot ${i === ns ? 'next' : ''}"><span class="em">＋</span>${esc(slotsCats[i].join(' / ') || 'Bebas pilih')}</div>`).join('');
        $$('[data-slot]', sh).forEach(s => s.onclick = () => { if (fixed) return; picks[+s.dataset.slot] = null; draw(); });
        const allowed = ns >= 0 ? slotsCats[ns] : [];
        $('#bTitle', sh).textContent = fixed ? 'Isi paket' : ns >= 0 ? `Pilih item ${ns + 1} dari ${picks.length}` : 'Paket lengkap! ✓';
        $('#bGrid', sh).innerHTML = pool.map(i => {
          const c = picks.filter(p => p && p.key === i.key).length;
          const dis = i.soldout || ns < 0 || !ok(allowed, i);
          return `<button class="pick" data-k="${i.key}" ${dis ? 'disabled' : ''}><span class="em">${i.emoji}</span><span>${esc(i.name)}${i.soldout ? '<br><small class="muted">Habis</small>' : ''}</span>${c ? `<span class="cnt">${c}</span>` : ''}</button>`;
        }).join('');
        $$('.pick', sh).forEach(b => b.onclick = () => { const n = nextSlot(); if (n < 0) return; picks[n] = findItem(b.dataset.k); draw(); });
        const done = ns < 0;
        $('#bAdd', sh).disabled = !done;
        $('#bAdd', sh).textContent = done ? `Tambah · ${rp(priceOf(bd))}` : `Pilih ${picks.filter(p => !p).length} lagi`;
      };
      $('#bAdd', sh).onclick = () => {
        addLine({ key: bd.key, name: bd.name, emoji: bd.emoji, base: bd.price, add: 0, unit: priceOf(bd), qty: 1, opts: picks.map(p => p.name), note: $('#bNote', sh).value.trim(), mode: 'bundling', cups: picks.length,
          slots: fixed ? null : picks.map(p => p.id) });
        closeSheet('bundleSheet');
      };
      draw();
    });
  }

  // ---------- Cart ----------
  function saveCart() { store.set('cart2', S.cart); }
  function addLine(line) {
    if (!S.cart.lines.length) { S.cart.brand = S.brand; S.cart.outlet = outletId(); }
    const sig = l => l.key + '|' + l.opts.join(',') + '|' + l.note;
    const same = !line.perUnitSeat && S.cart.lines.find(l => sig(l) === sig(line));
    if (same) same.qty += line.qty; else S.cart.lines.push({ id: Date.now() + Math.random(), ...line });
    saveCart(); renderCartBar(); renderMenu();
    const bar = $('#cartBar'); bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump');
    toast(`${line.name} masuk keranjang`);
  }
  function recalcCartPrices() {
    const bid = S.cart.brand;
    S.cart.lines.forEach(l => { const it = findItem(l.key); if (it) l.unit = priceOf(it, bid) + (l.add || 0); });
  }
  function totals() {
    const lines = S.cart.lines, f = SITE.fees;
    const sub = lines.reduce((s, l) => s + l.unit * l.qty, 0);
    const cups = lines.reduce((s, l) => s + l.cups * l.qty, 0);
    const hasSeliter = lines.some(l => l.mode === 'seliter');
    const onlyTicket = lines.length && lines.every(l => l.mode === 'tiket');
    const service = cups * f.servicePerCup + lines.filter(l => l.mode === 'tiket').reduce((s, l) => s + l.qty * f.servicePerCup, 0);
    const single = cups === 1 && !hasSeliter ? f.singleCupFee : 0;
    const bag = S.bag && !onlyTicket ? f.bag : 0;
    const delivery = hasSeliter ? f.seliterDelivery : 0;
    const v = S.voucher;
    const before = sub + service + single + bag + delivery;
    const voucher = v && sub >= v.min ? Math.min(v.cut, before) : 0;
    const total = Math.max(0, before - voucher);
    const items = lines.reduce((s, l) => s + l.qty, 0);
    return { sub, cups, service, single, bag, delivery, voucher, total, items, hasSeliter, onlyTicket };
  }
  function renderCartBar() {
    const t = totals(), bar = $('#cartBar');
    bar.classList.toggle('show', t.items > 0);
    $('#cartBadge').textContent = t.items;
    $('#cartQty').textContent = `${t.items} item`;
    const o = S.cart.brand ? outletOf(S.cart.brand) : null;
    $('#cartOutlet').textContent = o ? outletTitle(o, S.cart.brand) : '';
    $('#cartTotal').textContent = rp(t.sub);
  }
  function timeOptions() {
    const offs = { WIB: 0, WITA: 60, WIT: 120 }[S.tz];
    const now = nowWIB(), close = toMin(SITE.closeHour), open = toMin(SITE.openHour);
    let start = Math.max(now + 20, open); start = Math.ceil(start / 15) * 15;
    const out = [];
    for (let m = start; m <= close - 15; m += 15) { const t = m + offs; out.push(`${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`); }
    return out;
  }
  function openCart() {
    if (!S.cart.lines.length) return toast('Keranjang masih kosong');
    const b = BRANDS[S.cart.brand], o = outletOf(S.cart.brand);
    const sh = openSheet('cartSheet', `${head(esc(o ? outletTitle(o, S.cart.brand) : b.name), 'Keranjang')}
      <div id="cLines"></div>
      <button class="btn btn-soft btn-block" id="cMore" style="margin-top:12px;height:44px">＋ Tambah menu lain</button>
      <label class="field-label" for="cName">Nama pemesan</label>
      <input class="field" id="cName" autocomplete="name" maxlength="60" placeholder="Nama kamu" value="${esc(S.form.name)}" />
      <div class="field-error hidden" id="cNameErr">Isi nama pemesan dulu ya.</div>
      <label class="field-label" for="cPhone">No. WhatsApp <span class="muted">(opsional)</span></label>
      <input class="field" id="cPhone" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="08xxxxxxxxxx" value="${esc(S.form.phone)}" />
      <div class="field-error hidden" id="cPhoneErr">Nomor WhatsApp tidak valid.</div>
      <div id="cAddrWrap" class="hidden"><label class="field-label" for="cAddr">Alamat pengantaran <span class="muted">(wajib untuk Seliter)</span></label>
      <textarea class="field" id="cAddr" rows="2" maxlength="300" autocomplete="street-address" placeholder="Nama jalan, nomor rumah, patokan…">${esc(S.form.address)}</textarea>
      <div class="field-error hidden" id="cAddrErr">Alamat wajib diisi untuk pesanan Seliter.</div></div>
      <div id="cPickWrap"><div class="field-label">${b.cinema ? 'Waktu ambil tiket' : 'Waktu pickup'}</div>
        <div class="seg" id="cPickSeg"><button data-p="now">Secepatnya</button><button data-p="custom">Atur jam</button></div>
        <div class="inline hidden" id="cTimeWrap" style="margin-top:8px"><div class="seg" id="cTzSeg" style="flex:0 0 auto">${['WIB', 'WITA', 'WIT'].map(z => `<button data-z="${z}">${z}</button>`).join('')}</div><select class="field" id="cTime" aria-label="Jam pickup"></select></div>
      </div>
      <label class="check" id="cBagWrap"><input type="checkbox" id="cBag" ${S.bag ? 'checked' : ''}/> Pakai kantung belanja <span class="muted" style="margin-left:auto">+${rp(SITE.fees.bag)}</span></label>
      <label class="field-label" for="cVoucher">Kode voucher</label>
      <div class="inline"><input class="field" id="cVoucher" maxlength="20" placeholder="Masukkan kode" value="${esc(S.voucher?.code || '')}" style="text-transform:uppercase" /><button class="btn btn-dark" id="cVoucherBtn" style="height:48px">Pakai</button></div>
      <div class="field-error hidden" id="cVoucherMsg"></div>
      <label class="field-label" for="cNote">Catatan pesanan</label>
      <textarea class="field" id="cNote" rows="2" maxlength="500" placeholder="Catatan tambahan untuk admin…">${esc(S.cartNote)}</textarea>
      <div id="cWarn"></div>
      <div class="summary" id="cSum"></div>
      <div class="actions"><button class="btn btn-soft" id="cReset">Kosongkan</button><button class="btn btn-wa" id="cGo" style="flex:1"></button></div>`);

    const drawLines = () => {
      $('#cLines', sh).innerHTML = S.cart.lines.map(l => `<div class="cart-line"><span class="em">${l.emoji}</span>
        <div class="ct"><b>${esc(l.name)}</b>${l.opts.length ? `<small>${esc(l.opts.join(' · '))}</small>` : ''}${l.note ? `<small>📝 ${esc(l.note)}</small>` : ''}<small class="price" style="color:var(--ink);margin-top:3px">${rp(l.unit)}${l.perUnitSeat ? ' / kursi' : ''}</small></div>
        <div class="cr">${l.perUnitSeat ? `<span class="muted" style="font-weight:700">${l.qty} kursi</span><button class="close" data-del="${l.id}" aria-label="Hapus">${ICON.close}</button>` : `<div class="qty"><button data-dec="${l.id}" aria-label="Kurangi">−</button><span>${l.qty}</span><button data-inc="${l.id}" aria-label="Tambah">+</button></div>`}<b class="price">${rp(l.unit * l.qty)}</b></div></div>`).join('');
      const byId = id => S.cart.lines.find(l => String(l.id) === id);
      $$('[data-inc]', sh).forEach(x => x.onclick = () => { byId(x.dataset.inc).qty++; changed(); });
      $$('[data-dec]', sh).forEach(x => x.onclick = () => { const l = byId(x.dataset.dec); l.qty--; if (l.qty <= 0) S.cart.lines = S.cart.lines.filter(y => y !== l); changed(); });
      $$('[data-del]', sh).forEach(x => x.onclick = () => { S.cart.lines = S.cart.lines.filter(y => String(y.id) !== x.dataset.del); changed(); });
    };
    const drawSum = () => {
      const t = totals();
      $('#cAddrWrap', sh).classList.toggle('hidden', !t.hasSeliter);
      $('#cPickWrap', sh).classList.toggle('hidden', t.hasSeliter);
      $('#cBagWrap', sh).classList.toggle('hidden', t.onlyTicket);
      const row = (label, v, cls = '') => `<div class="sum-row ${cls}"><span>${label}</span><span class="price">${v}</span></div>`;
      $('#cSum', sh).innerHTML = row(`Subtotal (${t.items} item)`, rp(t.sub))
        + (t.service ? row('Fee jasa', rp(t.service)) : '')
        + (t.single ? row('Fee order 1 cup', rp(t.single)) : '')
        + (t.bag ? row('Kantung belanja', rp(t.bag)) : '')
        + (t.delivery ? row('Ongkir Seliter', rp(t.delivery)) : '')
        + (t.voucher ? row(`🎟️ Voucher ${esc(S.voucher.code)}`, '-' + rp(t.voucher), 'disc') : '')
        + `<div class="sum-total"><span>Total bayar</span><span class="price">${rp(t.total)}</span></div>`;
      const open = isOpen();
      $('#cWarn', sh).innerHTML = !open ? `<div class="warn">⏰ Toko sedang tutup (buka ${SITE.openHour}–${SITE.closeHour} WIB). Pesanan bisa dikirim lagi saat buka.</div>` : (t.single ? `<div class="warn">💡 Tambah 1 item lagi supaya bebas fee order 1 cup (${rp(SITE.fees.singleCupFee)}).</div>` : '');
      $('#cGo', sh).innerHTML = open ? `${ICON.wa} Kirim ke WhatsApp` : 'Toko sedang tutup';
      $('#cGo', sh).disabled = !open;
    };
    const changed = () => {
      saveCart(); renderCartBar(); renderMenu();
      if (!S.cart.lines.length) { closeSheet('cartSheet'); toast('Keranjang dikosongkan'); return; }
      drawLines(); drawSum();
    };
    const drawPickup = () => {
      $$('#cPickSeg button', sh).forEach(b => b.classList.toggle('active', b.dataset.p === S.pickup));
      $$('#cTzSeg button', sh).forEach(b => b.classList.toggle('active', b.dataset.z === S.tz));
      $('#cTimeWrap', sh).classList.toggle('hidden', S.pickup !== 'custom');
      const opts = timeOptions(), cur = $('#cTime', sh).value;
      $('#cTime', sh).innerHTML = opts.length ? opts.map(t => `<option ${t === cur ? 'selected' : ''}>${t}</option>`).join('') : '<option value="">Tidak ada jam tersedia hari ini</option>';
    };
    $$('#cPickSeg button', sh).forEach(b => b.onclick = () => { S.pickup = b.dataset.p; drawPickup(); });
    $$('#cTzSeg button', sh).forEach(b => b.onclick = () => { S.tz = b.dataset.z; drawPickup(); });
    $('#cBag', sh).onchange = e => { S.bag = e.target.checked; drawSum(); };
    $('#cMore', sh).onclick = () => { closeSheet('cartSheet'); if (S.brand !== S.cart.brand) setBrand(S.cart.brand); };
    $('#cNote', sh).oninput = e => S.cartNote = e.target.value;
    ['cName', 'cPhone', 'cAddr'].forEach(id => $('#' + id, sh).addEventListener('input', e => {
      S.form[{ cName: 'name', cPhone: 'phone', cAddr: 'address' }[id]] = e.target.value; store.set('form', S.form);
      e.target.classList.remove('invalid'); $('#' + id + 'Err', sh).classList.add('hidden');
    }));
    $('#cVoucherBtn', sh).onclick = async () => {
      const code = $('#cVoucher', sh).value.trim().toUpperCase(), msg = $('#cVoucherMsg', sh), btn = $('#cVoucherBtn', sh);
      msg.classList.remove('hidden'); msg.style.color = '';
      if (!code) { S.voucher = null; msg.classList.add('hidden'); drawSum(); return; }
      let v = null, found = false;
      btn.disabled = true;
      try {
        if (DB) {
          const r = await DB.rpc('check_voucher', { p_code: code, p_subtotal: totals().sub });
          found = !!r.code; if (found) v = { code: r.code, cut: r.cut, min: r.min, label: r.label };
        } else {
          const l = SITE.vouchers?.[code]; found = !!l; if (found) v = { code, cut: l.cut, min: l.min, label: l.label };
        }
      } catch (e) { msg.textContent = 'Gagal cek voucher, coba lagi.'; btn.disabled = false; return; }
      btn.disabled = false;
      if (!found) { S.voucher = null; msg.textContent = 'Kode voucher tidak ditemukan.'; }
      else {
        S.voucher = v;
        if (totals().sub < v.min) { msg.style.color = 'var(--warn)'; msg.textContent = `Voucher aktif setelah belanja minimal ${rp(v.min)}.`; }
        else { msg.style.color = 'var(--ok)'; msg.textContent = `Voucher ${v.label} dipakai ✓`; }
      }
      drawSum();
    };
    $('#cReset', sh).onclick = () => { S.cart.lines = []; changed(); };
    $('#cGo', sh).onclick = () => checkout(sh);
    drawLines(); drawPickup(); drawSum();
  }

  async function checkout(sh) {
    const t = totals(), name = S.form.name.trim(), phone = S.form.phone.replace(/[^\d+]/g, ''), addr = S.form.address.trim();
    let bad = null;
    const fail = (id) => { $('#' + id, sh).classList.add('invalid'); $('#' + id + 'Err', sh).classList.remove('hidden'); bad = bad || $('#' + id, sh); };
    if (!name) fail('cName');
    if (phone && !/^(\+?62|0)8\d{7,12}$/.test(phone)) fail('cPhone');
    if (t.hasSeliter && !addr) fail('cAddr');
    if (bad) { bad.focus(); bad.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    if (S.pickup === 'custom' && !t.hasSeliter && !$('#cTime', sh).value) return toast('Pilih jam pickup dulu');

    const b = BRANDS[S.cart.brand], o = outletOf(S.cart.brand);
    const when = t.hasSeliter ? 'Diantar' : (S.pickup === 'now' ? 'Secepatnya' : `${$('#cTime', sh).value} ${S.tz}`);
    const lines = S.cart.lines;

    // Buka tab WhatsApp sekarang (masih di dalam klik) supaya tidak diblokir browser; alamatnya diisi setelah pesanan tersimpan.
    let waWin = null;
    try { waWin = window.open('', '_blank'); if (waWin) waWin.opener = null; } catch (e) {}
    const go = $('#cGo', sh); go.disabled = true; go.textContent = 'Mengirim pesanan…';

    // Simpan ke Supabase (harga dihitung ulang di server). Jika server tidak bisa dihubungi, tetap kirim via WhatsApp.
    let res = null;
    if (DB && b.fromDb && o && !o.local) {
      try {
        res = await DB.rpc('place_order_v2', { p_order: {
          brand: b.db, outlet_id: o.id, name, phone, address: t.hasSeliter ? addr : '', pickup: when,
          bag: S.bag, voucher: S.voucher?.code || '', note: S.cartNote.trim(),
          items: lines.map(l => ({ product_id: findItem(l.key)?.id, qty: l.qty, size: l.sel?.size, ice: l.sel?.ice, sugar: l.sel?.sugar,
            note: l.note, seats: l.seats || undefined, film: l.film || undefined, slots: l.slots || undefined }))
        } });
      } catch (e) {
        if (isBusinessError(e)) {
          if (waWin) waWin.close();
          go.disabled = false; go.innerHTML = `${ICON.wa} Kirim ke WhatsApp`;
          $('#cWarn', sh).innerHTML = `<div class="warn">⚠️ ${esc(e.message)}</div>`;
          $('#cWarn', sh).scrollIntoView({ block: 'center', behavior: 'smooth' });
          if (/habis|tidak ditemukan|tutup/i.test(e.message)) refreshCatalog(true);
          return;
        }
        console.warn('Pesanan tidak tersimpan di server, dikirim via WhatsApp saja:', e);
      }
    }
    const T = res ? { sub: res.subtotal, service: res.service, single: res.single, bag: res.bag, delivery: res.delivery, voucher: res.voucher_disc, total: res.total } : t;
    const code = res ? res.code : 'NDY-' + Math.random().toString(36).slice(2, 7).toUpperCase();
    const vcode = res ? res.voucher_code : S.voucher?.code;

    const L = [];
    L.push(`*PESANAN ${SITE.name.toUpperCase()}*`, `Kode: *${code}*`, '');
    L.push(`🏪 ${o ? outletTitle(o, S.cart.brand) : b.name}`);
    o && L.push(`📍 ${o.address}`);
    L.push(`👤 ${name}${phone ? ` (${phone})` : ''}`);
    L.push(t.hasSeliter ? `🏠 Antar ke: ${addr}` : `⏰ ${b.cinema ? 'Ambil tiket' : 'Pickup'}: ${when}`);
    L.push('', '*Pesanan:*');
    lines.forEach((l, i) => {
      const unit = res?.items?.[i]?.price ?? l.unit;
      L.push(`${i + 1}. ${l.name} x${l.qty} = ${rp(unit * l.qty)}`);
      l.opts.length && L.push(`   ${l.mode === 'bundling' ? 'Isi: ' : ''}${l.opts.join(', ')}`);
      l.note && L.push(`   Catatan: ${l.note}`);
    });
    L.push('', `Subtotal: ${rp(T.sub)}`);
    T.service && L.push(`Fee jasa: ${rp(T.service)}`);
    T.single && L.push(`Fee order 1 cup: ${rp(T.single)}`);
    T.bag && L.push(`Kantung belanja: ${rp(T.bag)}`);
    T.delivery && L.push(`Ongkir Seliter: ${rp(T.delivery)}`);
    T.voucher && L.push(`Voucher ${vcode}: -${rp(T.voucher)}`);
    L.push(`*TOTAL: ${rp(T.total)}*`);
    S.cartNote.trim() && L.push('', `Catatan: ${S.cartNote.trim()}`);
    L.push('', 'Mohon dicek ketersediaannya ya, terima kasih 🙏');
    const admin = SITE.admins[0];
    const url = `https://wa.me/${admin.wa}?text=${encodeURIComponent(L.join('\n'))}`;

    const orders = store.get('orders', []);
    orders.unshift({ code, at: Date.now(), name, brand: b.name, outlet: o ? o.name : '', total: T.total, cups: Math.max(t.cups, t.items), items: lines.map(l => `${l.name} x${l.qty}`), saved: !!res });
    store.set('orders', orders.slice(0, 50));
    store.set('me', name);

    if (waWin && !waWin.closed) waWin.location.href = url;
    else window.open(url, '_blank', 'noopener');
    S.cart = { brand: null, outlet: null, lines: [] }; S.voucher = null; S.cartNote = ''; S.bag = false;
    saveCart(); renderCartBar(); renderMenu(); closeSheet('cartSheet');
    setTimeout(() => openSent(code, T.total, url), 250);
  }
  function openSent(code, total, url) {
    const q = SITE.qris;
    const sh = openSheet('sentSheet', `<div class="center-txt"><div class="big-ico">✅</div>
      <h3 class="sheet-title">Pesanan terkirim ke WhatsApp</h3>
      <p class="muted" style="margin:6px 0 0">Lanjutkan chat dengan admin untuk konfirmasi stok.</p></div>
      <div class="code-box"><div class="eyebrow">Kode pesanan</div><div class="code">${code}</div><div class="price" style="font-size:18px">${rp(total)}</div></div>
      ${q?.image ? `<div class="qris"><b>Bayar via QRIS</b><small>setelah admin konfirmasi pesanan</small><img src="${q.image}" alt="Kode QRIS ${esc(q.merchant)}" loading="lazy" /><b>${esc(q.merchant)}</b><small>${esc(q.nmid)}</small></div>` : ''}
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:18px">
        <a class="btn btn-wa btn-block" href="${url}" target="_blank" rel="noopener">${ICON.wa} Buka WhatsApp lagi</a>
        ${q?.image ? `<a class="btn btn-soft btn-block" href="${q.image}" download>Simpan QRIS</a>` : ''}
        <button class="btn btn-dark btn-block" data-close>Selesai</button></div>`);
  }

  // ---------- Extras: Wi-Fi, leaderboard, orders, welcome, closed ----------
  function openWifi() {
    const b = B(), o = outletOf(), list = b.wifi || [];
    const day = Math.floor((Date.now() + 7 * 3600e3) / 864e5);
    const pass = list[day % list.length];
    const sh = openSheet('wifiSheet', `${head('Wi-Fi ' + esc(b.name), 'Password Wi-Fi hari ini')}
      <p class="muted" style="margin:0">${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${o ? ' · ' + esc(o.name) : ''}</p>
      <div class="wifi-pass"><code>${esc(pass)}</code><button class="btn btn-soft" id="wCopy" style="height:42px">${ICON.copy} Salin</button></div>
      <p class="muted" style="font-size:13px">Password bisa berubah sewaktu-waktu. Tanyakan barista jika tidak bisa terhubung.</p>`, { center: true });
    $('#wCopy', sh).onclick = () => { navigator.clipboard?.writeText(pass).then(() => toast('Password disalin'), () => toast(pass)); };
  }
  async function openLeaderboard(period = 'week') {
    const me = store.get('me', '');
    const shell = body => openSheet('lbSheet', `${head('Top 10', 'Leaderboard 🏆')}
      <p class="muted" style="margin:-4px 0 12px">Apresiasi pelanggan paling setia ❤️</p>
      <div class="seg" style="margin-bottom:12px">${[['week', 'Minggu ini'], ['month', 'Bulan ini'], ['all', 'Semua']].map(([k, v]) => `<button data-p="${k}" class="${k === period ? 'active' : ''}">${v}</button>`).join('')}</div>
      ${body}`);
    const bind = sh => $$('[data-p]', sh).forEach(b => b.onclick = () => openLeaderboard(b.dataset.p));
    let top = null;
    if (DB) {
      bind(shell('<div class="empty-state"><div class="em">⏳</div><b>Memuat peringkat…</b></div>'));
      try { top = (await DB.rpc('leaderboard', { p_period: period })).map(r => [r.name, r.cups]); }
      catch (e) { console.warn('Leaderboard server gagal, pakai data lokal:', e); }
    }
    if (!top) {   // cadangan: contoh + pesanan dari perangkat ini
      const orders = store.get('orders', []);
      const since = { week: Date.now() - 7 * 864e5, month: Date.now() - 30 * 864e5, all: 0 }[period];
      const factor = { week: .2, month: .55, all: 1 }[period];
      const tally = {};
      SITE.leaderboardSeed.forEach(s => tally[s.name] = Math.max(1, Math.round(s.cups * factor)));
      orders.filter(o => o.at >= since && !o.saved).forEach(o => tally[o.name] = (tally[o.name] || 0) + o.cups);
      top = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 10);
    }
    const myFirst = (me || '').trim().split(/\s+/)[0];
    bind(shell(`${top.length ? `<div class="list">${top.map(([n, c], i) => `<div class="lb-row ${myFirst && n === myFirst ? 'me' : ''}"><span class="lb-rank">${i + 1}</span><span class="avatar">${esc((n || '?')[0])}</span><span class="lb-name">${esc(n)}</span><span class="lb-cups">${c} cup</span></div>`).join('')}</div>`
      : '<div class="empty-state"><div class="em">🏆</div><b>Belum ada peringkat</b>Jadilah yang pertama di periode ini!</div>'}
      <p class="muted" style="font-size:12.5px;margin-top:12px">Dihitung dari jumlah cup & tiket yang dipesan (pesanan batal tidak dihitung).</p>`));
  }
  function openOrders() {
    const orders = store.get('orders', []);
    openSheet('ordersSheet', `${head('Perangkat ini', 'Riwayat pesanan')}
      ${orders.length ? `<div class="list">${orders.map(o => `<div class="row-btn" style="cursor:default"><span class="ri">🧾</span><span class="rt"><b>${o.code} · ${rp(o.total)}</b><small>${esc(o.brand)} ${esc(o.outlet)} · ${new Date(o.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</small><small>${esc(o.items.join(', '))}</small></span></div>`).join('')}</div>`
        : `<div class="empty-state"><div class="em">🧾</div><b>Belum ada pesanan</b>Pesanan yang kamu kirim akan muncul di sini.</div>`}`);
  }
  function openWelcome(force) {
    if (!force && store.get('welcomed', false)) return false;
    const sh = openSheet('welcomeSheet', `<div class="center-txt"><img src="${SITE.logo}" alt="" width="84" height="84" style="margin-top:8px" />
      <h3 class="sheet-title" style="margin-top:8px">Selamat datang! Baca dulu ya</h3></div>
      <ol class="rules">${SITE.rules.map(r => `<li>${esc(r)}</li>`).join('')}</ol>
      <button class="btn btn-primary btn-block" id="welGo" style="margin-top:14px" autofocus>Siap, mulai pesan!</button>`, { center: true });
    $('#welGo', sh).onclick = () => { store.set('welcomed', true); closeSheet('welcomeSheet'); if (outletOf() == null) setTimeout(openOutlets, 300); };
    return true;
  }
  function renderClosed() {
    const open = isOpen();
    $('#closedBanner').classList.toggle('hidden', open);
    $('#closedBanner').textContent = `⏰ Kami sedang tutup · buka setiap hari ${SITE.openHour}–${SITE.closeHour} WIB`;
    return open;
  }
  function openClosed() {
    const a = SITE.admins[0];
    openSheet('closedSheet', `<div class="center-txt"><div class="big-ico" style="background:#FFF1D6">🌙</div>
      <h3 class="sheet-title">Kami sedang tutup</h3><p class="muted">${esc(SITE.closedMessage)}<br>Jam buka: <b>${SITE.openHour}–${SITE.closeHour} WIB</b></p></div>
      <div style="display:flex;flex-direction:column;gap:10px;margin-top:8px">
      <a class="btn btn-wa btn-block" href="https://wa.me/${a.wa}" target="_blank" rel="noopener">${ICON.wa} Chat ${esc(a.name)}</a>
      <button class="btn btn-soft btn-block" data-close>Lihat menu dulu</button></div>`, { center: true });
  }

  // ---------- Reviews & footer ----------
  function renderReviews() {
    const r = SITE.reviews, avg = r.reduce((s, x) => s + x.stars, 0) / (r.length || 1);
    $('#revScore').textContent = `★ ${avg.toFixed(1)} dari ${r.length} ulasan`;
    $('#reviews').innerHTML = r.map(x => `<article class="rev"><div class="stars" aria-label="${x.stars} bintang">${'★'.repeat(x.stars)}${'☆'.repeat(5 - x.stars)}</div><p>“${esc(x.text)}”</p><div class="who"><span class="avatar">${esc(x.name[0])}</span>${esc(x.name)}<span class="muted" style="font-weight:600">· ${esc(x.brand)}</span></div></article>`).join('');
  }
  function renderFoot() {
    const a = SITE.admins[0];
    $('#foot').innerHTML = `<div class="foot-links"><a href="https://wa.me/${a.wa}" target="_blank" rel="noopener">💬 Chat admin</a>${SITE.waChannel ? `<a href="${SITE.waChannel}" target="_blank" rel="noopener">📣 Saluran promo</a>` : ''}<button id="fLb">🏆 Leaderboard</button><button id="fRules">📖 Cara order</button></div>
      <div>Buka setiap hari ${SITE.openHour}–${SITE.closeHour} WIB · Bayar via QRIS</div>
      <div style="margin-top:6px">© ${new Date().getFullYear()} ${esc(SITE.name)} — jasa titip order, tidak berafiliasi dengan brand yang tercantum.</div>`;
    $('#fLb').onclick = () => openLeaderboard();
    $('#fRules').onclick = () => openWelcome(true);
  }

  // ---------- Init ----------
  function renderAll() { renderHero(); renderBrandStrip(); renderOutletCard(); renderModes(); renderCats(); renderMenu(); renderCartBar(); }

  setTheme(store.get('theme', document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'));
  $('#themeBtn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  $('#drawerBtn').onclick = openDrawer;
  $('#drawer').addEventListener('click', e => { if (e.target.id === 'drawer' || e.target.closest('[data-close-drawer]')) closeDrawer(); });
  $('#wifiBtn').onclick = openWifi;
  $('#outletCard').onclick = () => openOutlets();
  $('#sortBtn').onclick = openSort;
  $('#cartBar').onclick = openCart;
  let qT; $('#search').addEventListener('input', e => { clearTimeout(qT); qT = setTimeout(() => { S.q = e.target.value; renderMenu(); }, 120); });

  // Muat ulang stok/menu saat kembali ke tab (paling cepat tiap 60 detik)
  async function refreshCatalog(force) {
    if (!DB || (!force && Date.now() - catalogAt < 60000)) return;
    try { await loadCatalog(); recalcCartPrices(); renderModes(); renderCats(); renderMenu(); renderCartBar(); renderClosed(); } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshCatalog(); });

  async function init() {
    $('#menu').innerHTML = `<div class="grid">${'<div class="skel"></div>'.repeat(6)}</div>`;
    applyBrandColor();
    renderHero(); renderBrandStrip(); renderReviews();
    indexItems();
    if (DB) {
      try { await loadCatalog(); }
      catch (e) { console.warn('Gagal memuat menu dari server:', e); toast('Gagal memuat menu terbaru, menampilkan data cadangan'); }
    }
    await Promise.all([...new Set([S.brand, S.cart.brand].filter(Boolean))].map(loadOutlets));
    // Buang isi keranjang yang menunya sudah tidak ada / outletnya tidak valid
    if (S.cart.lines.length) {
      S.cart.lines = S.cart.lines.filter(l => findItem(l.key));
      if (!outletOf(S.cart.brand) || S.cart.outlet !== outletId(S.cart.brand)) S.cart.lines = [];
      recalcCartPrices(); saveCart();
    }
    renderAll(); renderFoot();
    const open = renderClosed();
    setInterval(renderClosed, 60000);
    if (!openWelcome(false)) {
      if (!open && !sessionStorage.getItem('ndy2.closedSeen')) { sessionStorage.setItem('ndy2.closedSeen', '1'); openClosed(); }
      else if (outletOf() == null) setTimeout(openOutlets, 400);
    }
  }
  init();
})();
