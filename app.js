// =====================================================================
//  NGOPI DULU YUK! — APP LOGIC
//  Mode SUPABASE: jika CONFIG.supabaseUrl & supabaseKey diisi (data.js).
//  Mode LOKAL   : jika kosong — data akun/pesanan disimpan di localStorage.
// =====================================================================

// ---------------------------- UTIL ----------------------------
const $ = (id) => document.getElementById(id);
const rp = (n) => 'Rp' + Math.round(n || 0).toLocaleString('id-ID');
const store = {
    get(k, d) { try { const v = localStorage.getItem('ndy_' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { localStorage.setItem('ndy_' + k, JSON.stringify(v)); }
};
const todayStr = (d = new Date()) => { const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000); return x.toISOString().slice(0, 10); };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const normPhone = (p) => {
    let s = String(p || '').replace(/\D/g, '');
    if (s.startsWith('62')) s = '0' + s.slice(2);
    if (s.startsWith('8')) s = '0' + s;
    return s;
};
const errMsg = (e) => (e && (e.message || e.error_description)) || 'Terjadi kesalahan, coba lagi.';

function showToast(msg) {
    $('toastMessage').innerText = msg;
    const t = $('toast');
    t.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => t.classList.remove('show'), 2600);
}
function openModal(id) {
    if (id === 'cartModal') updateCartUI();
    if (id === 'outletModal') openOutletPicker();
    $(id).classList.add('open');
    document.body.style.overflow = 'hidden';
}
function closeModal(id) {
    $(id).classList.remove('open');
    if (!document.querySelector('.modal.open') && !$('adminPanel').classList.contains('open')) document.body.style.overflow = '';
}
document.addEventListener('click', (e) => { if (e.target.classList && e.target.classList.contains('modal')) closeModal(e.target.id); });
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { const m = [...document.querySelectorAll('.modal.open')].pop(); if (m) closeModal(m.id); }
});
function showValidationAlert(msg, title = 'Informasi Belum Lengkap') {
    $('validationTitle').innerText = title;
    $('validationMessage').innerText = msg;
    openModal('validationModal');
}
async function withBusy(btn, fn) {
    const old = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses...'; }
    try { return await fn(); }
    finally { if (btn) { btn.disabled = false; btn.innerHTML = old; } }
}

// ---------------------------- SUPABASE CLIENT ----------------------------
// Supabase diisi di data.js tetapi library gagal dimuat → JANGAN diam-diam jatuh ke mode lokal.
const SB_MISSING = !!(CONFIG.supabaseUrl && CONFIG.supabaseKey && !window.supabase);
if (SB_MISSING) console.error('Library Supabase (vendor/supabase/supabase.js) gagal dimuat. Web berjalan tanpa database.');
const SB = (CONFIG.supabaseUrl && CONFIG.supabaseKey && window.supabase)
    ? window.supabase.createClient(CONFIG.supabaseUrl, CONFIG.supabaseKey)
    : null;

// Foto katalog resmi brand (dari server brand) vs foto milik Kopi Pia (upload sendiri)
const isBrandPhoto = url => /(^https?:\/\/)?([a-z0-9-]+\.)*(kopikenangan\.com|fore\.coffee|tomoro-coffee\.(id|com))\//i.test(url || '');
const menuImage = p => p.image && (CONFIG.showBrandPhotos !== false || !isBrandPhoto(p.image)) ? p.image : '';
function mapProduct(r) {
    return {
        id: Number(r.id), brand: r.brand, category: r.category, name: r.name, price: r.price, desc: r.description || '',
        bundle: r.bundle || null, shareable: r.shareable, bestSeller: r.best_seller, available: r.available, image: r.image_url || '', normalPrice: r.normal_price || null
    };
}

// ---------------------------- API: dua implementasi ----------------------------
// Profil yang dikembalikan selalu berbentuk:
// { phone, name, avatar, share_used, share_pending, points, history:[{amount,note,at}], checkins:[YYYY-MM-DD], today, completed, spend }

const SupaAPI = {
    async rpc(fn, args) {
        const { data, error } = await SB.rpc(fn, args);
        if (error) throw new Error(error.message);
        return data;
    },
    async loadOutlets(brand) {
        // Supabase membatasi 1000 baris per permintaan → ambil bertahap
        const all = [], step = 1000;
        let cols = 'id,brand,city,name,address,hours,premium,lat,lng';
        for (let from = 0; ; from += step) {
            const { data, error } = await SB.from('outlets').select(cols)
                .eq('brand', brand).order('city').order('name').order('id').range(from, from + step - 1);
            if (error && cols.includes('lat') && /lat|lng|column/i.test(error.message)) { cols = 'id,brand,city,name,address,hours,premium'; from -= step; continue; }   // koordinat belum di-import
            if (error) throw error;
            all.push(...data);
            if (data.length < step) break;
        }
        return all.map(x => ({ id: Number(x.id), brand: x.brand, city: x.city || 'Lainnya', name: x.name, address: x.address, hours: x.hours || '', premium: !!x.premium,
            lat: x.lat == null ? null : Number(x.lat), lng: x.lng == null ? null : Number(x.lng) }));
    },
    async loadCatalog() {
        const [p, s] = await Promise.all([
            SB.from('products').select('*').order('sort_order').order('id'),
            SB.from('settings').select('*')
        ]);
        if (p.error) throw p.error;
        if (p.data.length) PRODUCTS = p.data.map(mapProduct);
        (s.data || []).forEach(row => {
            if (row.key === 'wifi') Object.assign(BRAND_WIFI, row.value);
            if (row.key === 'announcement') Object.assign(CONFIG.announcement, row.value);
            if (row.key === 'photos' && row.value && 'brandCatalog' in row.value) CONFIG.showBrandPhotos = !!row.value.brandCatalog;
        });
    },
    async register(name, phone, pin, ref) {
        const r = await this.rpc('register_customer', { p_phone: phone, p_name: name, p_pin: pin, p_ref: ref });
        store.set('token', r.token); return r.profile;
    },
    async login(phone, pin) {
        const r = await this.rpc('login_customer', { p_phone: phone, p_pin: pin });
        store.set('token', r.token); return r.profile;
    },
    async profile() {
        const t = store.get('token', null);
        if (!t) return null;
        const p = await this.rpc('get_my_profile', { p_token: t });
        if (!p) store.set('token', null);
        return p;
    },
    async logout() {
        const t = store.get('token', null);
        store.set('token', null);
        if (t) await this.rpc('logout_customer', { p_token: t }).catch(() => { });
    },
    async checkin() { return this.rpc('daily_checkin', { p_token: store.get('token') }); },
    async setAvatar(data) { return this.rpc('set_avatar', { p_token: store.get('token'), p_avatar: data }); },
    async submitShare(menu, link, proof) { return this.rpc('submit_share_claim', { p_token: store.get('token'), p_menu: menu, p_link: link, p_proof: proof }); },
    async stats(phone) { return this.rpc('check_loyalty', { p_phone: phone }); },
    async myOrders() { return this.rpc('my_orders', { p_token: store.get('token') }); },
    async track(q) { return this.rpc('track_order', { p_query: q }); },
    async placeOrder(payload) { return this.rpc('place_order', { p_order: payload, p_token: store.get('token', null) }); },
    // ----- admin -----
    async adminLogin(email, password) {
        const { error } = await SB.auth.signInWithPassword({ email, password });
        if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email atau password admin salah' : error.message);
        return this.adminCheck(true);
    },
    async adminCheck(strict) {
        const { data } = await SB.auth.getSession();
        if (!data.session) return false;
        const ok = await this.rpc('is_admin', {});
        if (!ok) { await SB.auth.signOut(); if (strict) throw new Error('Akun ini bukan admin. Tambahkan user_id-nya ke tabel admins.'); }
        return ok;
    },
    async adminLogout() { await SB.auth.signOut(); },
    async adminOrders(status) {
        let q = SB.from('orders').select('*').order('created_at', { ascending: false }).limit(200);
        if (status) q = q.eq('status', status);
        const { data, error } = await q; if (error) throw error; return data;
    },
    async adminShares() {
        const { data, error } = await SB.from('share_claims').select('*').order('created_at', { ascending: false }).limit(50);
        if (error) throw error; return data;
    },
    async adminSetStatus(code, status) {
        const { error } = await SB.from('orders').update({ status }).eq('code', code); if (error) throw error;
    },
    async adminSetStock(id, available) {
        const { error } = await SB.from('products').update({ available }).eq('id', id); if (error) throw error;
    },
    async adminSetBrandPhotos(on) {
        const { error } = await SB.from('settings').upsert({ key: 'photos', value: { brandCatalog: on } }); if (error) throw error;
    },
    async adminSetPrices(list) {
        const res = await Promise.all(list.map(x => SB.from('products').update({ price: x.price }).eq('id', x.id)));
        const bad = res.find(r => r.error); if (bad) throw bad.error;
    },
    async adminSaveProduct(p) {
        const row = { brand: p.brand, category: p.category, name: p.name, price: p.price, normal_price: p.normalPrice || null,
            description: p.desc || null, image_url: p.image || null, best_seller: !!p.bestSeller, available: !!p.available, sort_order: p.sortOrder ?? 999 };
        const q = p.id ? SB.from('products').update(row).eq('id', p.id) : SB.from('products').insert(row);
        const { data, error } = await q.select().single();
        if (error) throw new Error(/null value in column "id"/.test(error.message) ? 'Jalankan dulu supabase/admin-editor.sql di Supabase.' : error.message);
        return mapProduct(data);
    },
    async adminDeleteProduct(id) {
        const { error } = await SB.from('products').delete().eq('id', id); if (error) throw error;
    },
    async adminUploadImage(blob) {
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${blob.type === 'image/webp' ? 'webp' : 'jpg'}`;
        const { error } = await SB.storage.from('menu').upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
        if (error) throw new Error(/bucket not found/i.test(error.message) ? 'Jalankan dulu supabase/admin-editor.sql di Supabase.' : error.message);
        return SB.storage.from('menu').getPublicUrl(path).data.publicUrl;
    },
    async adminSetOutletHours(list) {
        const res = await Promise.all(list.map(x => SB.from('outlets').update({ hours: x.hours }).eq('id', x.id)));
        const bad = res.find(r => r.error); if (bad) throw bad.error;
    },
    async adminFillOutletHours(brand, city, hours, onlyEmpty) {
        let q = SB.from('outlets').update({ hours }).eq('brand', brand);
        if (city) q = q.eq('city', city);
        if (onlyEmpty) q = q.or('hours.is.null,hours.eq.');
        const { data, error } = await q.select('id'); if (error) throw error;
        return data.length;
    }
};

const LocalAPI = {
    accounts() { return store.get('accounts', {}); },
    save(a) { store.set('accounts', a); },
    orders() { return store.get('orders', []); },
    async loadOutlets(brand) {
        const hrs = store.get('outletHours', {});
        return (OUTLETS[brand] || []).map(o => ({ ...o, brand, city: o.city || 'Lainnya', premium: !!o.premium, hours: o.id in hrs ? hrs[o.id] : (o.hours || '') }));
    },
    async loadCatalog() {
        const stock = store.get('stock', {}), prices = store.get('prices', {}), ed = store.get('menuEdits', { up: {}, del: [] });
        CONFIG.showBrandPhotos = store.get('brand_photos', true);
        PRODUCTS = PRODUCTS.filter(p => !ed.del.includes(p.id) && !(p.id in ed.up)).concat(Object.values(ed.up));
        PRODUCTS.forEach(p => { if (p.id in stock) p.available = stock[p.id]; if (p.id in prices) p.price = prices[p.id]; });
    },
    async adminSaveProduct(p) {
        const ed = store.get('menuEdits', { up: {}, del: [] }), saved = { ...p, id: p.id || Date.now() };
        ed.up[saved.id] = saved; store.set('menuEdits', ed);
        const pr = store.get('prices', {}); delete pr[saved.id]; store.set('prices', pr);
        return saved;
    },
    async adminDeleteProduct(id) { const ed = store.get('menuEdits', { up: {}, del: [] }); delete ed.up[id]; ed.del.push(id); store.set('menuEdits', ed); },
    async adminUploadImage(blob) { return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); }); },
    async adminSetOutletHours(list) { const h = store.get('outletHours', {}); list.forEach(x => h[x.id] = x.hours); store.set('outletHours', h); },
    async adminFillOutletHours(brand, city, hours, onlyEmpty) {
        const list = (await this.loadOutlets(brand)).filter(o => (!city || o.city === city) && (!onlyEmpty || !o.hours));
        await this.adminSetOutletHours(list.map(o => ({ id: o.id, hours }))); return list.length;
    },
    lots(a) { const lim = new Date(); lim.setMonth(lim.getMonth() - CONFIG.pointExpiryMonths); return (a.points || []).filter(p => new Date(p.at) > lim && p.remaining > 0); },
    addPoints(a, amount, note) {
        a.points = a.points || []; a.history = a.history || [];
        a.points.push({ amount, remaining: amount, at: new Date().toISOString() });
        a.history.unshift({ amount, note, at: new Date().toISOString() });
    },
    spendPoints(a, amount, note) {
        let left = amount;
        this.lots(a).sort((x, y) => new Date(x.at) - new Date(y.at)).forEach(p => { const t = Math.min(p.remaining, left); p.remaining -= t; left -= t; });
        a.history.unshift({ amount: -amount, note, at: new Date().toISOString() });
    },
    statsSync(phone) {
        const n = normPhone(phone);
        const done = this.orders().filter(o => normPhone(o.customer_phone) === n && o.status === 'Selesai');
        return { completed: done.length, spend: done.reduce((s, o) => s + o.total, 0) };
    },
    build(phone) {
        const a = this.accounts()[phone];
        if (!a) return null;
        return {
            phone, name: a.name, avatar: a.avatar || null, share_used: !!a.shareUsed,
            share_pending: (store.get('shares', [])).some(s => s.phone === phone && s.status === 'Menunggu Order'),
            points: this.lots(a).reduce((s, p) => s + p.remaining, 0),
            history: (a.history || []).slice(0, 30), checkins: a.checkins || [], today: todayStr(),
            ...this.statsSync(phone)
        };
    },
    mutate(phone, fn) { const all = this.accounts(); fn(all[phone]); this.save(all); },
    async register(name, phone, pin, ref) {
        phone = normPhone(phone);
        if (phone.length < 10) throw new Error('Nomor HP tidak valid');
        if (!/^\d{4,6}$/.test(pin)) throw new Error('PIN harus 4-6 digit angka');
        const all = this.accounts();
        if (all[phone]) throw new Error('Nomor ini sudah terdaftar. Silakan login.');
        all[phone] = { name, pin, points: [], history: [], checkins: [], ref: ref || null, createdAt: new Date().toISOString() };
        this.addPoints(all[phone], 50, 'Bonus pendaftaran akun baru 🎉');
        this.save(all); store.set('session', phone);
        return this.build(phone);
    },
    async login(phone, pin) {
        phone = normPhone(phone);
        const a = this.accounts()[phone];
        if (!a || a.pin !== pin) throw new Error('Nomor HP atau PIN salah');
        store.set('session', phone);
        return this.build(phone);
    },
    async profile() { const p = store.get('session', null); return p ? this.build(p) : null; },
    async logout() { store.set('session', null); },
    async checkin() {
        const phone = store.get('session'); const d = todayStr();
        let gained = CONFIG.checkinPoints, streak = 0;
        this.mutate(phone, a => {
            if ((a.checkins || []).includes(d)) throw new Error('Kamu sudah check-in hari ini!');
            a.checkins = [...(a.checkins || []), d];
            const set = new Set(a.checkins); const x = new Date();
            while (set.has(todayStr(x))) { streak++; x.setDate(x.getDate() - 1); }
            this.addPoints(a, CONFIG.checkinPoints, `Check-in harian (hari ke-${streak})`);
            if (streak % 7 === 0) { this.addPoints(a, CONFIG.streakBonusPoints, `Bonus streak ${streak} hari 🔥`); gained += CONFIG.streakBonusPoints; }
        });
        return { gained, streak, profile: this.build(phone) };
    },
    async setAvatar(data) { const p = store.get('session'); this.mutate(p, a => a.avatar = data); return this.build(p); },
    async submitShare(menu, link, proof) {
        const p = store.get('session'); const a = this.accounts()[p];
        if (a.shareUsed) throw new Error('Promo share sudah pernah dipakai di akun ini');
        const shares = store.get('shares', []).filter(s => !(s.phone === p && s.status === 'Menunggu Order'));
        shares.unshift({ id: Date.now(), name: a.name, phone: p, menu, link, proof, status: 'Menunggu Order', created_at: new Date().toISOString(), is_new: !!a.ref });
        store.set('shares', shares.slice(0, 50));
        return this.build(p);
    },
    async stats(phone) { return this.statsSync(phone); },
    async myOrders() { const p = store.get('session'); return this.orders().filter(o => normPhone(o.customer_phone) === p || o.account_phone === p).reverse(); },
    async track(q) {
        const Q = q.trim().toUpperCase();
        const list = this.orders().filter(o => Q.startsWith('NDY-') ? o.code === Q : normPhone(o.customer_phone) === normPhone(q));
        return list.reverse().slice(0, 10);
    },
    async placeOrder(payload) {
        // hitung ulang sama seperti server
        const t = computeTotals();
        const acc = store.get('session', null);
        const code = 'NDY-' + Date.now().toString(36).toUpperCase().slice(-6);
        const order = {
            code, customer_name: payload.name, customer_phone: normPhone(payload.phone), account_phone: acc, brand: payload.brand,
            outlet_id: selectedOutlet.id, outlet_name: selectedOutlet.name, method: payload.method, address: payload.address, pickup: payload.pickup,
            items: cart.map(c => ({ product_id: c.pid, name: c.name, category: c.category, price: c.price + (c.sizeUpcharge || 0), size: c.size, temp: c.temp, ice: c.ice, sugar: c.sugar, note: c.note, slots: c.slots || null, detail: itemDetailText(c) })),
            subtotal: t.subtotal, jasdor: t.jasdor, delivery: t.delivery, loyalty_disc: t.loyaltyDisc, share_disc: t.shareDisc, point_disc: t.pointDisc,
            total: t.total, cashback: t.cashback, status: 'Diterima', points_awarded: false, created_at: new Date().toISOString()
        };
        const orders = this.orders(); orders.push(order); store.set('orders', orders);
        if (acc && t.pointDisc) this.mutate(acc, a => this.spendPoints(a, t.pointDisc, `Dipakai untuk order ${code}`));
        if (acc && t.shareDisc) {
            this.mutate(acc, a => a.shareUsed = true);
            const shares = store.get('shares', []); const s = shares.find(x => x.phone === acc && x.status === 'Menunggu Order');
            if (s) { s.status = 'Terverifikasi'; s.order_code = code; store.set('shares', shares); }
        }
        return { ...order, loyalty_count: t.orderCount, cashback_rate: t.lvl.cashback };
    },
    async adminLogin(_e, pass) { if (pass !== CONFIG.adminPassword) throw new Error('Password admin salah!'); sessionStorage.setItem('ndy_admin', '1'); return true; },
    async adminCheck() { return !!sessionStorage.getItem('ndy_admin'); },
    async adminLogout() { sessionStorage.removeItem('ndy_admin'); },
    async adminOrders(status) { return this.orders().filter(o => !status || o.status === status).reverse(); },
    async adminShares() { return store.get('shares', []); },
    async adminSetStatus(code, status) {
        const orders = this.orders(); const o = orders.find(x => x.code === code); if (!o) return;
        o.status = status;
        const who = o.account_phone || (this.accounts()[normPhone(o.customer_phone)] ? normPhone(o.customer_phone) : null);
        if (status === 'Selesai' && !o.points_awarded && o.cashback > 0 && who) { this.mutate(who, a => this.addPoints(a, o.cashback, `Cashback order ${o.code}`)); o.points_awarded = true; }
        if (status === 'Batal' && !o.points_refunded && o.point_disc > 0 && o.account_phone) { this.mutate(o.account_phone, a => this.addPoints(a, o.point_disc, `Pengembalian poin order batal ${o.code}`)); o.points_refunded = true; }
        store.set('orders', orders);
    },
    async adminSetStock(id, available) { const s = store.get('stock', {}); s[id] = available; store.set('stock', s); },
    async adminSetBrandPhotos(on) { store.set('brand_photos', on); },
    async adminSetPrices(list) { const s = store.get('prices', {}); list.forEach(x => s[x.id] = x.price); store.set('prices', s); }
};

const API = SB ? SupaAPI : LocalAPI;

// ---------------------------- STATE ----------------------------
let selectedBrand = store.get('brand', 'Kopi Kenangan');
let currentCategory = 'Semua';
let activeWifiBrand = selectedBrand;
let cart = store.get('cart', []);
let pendingBrand = null;
let selectedOutlet = store.get('outlet_' + selectedBrand, null);
let outletDraft = { brand: null, city: '', page: 1 };
const OUTLETS_PER_PAGE = 10;
const outletCache = {};
let pendingOutlet = null;
let currentItem = null;
let currentOpts = {};
let activeBundlingItem = null;
let usePoints = false;
let shareDiscountActive = false;
let pendingOrder = null;
let shareProofData = null;
let shareTargetItem = null;
let me = null;                                  // profil customer yang login
let phoneStats = { phone: '', completed: 0, spend: 0 };   // statistik untuk nomor HP di form keranjang

// ---------------------------- THEME / SIDEBAR ----------------------------
function applyTheme() {
    const dark = store.get('theme', 'light') === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    $('themeIcon').className = dark ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
}
function toggleTheme() { store.set('theme', store.get('theme', 'light') === 'dark' ? 'light' : 'dark'); applyTheme(); }

const SIDEBAR_ITEMS = [
    ['fa-user', 'Akun & Check-in Harian', () => openAccountModal()],
    ['fa-list-check', 'Cara Order', () => openModal('panduanModal')],
    ['fa-wallet', 'Pembayaran', () => openModal('paymentModal')],
    ['fa-circle-info', 'Tentang', () => openModal('aboutModal')],
    ['fa-truck-fast', 'Lacak Pesanan', () => openModal('trackingModal')],
    ['fa-user-shield', 'Admin Panel', () => openAdminPanel()],
    ['fa-money-bill-wave', 'Informasi Fee Jasdor', () => openModal('jasdorModal')],
    ['fa-circle-question', 'FAQ & Info', () => openModal('faqModal')],
    ['fa-star', 'Best Seller', () => openBestSeller()],
    ['fa-id-card', 'Pia Loyalty Card', () => openModal('loyaltyModal')],
    ['fa-location-dot', 'Ganti Outlet Terdekat', () => openModal('outletModal')],
    ['fa-file-contract', 'Syarat & Ketentuan', () => { location.href = 'syarat-ketentuan.html'; }],
    ['fa-user-lock', 'Kebijakan Privasi', () => { location.href = 'kebijakan-privasi.html'; }],
    ['fa-mobile-screen-button', 'Install Aplikasi Kopi Pia', () => installApp()]
];
function renderSidebar() {
    $('sidebarNav').innerHTML = SIDEBAR_ITEMS.map((it, i) =>
        `<button class="side-item" onclick="toggleSidebar(); SIDEBAR_ITEMS[${i}][2]()"><span class="ic"><i class="fa-solid ${it[0]}"></i></span><span>${it[1]}</span><i class="fa-solid fa-chevron-right chev"></i></button>`).join('');
}
function toggleSidebar() { $('sidebar').classList.toggle('open'); $('sidebarOverlay').classList.toggle('open'); }

// ---------------------------- BRAND ----------------------------
function renderBrands() {
    $('brandContainer').innerHTML = BRANDS.map(b => `
        <div class="brand-card ${b.name === selectedBrand ? 'active' : ''}" onclick="selectBrand('${b.name}')">
            <span class="check"><i class="fa-solid fa-check"></i></span>
            <div class="logo" style="background:${b.color}">${b.short}</div>
            <h4>${b.name}</h4>
        </div>`).join('');
    $('aboutBrandList').innerHTML = BRANDS.map(b => `
        <div class="about-brand">
            <div class="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black text-sm" style="background:${b.color}">${b.short}</div>
            <span class="font-extrabold text-sm flex-1">${b.name}</span>
            <span class="mini-chip">Harga Spesial!</span>
        </div>`).join('');
}
function selectBrand(name) {
    if (name === selectedBrand) return;
    if (cart.length > 0) { pendingBrand = name; openModal('changeBrandModal'); return; }
    executeBrandSwitch(name);
}
function confirmChangeBrand() {
    cart = []; saveCart();
    const o = pendingOutlet;
    executeBrandSwitch(pendingBrand, o);
    closeModal('changeBrandModal');
    pendingBrand = null; pendingOutlet = null;
    if (o) applyOutlet(o);
}
function cancelChangeBrand() {
    closeModal('changeBrandModal');
    pendingBrand = null; pendingOutlet = null;
}
function executeBrandSwitch(name, outlet) {
    selectedBrand = name; activeWifiBrand = name;
    store.set('brand', name);
    selectedOutlet = validOutlet(outlet || store.get('outlet_' + name, null));
    currentCategory = 'Semua';
    renderBrands(); renderCategories(); renderWifi(); renderMenu(); renderOutletHeader(); updateCartUI();
    if (outlet) return;
    if (userLoc || !selectedOutlet) autoSelectNearest(name).then(ok => { if (!ok && !selectedOutlet && name === selectedBrand) openModal('outletNoticeModal'); });
}

// ---------------------------- WIFI ----------------------------
function renderWifi() {
    const now = new Date();
    $('todayWifiDateStr').innerText = now.toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    $('activeWifiBrandBadge').innerText = activeWifiBrand;
    $('wifiTargetBrandLabel').innerText = activeWifiBrand.toUpperCase();
    const list = BRAND_WIFI[activeWifiBrand] || ['-'];
    $('currentWifiDisplayVal').innerText = list.length ? list[(now.getDate() - 1) % list.length] : '-';
    $('wifiTabs').innerHTML = BRANDS.map(b =>
        `<button class="wifi-tab ${b.name === activeWifiBrand ? 'active' : ''}" onclick="activeWifiBrand='${b.name}'; renderWifi()">${b.name}</button>`).join('');
}
function copyCurrentWifi() { copyText($('currentWifiDisplayVal').innerText, `Password WiFi ${activeWifiBrand} berhasil disalin!`); }
function copyText(text, msg) {
    const done = () => showToast(msg);
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
    else fallbackCopy(text, done);
}
function fallbackCopy(text, cb) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch { }
    ta.remove(); cb();
}

// ---------------------------- CATEGORY ----------------------------
function categoryIcon(cat) {
    const n = cat.toLowerCase();
    if (n.includes('semua')) return 'fa-solid fa-border-all';
    if (n.includes('paket')) return 'fa-solid fa-gift';
    if (n.includes('non')) return 'fa-solid fa-glass-water';
    if (n.includes('matcha') || n === 'tea') return 'fa-solid fa-leaf';
    if (n.includes('kopi') || n.includes('coffee') || n.includes('americano')) return 'fa-solid fa-mug-hot';
    if (n.includes('snack') || n.includes('deli')) return 'fa-solid fa-cookie-bite';
    if (n.includes('pasta') || n.includes('korean')) return 'fa-solid fa-bowl-food';
    if (n.includes('nasi')) return 'fa-solid fa-bowl-rice';
    if (n.includes('ayam')) return 'fa-solid fa-drumstick-bite';
    if (n.includes('blended') || n.includes('frappe')) return 'fa-solid fa-snowflake';
    if (n.includes('makanan') || n.includes('toast')) return 'fa-solid fa-burger';
    if (n.includes('brew')) return 'fa-solid fa-filter';
    if (n.includes('favorite')) return 'fa-solid fa-heart';
    if (n.includes('junior')) return 'fa-solid fa-child';
    if (n.includes('signature')) return 'fa-solid fa-star';
    if (n.includes('refresher') || n.includes('fruity')) return 'fa-solid fa-lemon';
    if (n.includes('cloud')) return 'fa-solid fa-cloud';
    if (n.includes('1l')) return 'fa-solid fa-bottle-water';
    return 'fa-solid fa-tag';
}
function brandCategories() {
    const present = new Set(brandProducts().map(p => p.category));
    const base = (BRAND_CATEGORIES[selectedBrand] || ['Semua']).filter(c => c === 'Semua' || present.has(c));
    const extra = [...present].filter(c => !base.includes(c));
    return [...base, ...extra];
}
function renderCategories() {
    $('categoryContainer').innerHTML = brandCategories().map(c =>
        `<button class="cat-item ${c === currentCategory ? 'active' : ''}" data-cat="${esc(c)}" onclick="setCategory(this.dataset.cat)"><i class="${categoryIcon(c)}"></i> ${esc(c)}</button>`).join('');
}
function setCategory(cat) {
    currentCategory = cat;
    renderCategories(); renderMenu();
    const btn = [...document.querySelectorAll('#categoryContainer .cat-item')].find(b => b.dataset.cat === cat);
    if (btn) btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
}
function openCategoryModal() {
    $('categoryBrandLabel').innerText = `(${selectedBrand})`;
    $('categoryModalList').innerHTML = brandCategories().map(c => {
        const count = c === 'Semua' ? brandProducts().length : brandProducts().filter(p => p.category === c).length;
        return `<button class="cat-item !rounded-2xl !justify-start !py-3 ${c === currentCategory ? 'active' : ''}" data-cat="${esc(c)}" onclick="setCategory(this.dataset.cat); closeModal('categoryModal'); document.getElementById('menuGrid').scrollIntoView({behavior:'smooth', block:'start'})"><i class="${categoryIcon(c)}"></i> <span class="flex-1 text-left">${esc(c)}</span><span class="opacity-60 text-[10px]">${count}</span></button>`;
    }).join('');
    openModal('categoryModal');
}

// ---------------------------- MENU ----------------------------
const CAT_VISUAL = [
    ['paket', '🎁', '#EFE6D6'], ['non', '🧋', '#ECE6EE'], ['matcha', '🍵', '#E6EDE0'], ['tea', '🍵', '#E6EDE0'],
    ['fruity', '🍹', '#F2E5DF'], ['refresher', '🍹', '#F2E5DF'], ['blended', '🥤', '#E4E9EE'], ['cloud', '☁️', '#E9EDF0'],
    ['snack', '🥐', '#F3EBDD'], ['deli', '🥪', '#F3EBDD'], ['makanan', '🥪', '#F3EBDD'], ['toast', '🥪', '#F3EBDD'], ['frappe', '🥤', '#E4E9EE'], ['korean', '🍜', '#F1E3E1'], ['nasi', '🍛', '#F3ECDF'],
    ['pasta', '🍝', '#F2E8DC'], ['ayam', '🍗', '#F2E9DA'], ['junior', '🧃', '#F3EEDC'], ['1l', '🫙', '#ECE5DB'],
    ['', '☕', '#F0E8DC']
];
const catVisual = (cat) => CAT_VISUAL.find(v => String(cat).toLowerCase().includes(v[0]));
const brandProducts = () => PRODUCTS.filter(p => p.brand === selectedBrand);
const isAvailable = (p) => p.available !== false;
const extraPrice = () => selectedOutlet && selectedOutlet.premium ? CONFIG.premiumOutletSurcharge : 0;
const productById = (id) => PRODUCTS.find(x => x.id === Number(id));

function renderMenu() {
    const kw = $('searchInput').value.toLowerCase().trim();
    const items = brandProducts()
        .filter(p => (currentCategory === 'Semua' || p.category === currentCategory) && (p.name.toLowerCase().includes(kw) || (p.desc || '').toLowerCase().includes(kw)))
        .sort((a, b) => (isAvailable(b) - isAvailable(a)));
    const grid = $('menuGrid');
    if (!items.length) {
        grid.innerHTML = `<div class="col-span-full text-center py-12"><div class="text-5xl">🫗</div><p class="font-extrabold mt-2">Menu tidak ditemukan</p><p class="text-xs text-kopi-500">Coba kata kunci atau kategori lain ya.</p></div>`;
        return;
    }
    grid.innerHTML = items.map((p, i) => {
        const v = catVisual(p.category);
        const ok = isAvailable(p);
        return `
        <div class="menu-card menu-animate ${ok ? '' : 'out-of-stock'}" style="animation-delay:${Math.min(i, 12) * 30}ms" onclick="${ok ? `openItemDetail(${p.id})` : `showOutOfStock(${p.id})`}">
            <div>
                <div class="menu-thumb" style="background:${v[2]}">
                    ${menuImage(p) ? `<img src="${esc(menuImage(p))}" alt="${esc(p.name)}" loading="lazy" onerror="this.replaceWith(document.createTextNode('${v[1]}'))">` : v[1]}
                    <span class="cat-tag">${esc(p.category)}</span>
                    ${!ok ? '<span class="oos-badge">HABIS</span>' : ''}
                    ${p.bestSeller && ok ? '<span class="bs-badge">⭐ BEST</span>' : ''}
                </div>
                <h4 class="font-extrabold text-[13px] leading-snug mt-2 line-clamp-2">${esc(p.name)}</h4>
                ${p.desc ? `<p class="text-[10px] text-crema-600 dark:text-crema-300 font-semibold line-clamp-2 mt-0.5">${esc(p.desc)}</p>` : ''}
                ${p.shareable ? `<button class="share-chip" onclick="event.stopPropagation(); openShareModal(productById(${p.id}))"><i class="fa-solid fa-share-nodes"></i> Share Diskon Rp2.000</button>` : ''}
            </div>
            <div class="flex items-center justify-between mt-2.5 pt-2 border-t border-dashed border-kopi-200 dark:border-kopi-800">
                <p class="font-black text-sm">${rp(p.price + extraPrice())}</p>
                <span class="add"><i class="fa-solid ${ok ? 'fa-plus' : 'fa-xmark'}"></i></span>
            </div>
        </div>`;
    }).join('');
}
function showOutOfStock(id) {
    $('outOfStockMessage').innerText = `Mohon maaf, stok "${productById(id).name}" sedang kosong di outlet pilihanmu atau sedang tidak tersedia hari ini. Silakan pilih menu alternatif lainnya ya kak! 🤎`;
    openModal('outOfStockModal');
}

// ---------------------------- ITEM DETAIL ----------------------------
const FOOD_CATS = ['Snack', 'Nasi', 'Korean Food', 'Pasta', 'Ayam Goreng', 'Makanan', 'Toast', 'Fore Deli', 'Foreveryone 1L'];
function getOptions(p) {
    const o = { size: true, temp: true, ice: true, sugar: true };
    if (FOOD_CATS.includes(p.category)) { o.size = o.temp = o.ice = o.sugar = false; }
    if (p.category === 'Fore Junior') o.size = false;
    if (p.brand === 'Fore Coffee' && ['cappuccino', 'caffe latte', 'americano'].includes(p.name.toLowerCase())) o.sugar = false;
    return o;
}
function requireOutlet() { if (!selectedOutlet) { openModal('outletNoticeModal'); return false; } return true; }
function openItemDetail(id) {
    if (!requireOutlet()) return;
    const p = productById(id);
    if (!isAvailable(p)) return showOutOfStock(id);
    if (p.bundle) return openBundling(p);
    currentItem = p;
    const o = getOptions(p);
    currentOpts = { size: o.size ? 'Regular' : '', temp: o.temp ? 'Ice' : '', ice: o.ice ? 'Normal Ice' : '', sugar: o.sugar ? 'Normal Sugar' : '', sizeExtra: 0 };
    $('modalItemTitle').innerText = p.name;
    $('sizeSection').style.display = o.size ? '' : 'none';
    $('tempSection').style.display = o.temp ? '' : 'none';
    $('sugarSection').style.display = o.sugar ? '' : 'none';
    $('snackStockWarning').classList.toggle('hidden', !FOOD_CATS.includes(p.category));
    $('modalItemNote').value = '';
    refreshOptionButtons();
    openModal('itemDetailModal');
}
function refreshOptionButtons() {
    document.querySelectorAll('#itemDetailModal .opt').forEach(b => b.classList.toggle('active', currentOpts[b.dataset.group] === b.dataset.value));
    $('iceSection').style.display = (getOptions(currentItem).ice && currentOpts.temp !== 'Hot') ? '' : 'none';
    $('modalItemPrice').innerText = rp(currentItem.price + extraPrice() + currentOpts.sizeExtra);
}
document.addEventListener('click', (e) => {
    const b = e.target.closest('#itemDetailModal .opt');
    if (!b) return;
    currentOpts[b.dataset.group] = b.dataset.value;
    if (b.dataset.group === 'size') currentOpts.sizeExtra = b.dataset.value === 'Large' ? CONFIG.sizeLargeUpcharge : 0;
    if (b.dataset.group === 'temp') currentOpts.ice = b.dataset.value === 'Hot' ? '' : (currentOpts.ice || 'Normal Ice');
    refreshOptionButtons();
});
function confirmAddToCart() {
    const p = currentItem;
    cart.push({
        cid: Date.now() + Math.random(), pid: p.id, name: p.name, brand: p.brand, category: p.category,
        price: p.price + extraPrice(), sizeUpcharge: currentOpts.sizeExtra,
        size: currentOpts.size, temp: currentOpts.temp, ice: currentOpts.ice, sugar: currentOpts.sugar,
        note: $('modalItemNote').value.trim()
    });
    saveCart();
    closeModal('itemDetailModal');
    showToast(`${p.name} masuk keranjang!`);
}

// ---------------------------- BUNDLING ----------------------------
function openBundling(p) {
    activeBundlingItem = p;
    $('bundlingTitle').innerText = p.name;
    $('bundlingSub').innerText = p.desc || '';
    $('bundlingPrice').innerText = rp(p.price + extraPrice());
    $('bundlingNoteInput').value = '';
    $('bundlingSharePromoBox').classList.toggle('hidden', !p.shareable);
    $('bundlingSlotsContainer').innerHTML = p.bundle.map((s, i) => `<div class="slot">
            <p class="text-xs font-extrabold">Slot ${i + 1}: ${esc(s.name)} ${s.size ? `<span class="text-crema-600">(${esc(s.size)})</span>` : ''}</p>
            ${!s.size ? '<p class="text-[10px] text-kopi-500 mt-0.5">Makanan — tidak ada opsi tambahan.</p>' : `
            <div class="grid grid-cols-3 gap-1.5 mt-1.5">
                <select data-slot="${i}" data-k="temp"><option>Ice</option><option>Hot</option></select>
                <select data-slot="${i}" data-k="sugar"><option>Normal Sugar</option><option>Less Sugar</option><option>No Sugar</option></select>
                <select data-slot="${i}" data-k="ice"><option>Normal Ice</option><option>Less Ice</option><option>No Ice</option></select>
            </div>`}
        </div>`).join('');
    openModal('bundlingModal');
}
function confirmAddBundlingToCart() {
    const p = activeBundlingItem;
    const slots = p.bundle.map((s, i) => {
        const get = (k) => { const el = document.querySelector(`#bundlingSlotsContainer select[data-slot="${i}"][data-k="${k}"]`); return el ? el.value : ''; };
        const temp = get('temp');
        return { ...s, temp, sugar: get('sugar'), ice: temp === 'Hot' ? '' : get('ice') };
    });
    cart.push({
        cid: Date.now() + Math.random(), pid: p.id, name: p.name, brand: p.brand, category: p.category,
        price: p.price + extraPrice(), sizeUpcharge: 0, bundleDesc: p.desc, slots, shareable: !!p.shareable,
        note: $('bundlingNoteInput').value.trim()
    });
    saveCart();
    closeModal('bundlingModal');
    showToast(`${p.name} masuk keranjang!`);
}

// ---------------------------- OUTLET ----------------------------
// Pelanggan memilih brand → kota → outlet dari daftar (tabel `outlets`).
function validOutlet(o) {
    return o && Number.isFinite(Number(o.id)) && typeof o.name === 'string' && typeof o.city === 'string' ? o : null;
}
function outletStatus(hours) {
    const m = String(hours || '').match(/(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})/);
    if (!m) return null;
    const now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
    const open = +m[1] * 60 + +m[2], close = +m[3] * 60 + +m[4];
    return close >= open ? (cur >= open && cur < close) : (cur >= open || cur < close);
}
function renderOutletHeader() {
    const o = selectedOutlet;
    $('currentOutletName').innerText = o ? o.name : 'Pilih Outlet';
    $('headerPremiumBadge').classList.toggle('hidden', !(o && o.premium));
    const det = $('headerOutletDetails');
    det.classList.toggle('hidden', !o); det.classList.toggle('flex', !!o);
    if (o) { $('currentOutletAddress').innerText = o.address || o.city; $('currentOutletHours').innerText = o.hours || '-'; }
}
async function brandOutlets(brand) {
    if (!outletCache[brand]) outletCache[brand] = API.loadOutlets(brand).catch(e => { delete outletCache[brand]; throw e; });
    return outletCache[brand];
}
// ---------- Outlet terdekat (lokasi diproses hanya di HP pelanggan) ----------
const NEAR_MAX_KM = 30;                       // tidak memilih otomatis jika outlet terdekat lebih jauh dari ini
const MANUAL_HOLD_MS = 6 * 3600e3;            // pilihan manual dihormati selama 6 jam
let userLoc = (() => { try { const l = JSON.parse(sessionStorage.getItem('ndy_loc')); return l && Date.now() - l.at < 30 * 60e3 ? l : null; } catch { return null; } })();
function distKm(a, b) {
    const R = 6371, r = x => x * Math.PI / 180;
    const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
}
const hasCoord = o => Number.isFinite(o.lat) && Number.isFinite(o.lng) && o.lat !== null;
const fmtKm = km => km < 1 ? `${Math.round(km * 1000 / 10) * 10} m` : `${km.toFixed(km < 10 ? 1 : 0).replace('.', ',')} km`;
function getUserLocation(timeout = 9000) {
    if (userLoc) return Promise.resolve(userLoc);
    if (!navigator.geolocation) return Promise.reject(new Error('Browser tidak mendukung lokasi'));
    return new Promise((ok, no) => navigator.geolocation.getCurrentPosition(
        p => { userLoc = { lat: p.coords.latitude, lng: p.coords.longitude, at: Date.now() }; sessionStorage.setItem('ndy_loc', JSON.stringify(userLoc)); ok(userLoc); },
        e => no(new Error(e.code === 1 ? 'Izin lokasi ditolak. Aktifkan lokasi di pengaturan browser, atau pilih outlet manual.' : 'Lokasi tidak ditemukan. Coba lagi atau pilih outlet manual.')),
        { enableHighAccuracy: false, timeout, maximumAge: 10 * 60e3 }));
}
async function nearestOutlets(brand, n = 1) {
    const loc = await getUserLocation();
    return (await brandOutlets(brand)).filter(hasCoord).map(o => ({ ...o, km: distKm(loc, o) })).sort((a, b) => a.km - b.km).slice(0, n);
}
const manualRecent = brand => Date.now() - store.get('outlet_manual_' + brand, 0) < MANUAL_HOLD_MS;
// Dipanggil saat web dibuka / ganti brand. Mengembalikan true jika outlet dipilih otomatis.
async function autoSelectNearest(brand = selectedBrand) {
    if (manualRecent(brand) && selectedOutlet) return false;
    try {
        const [o] = await nearestOutlets(brand, 1);
        if (!o || o.km > NEAR_MAX_KM || brand !== selectedBrand) return false;
        if (!selectedOutlet || selectedOutlet.id !== o.id) {
            applyOutlet(o, { silent: true });
            showToast(`📍 Outlet terdekat: ${o.name} (${fmtKm(o.km)}). Ketuk nama outlet di atas untuk ganti.`);
        }
        return true;
    } catch (e) { console.info('Outlet terdekat:', e.message); return false; }
}
async function useMyLocation() {
    const btn = $('outletNearBtn');
    await withBusy(btn, async () => {
        try { userLoc = null; sessionStorage.removeItem('ndy_loc'); await getUserLocation(); outletDraft.city = '__near'; outletDraft.page = 1; $('outletSearchInput').value = ''; await renderOutletPicker(); }
        catch (e) { showToast(e.message); }
    });
}
function openOutletPicker() {
    const cur = selectedOutlet || validOutlet(store.get('outlet_' + selectedBrand, null));
    outletDraft = { brand: selectedBrand, city: userLoc ? '__near' : (cur ? cur.city : ''), page: 1 };
    $('outletSearchInput').value = '';
    renderOutletPicker();
}
async function renderOutletPicker() {
    const d = outletDraft;
    $('outletBrandOptions').innerHTML = BRANDS.map(b => `
        <button type="button" class="opt ${b.name === d.brand ? 'active' : ''}" onclick="pickOutletBrand('${b.name}')">
            <span class="block text-base leading-none">${b.emoji}</span><span class="block mt-1 leading-tight">${esc(b.name)}</span>
        </button>`).join('');
    const last = validOutlet(store.get('outlet_' + d.brand, null));
    const showLast = last && !(selectedOutlet && d.brand === selectedBrand);
    $('lastOutletBanner').classList.toggle('hidden', !showLast);
    if (showLast) { $('lastOutletName').innerText = last.name; $('lastOutletAddr').innerText = last.address || last.city; }
    const sel = $('outletCitySelect');
    sel.innerHTML = '<option value="">Memuat kota...</option>'; sel.disabled = true;
    $('outletList').innerHTML = '<p class="text-center text-xs text-kopi-500 py-6"><i class="fa-solid fa-spinner fa-spin"></i> Memuat outlet...</p>';
    let list;
    try { list = await brandOutlets(d.brand); }
    catch (e) { console.error(e); $('outletList').innerHTML = '<p class="text-center text-xs text-red-500 py-6">Gagal memuat outlet. Coba lagi.</p>'; return; }
    if (d !== outletDraft) return;   // pilihan sudah berubah selama memuat
    const counts = {};
    list.forEach(o => counts[o.city] = (counts[o.city] || 0) + 1);
    const cities = Object.keys(counts).sort((a, b) => a.localeCompare(b, 'id'));
    const canNear = list.some(hasCoord);
    if (d.city && !counts[d.city] && !(d.city === '__near' && canNear && userLoc)) d.city = '';
    sel.innerHTML = `<option value="">— Pilih kota (${cities.length} kota) —</option>` +
        (canNear && userLoc ? '<option value="__near">📍 Terdekat dari lokasimu</option>' : '') +
        cities.map(c => `<option value="${esc(c)}">${esc(c)} (${counts[c]})</option>`).join('');
    $('outletNearBtn').classList.toggle('hidden', !canNear || !navigator.geolocation);
    sel.value = d.city; sel.disabled = false;
    renderOutletList();
}
function pickOutletBrand(name) {
    if (outletDraft.brand === name) return;
    const last = validOutlet(store.get('outlet_' + name, null));
    outletDraft = { brand: name, city: last ? last.city : '', page: 1 };
    $('outletSearchInput').value = '';
    renderOutletPicker();
}
function onOutletCityChange() {
    outletDraft.city = $('outletCitySelect').value;
    outletDraft.page = 1;
    renderOutletList();
}
async function renderOutletList() {
    const d = outletDraft;
    const box = $('outletList');
    const kw = ($('outletSearchInput').value || '').trim().toLowerCase();
    if (!d.city && !kw) {
        box.innerHTML = '<p class="text-center text-xs text-kopi-500 py-6"><i class="fa-solid fa-city"></i> Pilih kota dulu, atau langsung cari nama outlet.</p>';
        $('outletCountLabel').innerText = '';
        $('outletPageInfo').innerText = 'Halaman 1 / 1'; $('prevPageBtn').disabled = $('nextPageBtn').disabled = true;
        return;
    }
    let all;
    try { all = await brandOutlets(d.brand); } catch { return; }
    const near = d.city === '__near' && userLoc;
    let list = all.filter(o => (near ? hasCoord(o) : (!d.city || o.city === d.city)) && (!kw || (o.name + ' ' + o.address).toLowerCase().includes(kw)));
    if (userLoc) list = list.map(o => hasCoord(o) ? { ...o, km: distKm(userLoc, o) } : o);
    if (near) list = list.sort((a, b) => a.km - b.km).slice(0, 30);
    const pages = Math.max(1, Math.ceil(list.length / OUTLETS_PER_PAGE));
    d.page = Math.min(Math.max(1, d.page), pages);
    const slice = list.slice((d.page - 1) * OUTLETS_PER_PAGE, d.page * OUTLETS_PER_PAGE);
    $('outletCountLabel').innerText = near ? '(30 terdekat)' : `(${list.length} outlet)`;
    box.innerHTML = slice.length ? slice.map(o => {
        const open = outletStatus(o.hours);
        const active = selectedOutlet && selectedOutlet.id === o.id && d.brand === selectedBrand;
        return `
        <button class="outlet-item ${active ? 'active' : ''}" onclick="chooseOutlet(${o.id})">
            <div class="flex items-start gap-1.5">
                <p class="font-extrabold text-sm flex-1">${esc(o.name)} ${o.premium ? '<span class="premium-badge align-middle">Outlet Mahal</span>' : ''}</p>
                ${o.km != null ? `<span class="dist-badge"><i class="fa-solid fa-location-arrow"></i> ${fmtKm(o.km)}</span>` : ''}
                ${open === null ? '' : `<span class="open-badge ${open ? 'is-open' : 'is-closed'}">${open ? 'Buka' : 'Tutup'}</span>`}
            </div>
            <p class="text-[11px] font-bold text-crema-600 dark:text-crema-300 mt-0.5"><i class="fa-regular fa-clock text-[9px]"></i> ${esc(o.hours || 'Jam operasional tidak tersedia')}</p>
            <p class="text-[11px] text-kopi-500 dark:text-kopi-200 mt-1">${esc(o.address)}</p>
        </button>`;
    }).join('') : '<p class="text-center text-xs text-kopi-500 py-6">Outlet tidak ditemukan.</p>';
    $('outletPageInfo').innerText = `Halaman ${d.page} / ${pages}`;
    $('prevPageBtn').disabled = d.page <= 1;
    $('nextPageBtn').disabled = d.page >= pages;
}
function changeOutletPage(delta) { outletDraft.page += delta; renderOutletList(); }
function confirmLastOutlet() {
    const last = validOutlet(store.get('outlet_' + outletDraft.brand, null));
    if (last) { store.set('outlet_manual_' + outletDraft.brand, Date.now()); commitOutlet(outletDraft.brand, last); }
}
async function chooseOutlet(id) {
    const o = (await brandOutlets(outletDraft.brand)).find(x => x.id === id);
    if (o) { store.set('outlet_manual_' + outletDraft.brand, Date.now()); commitOutlet(outletDraft.brand, o); }
}
function commitOutlet(brand, o) {
    closeModal('outletModal');
    if (brand !== selectedBrand) {
        if (cart.length) { pendingBrand = brand; pendingOutlet = o; openModal('changeBrandModal'); return; }
        executeBrandSwitch(brand, o);
    }
    applyOutlet(o);
}
function applyOutlet(o, { silent = false } = {}) {
    const prevPremium = !!(selectedOutlet && selectedOutlet.premium);
    const { km, ...clean } = o;
    o = selectedOutlet = clean;
    store.set('outlet_' + selectedBrand, o);
    if (prevPremium !== !!o.premium && cart.length) {
        const delta = o.premium ? CONFIG.premiumOutletSurcharge : -CONFIG.premiumOutletSurcharge;
        cart.forEach(c => c.price += delta);
        saveCart();
    }
    renderOutletHeader(); renderMenu(); updateCartUI();
    if (silent) { closeModal('outletNoticeModal'); return; }
    $('successOutletTitle').innerText = o.name;
    $('successOutletAddr').innerText = o.address || o.city;
    const open = outletStatus(o.hours);
    $('zoneWarningText').innerText = [
        o.premium ? `⚠️ Outlet ini termasuk "Outlet Mahal": harga menu +${rp(CONFIG.premiumOutletSurcharge)} per item.` : '',
        open === false ? `⚠️ Outlet ini sedang TUTUP (${o.hours}).` : ''
    ].filter(Boolean).join('\n');
    openModal('outletSuccessModal');
    setTimeout(() => { closeModal('outletSuccessModal'); window.scrollTo({ top: 0, behavior: 'smooth' }); }, 1700);
}

// ---------------------------- LEVEL HELPERS ----------------------------
const spendLevel = (spend) => SPEND_LEVELS.find(l => spend >= l.min && spend <= l.max) || SPEND_LEVELS[0];
const loyaltyLevel = (count) => [...LOYALTY_LEVELS].reverse().find(l => count >= l.minOrders) || LOYALTY_LEVELS[0];
function spendProgress(spend) {
    const lvl = spendLevel(spend), nxt = SPEND_LEVELS.find(l => l.min > spend);
    if (!nxt) return { lvl, pct: 100, text: rp(spend), hint: 'Kamu sudah di level tertinggi! 👑' };
    return { lvl, nxt, pct: Math.min(100, Math.round(spend / nxt.min * 100)), text: `${rp(spend)} / ${rp(nxt.min)}`, hint: `Transaksi ${rp(nxt.min - spend)} lagi untuk naik ke ${nxt.icon} ${nxt.name}!` };
}
function checkinStreak(p) {
    const set = new Set(p.checkins || []);
    const d = new Date(p.today || todayStr());
    if (!set.has(todayStr(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (set.has(todayStr(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
}
const checkedInToday = (p) => (p.checkins || []).includes(p.today || todayStr());

// ---------------------------- ACCOUNT ----------------------------
async function refreshMe() {
    try { me = await API.profile(); } catch (e) { console.warn(e); }
    if (me) phoneStats = { phone: me.phone, completed: me.completed, spend: me.spend };
    renderAccount(); renderAnnouncementAccount(); updateCartUI();
}
function setMe(p) {
    me = p;
    if (me) phoneStats = { phone: me.phone, completed: me.completed, spend: me.spend };
    renderAccount(); renderAnnouncementAccount(); updateCartUI();
}
function openAccountModal() { renderAccount(); openModal('accountModal'); if (me) refreshMe(); }
let authMode = 'login';
function toggleAuthMode(mode) { authMode = mode; renderAccount(); }
function renderAccount() {
    $('authSection').classList.toggle('hidden', !!me);
    $('dashboardSection').classList.toggle('hidden', !me);
    if (!me) {
        const reg = authMode === 'register';
        $('authNameContainer').classList.toggle('hidden', !reg);
        $('authSubmitBtn').innerText = reg ? 'Daftar Akun' : 'Login Akun';
        $('authSubtitle').innerText = reg ? 'Daftar akun baru untuk mulai kumpulkan poin harian & diskon belanja! Bonus +50 poin untuk akun baru.' : 'Masuk dengan Nomor WhatsApp / HP dan PIN akunmu untuk mulai check-in harian & gunakan diskon poin!';
        $('authToggleText').innerHTML = reg
            ? `Sudah punya akun? <span class="font-black text-crema-600 cursor-pointer underline" onclick="toggleAuthMode('login')">login di sini</span>`
            : `Tidak punya akun? <span class="font-black text-crema-600 cursor-pointer underline" onclick="toggleAuthMode('register')">daftarkan sekarang</span>`;
        return;
    }
    const sp = spendProgress(me.spend);
    $('dashName').innerText = me.name;
    $('dashPhone').innerText = me.phone;
    $('dashAvatarInitial').innerText = (me.name || 'N')[0].toUpperCase();
    $('dashAvatarImg').classList.toggle('hidden', !me.avatar);
    if (me.avatar) $('dashAvatarImg').src = me.avatar;
    $('dashLevel').innerText = `${sp.lvl.icon} ${sp.lvl.name} · ${Math.round(sp.lvl.cashback * 100)}%`;
    $('dashPoints').innerText = Number(me.points).toLocaleString('id-ID');
    $('dashSpendRange').innerText = sp.text;
    $('dashSpendPct').innerText = sp.pct + '%';
    $('dashSpendBar').style.width = sp.pct + '%';
    $('dashSpendHint').innerText = sp.hint;
    const streak = checkinStreak(me), done = checkedInToday(me);
    $('dashStreak').innerText = streak;
    const b = $('btnDailyCheckin');
    b.disabled = done; b.innerText = done ? '✅ Sudah Check-in Hari Ini' : `Check-in Hari Ini (+${CONFIG.checkinPoints} Poin)`;
    const pos = done ? ((streak - 1) % 7) : (streak % 7);
    $('checkinStrip').innerHTML = Array.from({ length: 7 }, (_, i) => {
        const isDone = i < pos || (done && i === pos), bonus = i === 6;
        return `<div class="ci-day ${isDone ? 'done' : ''} ${i === pos ? 'today' : ''} ${bonus ? 'bonus' : ''}"><i class="fa-solid ${bonus ? 'fa-gift' : (isDone ? 'fa-check' : 'fa-mug-hot')}"></i>+${bonus ? CONFIG.checkinPoints + CONFIG.streakBonusPoints : CONFIG.checkinPoints}<br>H${i + 1}</div>`;
    }).join('');
    const hist = me.history || [];
    $('dashPointHistory').innerHTML = hist.length ? hist.map(h => `
        <div class="pt-row"><div><p class="font-bold">${esc(h.note)}</p><p class="text-[9px] text-kopi-500">${new Date(h.at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}</p></div>
        <span class="font-black ${h.amount >= 0 ? 'text-emerald-600' : 'text-red-500'}">${h.amount >= 0 ? '+' : ''}${h.amount}</span></div>`).join('')
        : '<p class="text-[11px] text-kopi-500 text-center py-3">Belum ada aktivitas poin.</p>';
}
async function handleAuth() {
    const phone = normPhone($('authPhone').value);
    const pin = $('authPin').value.trim();
    if (phone.length < 10) return showValidationAlert('Nomor HP tidak valid. Contoh: 08123456789');
    if (!/^\d{4,6}$/.test(pin)) return showValidationAlert('PIN harus 4-6 digit angka.');
    const reg = authMode === 'register';
    const name = $('authName').value.trim();
    if (reg && !name) return showValidationAlert('Nama lengkap wajib diisi.');
    await withBusy($('authSubmitBtn'), async () => {
        try {
            const p = reg ? await API.register(name, phone, pin, store.get('pending_ref', null)) : await API.login(phone, pin);
            $('authPin').value = '';
            store.set('pending_ref', null);
            setMe(p);
            prefillCustomer();
            showToast(reg ? 'Akun berhasil dibuat! +50 poin bonus 🎉' : `Selamat datang kembali, ${p.name}!`);
        } catch (e) { showValidationAlert(errMsg(e), reg ? 'Pendaftaran Gagal' : 'Login Gagal'); }
    });
    renderAccount();
}
async function customerLogout() {
    await API.logout();
    usePoints = false; shareDiscountActive = false; authMode = 'login';
    setMe(null);
    showToast('Kamu sudah keluar dari akun.');
}
function handleAvatarUpload(e) {
    const f = e.target.files[0];
    if (!f) return;
    resizeImage(f, 160, async (data) => {
        try { setMe(await API.setAvatar(data)); showToast('Foto profil diperbarui!'); }
        catch (err) { showToast(errMsg(err)); }
    });
}
function resizeImage(file, max, cb) {
    const r = new FileReader();
    r.onload = () => {
        const img = new Image();
        img.onload = () => {
            const s = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement('canvas');
            c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            cb(c.toDataURL('image/jpeg', .8));
        };
        img.src = r.result;
    };
    r.readAsDataURL(file);
}
async function doDailyCheckin() {
    if (!me) { closeModal('announcementModal'); return openAccountModal(); }
    try {
        const r = await API.checkin();
        setMe(r.profile);
        showToast(r.gained > CONFIG.checkinPoints ? `Streak ${r.streak} hari! +${r.gained} poin 🔥` : `Check-in berhasil! +${r.gained} poin ☕`);
    } catch (e) { showToast(errMsg(e)); refreshMe(); }
}
function openCheckinCalendar() {
    const set = new Set(me ? me.checkins : []);
    const start = new Date(); start.setDate(start.getDate() - 13);
    $('checkinCalendarGrid').innerHTML = Array.from({ length: 28 }, (_, i) => {
        const d = new Date(start); d.setDate(start.getDate() + i);
        const ds = todayStr(d), done = set.has(ds), bonus = (i + 1) % 7 === 0;
        return `<div class="ci-day ${done ? 'done' : ''} ${ds === todayStr() ? 'today' : ''} ${bonus ? 'bonus' : ''}"><i class="fa-solid ${done ? 'fa-check' : (bonus ? 'fa-gift' : 'fa-mug-hot')}"></i>${d.getDate()}/${d.getMonth() + 1}</div>`;
    }).join('');
    openModal('checkinCalendarModal');
}

// ---------------------------- ORDERS: history / tracking / loyalty ----------------------------
const STEPS = ['Diterima', 'Diproses', 'Siap Diambil', 'Selesai'];
function orderCardHtml(o, withSteps) {
    const idx = STEPS.indexOf(o.status);
    return `<div class="order-card">
        <div class="flex justify-between items-center gap-2"><p class="font-black">${esc(o.code)}</p><span class="status-pill st-${esc(o.status.split(' ')[0])}">${esc(o.status)}</span></div>
        <p class="text-[11px] text-kopi-500">${new Date(o.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })} · ${esc(o.brand)}${o.outlet_name ? ' · ' + esc(o.outlet_name) : ''}</p>
        <p class="text-[11px] mt-1">${(o.items || []).map(i => esc(i.name)).join(', ')}</p>
        <div class="flex justify-between mt-1.5"><span class="text-[11px] text-kopi-500">${esc(methodLabel(o.method))}</span><b>${rp(o.total)}</b></div>
        ${withSteps && o.status !== 'Batal' ? `<div class="flex mt-2">${STEPS.map((s, i) => `<div class="flex-1 text-center"><div class="h-1.5 rounded-full ${i <= idx ? 'bg-crema-500' : 'bg-kopi-200 dark:bg-kopi-800'} mx-0.5"></div><p class="text-[9px] mt-1 font-bold ${i <= idx ? 'text-crema-600' : 'text-kopi-500'}">${s}</p></div>`).join('')}</div>` : ''}
    </div>`;
}
const methodLabel = (m) => m === 'Ojol' ? 'Delivery Ojol' : m === 'Tim' ? 'Delivery Tim Kopi Pia' : m === 'Pickup' ? 'Pickup' : (m || '');
async function openOrderHistory() {
    $('orderHistoryList').innerHTML = '<p class="text-center text-xs text-kopi-500 py-6"><i class="fa-solid fa-spinner fa-spin"></i> Memuat...</p>';
    openModal('orderHistoryModal');
    try {
        const list = me ? await API.myOrders() : [];
        $('orderHistoryList').innerHTML = list.length ? list.map(o => orderCardHtml(o, true)).join('') : '<p class="text-center text-xs text-kopi-500 py-6">Belum ada pesanan. Beli kopi murah disini aja! ☕</p>';
    } catch (e) { $('orderHistoryList').innerHTML = `<p class="text-center text-xs text-red-500 py-6">${esc(errMsg(e))}</p>`; }
}
async function trackOrder() {
    const q = $('trackingInput').value.trim();
    if (!q) return;
    $('trackingResult').innerHTML = '<p class="text-center text-xs text-kopi-500 py-4"><i class="fa-solid fa-spinner fa-spin"></i> Mencari...</p>';
    try {
        const res = await API.track(q);
        $('trackingResult').innerHTML = res.length ? res.map(o => orderCardHtml(o, true)).join('')
            : `<p class="text-center text-xs text-kopi-500 py-4">Pesanan tidak ditemukan${SB ? '' : ' di perangkat ini'}. Hubungi admin via WhatsApp untuk cek status ya!</p>`;
    } catch (e) { $('trackingResult').innerHTML = `<p class="text-center text-xs text-red-500 py-4">${esc(errMsg(e))}</p>`; }
}
async function checkLoyalty() {
    const phone = normPhone($('loyaltyPhone').value);
    if (phone.length < 10) return showToast('Masukkan nomor HP yang valid');
    $('loyaltyResult').innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
    let s;
    try { s = await API.stats(phone); } catch (e) { $('loyaltyResult').innerText = errMsg(e); return; }
    const count = Number(s.completed), lvl = loyaltyLevel(count), next = LOYALTY_LEVELS.find(l => l.minOrders > count), sp = spendProgress(Number(s.spend));
    $('loyaltyResult').innerHTML = `
        <div class="profile-card text-left">
            <p class="text-[10px] text-kopi-200 tracking-wider font-bold">NGOPI LOYALTY CARD</p>
            <p class="font-display font-black text-2xl mt-1">${lvl.icon} ${lvl.level}</p>
            <p class="text-xs text-kopi-200">${phone}</p>
            <div class="grid grid-cols-2 gap-2 mt-3">
                <div class="bg-white/10 rounded-xl p-2"><p class="text-[10px] text-kopi-200">Order Sukses</p><p class="font-black">${count}x</p></div>
                <div class="bg-white/10 rounded-xl p-2"><p class="text-[10px] text-kopi-200">Diskon / Transaksi</p><p class="font-black">${lvl.discount ? rp(lvl.discount) : '-'}</p></div>
            </div>
            <p class="text-[11px] text-crema-300 mt-2">${next ? `${next.minOrders - count} order lagi untuk ${next.icon} ${next.level}` : 'Level loyalty tertinggi! 👑'}</p>
            <p class="text-[11px] text-kopi-200 mt-1">Level Spend: ${sp.lvl.icon} ${sp.lvl.name} (cashback ${Math.round(sp.lvl.cashback * 100)}%)</p>
        </div>`;
}

// ---------------------------- SHARE PROMO ----------------------------
function shareLink(item) {
    const base = location.href.split('?')[0].split('#')[0];
    return `${base}?register=1${me ? '&ref=' + encodeURIComponent(me.phone) : ''}${item ? '&paket=' + item.id : ''}`;
}
function openShareModal(item) {
    if (!me) { showToast('Login dulu untuk klaim promo share ya!'); return openAccountModal(); }
    shareTargetItem = item;
    shareProofData = null;
    $('shareMenuName').innerText = item ? item.name : 'Paket Hemat';
    $('shareLinkInput').value = shareLink(item);
    $('shareProofInput').value = '';
    $('shareProofPreview').classList.add('hidden');
    $('shareStatusBadge').innerText = me.share_used ? 'Sudah Dipakai' : (me.share_pending ? 'Bukti terkirim · siap dipakai' : 'Tersedia');
    $('btnSubmitShare').disabled = me.share_used;
    openModal('shareModal');
}
function copyShareLink() { copyText($('shareLinkInput').value, 'Link share berhasil disalin!'); }
function shareText() { return `Yuk daftar di Kopi Pia & cobain *${shareTargetItem ? shareTargetItem.name : 'Paket Hemat'}*! Ngopi murah diskon s/d 50%, klik link ini buat dapetin promo menarik: ${$('shareLinkInput').value}`; }
function shareViaWA() { window.open(`https://wa.me/?text=${encodeURIComponent(shareText())}`, '_blank'); }
function shareNative() {
    if (navigator.share) navigator.share({ title: 'Kopi Pia', text: shareText(), url: $('shareLinkInput').value }).catch(() => { });
    else copyShareLink();
}
function handleShareProof(e) {
    const f = e.target.files[0];
    if (!f) return;
    resizeImage(f, 700, (data) => { shareProofData = data; $('shareProofPreview').src = data; $('shareProofPreview').classList.remove('hidden'); });
}
async function submitShareClaim() {
    if (!me) return;
    if (me.share_used) return showToast('Promo share sudah pernah dipakai di akun ini.');
    if (!shareProofData) return showValidationAlert('Upload screenshot bukti share terlebih dahulu ya!');
    await withBusy($('btnSubmitShare'), async () => {
        try {
            setMe(await API.submitShare(shareTargetItem ? shareTargetItem.name : '-', $('shareLinkInput').value, shareProofData));
            shareDiscountActive = true;
            closeModal('shareModal');
            updateCartUI();
            showToast('Bukti share terkirim! Diskon Rp2.000 aktif di keranjang 🎉');
        } catch (e) { showValidationAlert(errMsg(e), 'Klaim Gagal'); }
    });
}
function handleCartShareBtn() {
    if (me && me.share_pending && !me.share_used) { shareDiscountActive = true; return updateCartUI(); }
    const item = cart.find(c => c.shareable);
    openShareModal(item ? productById(item.pid) : null);
}

// ---------------------------- CART ----------------------------
function saveCart() { store.set('cart', cart); updateCartUI(); }
function groupCart() {
    const groups = [];
    cart.forEach(c => {
        const key = JSON.stringify([c.pid, c.size, c.temp, c.ice, c.sugar, c.note, c.slots]);
        const g = groups.find(x => x.key === key);
        if (g) { g.qty++; g.ids.push(c.cid); } else groups.push({ ...c, key, qty: 1, ids: [c.cid] });
    });
    return groups;
}
function changeQty(cid, d) {
    if (d > 0) { const src = cart.find(c => c.cid === cid); cart.push({ ...src, cid: Date.now() + Math.random() }); }
    else { const i = cart.findIndex(c => c.cid === cid); if (i > -1) cart.splice(i, 1); }
    saveCart();
}
function removeGroup(ids) { cart = cart.filter(c => !ids.includes(c.cid)); saveCart(); }
const ID_TEMP = { Ice: 'Dingin', Hot: 'Panas' };
const ID_SUGAR = { 'Normal Sugar': 'Normal Gula', 'Less Sugar': 'Sedikit Gula', 'No Sugar': 'Tanpa Gula' };
const ID_ICE = { 'Normal Ice': 'Normal Es', 'Less Ice': 'Sedikit Es', 'No Ice': 'Tanpa Es' };
function itemDetailText(c) {
    if (c.slots) return c.slots.map((s, i) => `${i + 1}) ${s.name}${s.size ? ` (${s.size})` : ''}${s.temp ? ` - ${ID_TEMP[s.temp]}, ${ID_SUGAR[s.sugar]}${s.ice ? ', ' + ID_ICE[s.ice] : ''}` : ''}`).join(' | ');
    const parts = [];
    if (c.size) parts.push(`Ukuran: ${c.size}`);
    if (c.temp) parts.push(`Temp: ${ID_TEMP[c.temp]}`);
    if (c.sugar) parts.push(`Gula: ${ID_SUGAR[c.sugar]}`);
    if (c.ice) parts.push(`Es: ${ID_ICE[c.ice]}`);
    return parts.join(' | ');
}

// Perkiraan total di browser (server menghitung ulang saat order dikirim)
function computeTotals() {
    const subtotal = cart.reduce((s, c) => s + c.price + (c.sizeUpcharge || 0), 0);
    const jasdor = cart.reduce((s, c) => s + (c.category === 'Paket Hemat' ? CONFIG.feeJasdorPaket : CONFIG.feeJasdorItem), 0);
    const method = $('orderMethod').value;
    const delivery = method === 'Ojol' ? CONFIG.feeDeliveryOjol : method === 'Tim' ? CONFIG.feeDeliveryTim : 0;
    const phone = normPhone($('custPhone').value) || (me ? me.phone : '');
    const st = phone && phoneStats.phone === phone ? phoneStats : { completed: 0, spend: 0 };
    const orderCount = Number(st.completed), spend = Number(st.spend);
    const loyalty = loyaltyLevel(orderCount);
    let remaining = subtotal + jasdor + delivery;
    const loyaltyDisc = cart.length ? Math.min(loyalty.discount, remaining) : 0;
    remaining -= loyaltyDisc;
    const hasShareable = cart.some(c => c.shareable);
    const shareOk = hasShareable && shareDiscountActive && me && !me.share_used && me.share_pending;
    const shareDisc = shareOk ? Math.min(CONFIG.sharePromoDiscount, remaining) : 0;
    remaining -= shareDisc;
    const avail = me ? Number(me.points) : 0;
    const pointDisc = (usePoints && me && cart.length) ? Math.min(avail, remaining) : 0;
    remaining -= pointDisc;
    const lvl = spendLevel(spend);
    const cashback = Math.floor(subtotal * lvl.cashback);
    return { subtotal, jasdor, method, delivery, loyalty, orderCount, loyaltyDisc, shareDisc, hasShareable, pointDisc, avail, total: Math.max(0, remaining), cashback, lvl, spend, phone };
}

let statsTimer = null;
function onCustPhoneInput() {
    clearTimeout(statsTimer);
    const ph = normPhone($('custPhone').value);
    if (ph.length < 10) { updateCartUI(); return; }
    statsTimer = setTimeout(async () => {
        try { const s = await API.stats(ph); phoneStats = { phone: ph, completed: Number(s.completed), spend: Number(s.spend) }; } catch { }
        updateCartUI();
    }, 450);
}

function updateCartUI() {
    const n = cart.length;
    [$('cartCount'), $('mobileCartBadge')].forEach(b => { b.innerText = n; b.classList.toggle('hidden', n === 0); });
    const t = computeTotals();
    $('floatingCart').classList.toggle('show', n > 0);
    $('floatingCartCount').innerText = `${n} Menu`;
    $('floatingCartTotal').innerText = rp(t.subtotal);
    $('cartBrandLabel').innerText = `(${selectedBrand})`;

    const groups = groupCart();
    $('cartItems').innerHTML = groups.length ? groups.map((g, i) => `
        <div class="cart-item">
            <div class="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl shrink-0" style="background:${catVisual(g.category)[2]}">${catVisual(g.category)[1]}</div>
            <div class="flex-1 min-w-0">
                <p class="font-extrabold">${i + 1}. ${esc(g.name)}</p>
                ${g.bundleDesc ? `<p class="text-[10px] font-bold text-crema-600 dark:text-crema-300">${esc(g.bundleDesc)}</p>` : ''}
                ${itemDetailText(g) ? `<p class="text-[10px] text-kopi-500">${esc(itemDetailText(g))}</p>` : ''}
                ${g.note ? `<p class="text-[10px] text-kopi-500">📝 ${esc(g.note)}</p>` : ''}
                <p class="font-black mt-0.5">${rp((g.price + (g.sizeUpcharge || 0)) * g.qty)}</p>
            </div>
            <div class="flex flex-col items-end gap-1">
                <div class="qty"><button onclick="changeQty(${g.ids[0]}, -1)">−</button><span class="font-black text-xs w-4 text-center">${g.qty}</span><button class="plus" onclick="changeQty(${g.ids[0]}, 1)">+</button></div>
                <button onclick='removeGroup(${JSON.stringify(g.ids)})' class="text-[10px] font-bold text-red-500">Hapus</button>
            </div>
        </div>`).join('') : `<div class="text-center py-8"><div class="text-5xl">🛍️</div><p class="text-xs text-kopi-500 mt-2">Keranjangmu masih kosong!</p></div>`;

    $('subtotalPrice').innerText = rp(t.subtotal);
    $('jasdorFee').innerText = rp(t.jasdor);
    $('loyaltyDiscountRow').classList.toggle('hidden', !t.loyaltyDisc);
    $('loyaltyLevelLabel').innerText = `${t.loyalty.icon} ${t.loyalty.level} • ${t.orderCount}x Order`;
    $('loyaltyDiscountVal').innerText = '-' + rp(t.loyaltyDisc);
    $('shareDiscountRow').classList.toggle('hidden', !t.shareDisc);
    $('pointDiscountRow').classList.toggle('hidden', !t.pointDisc);
    $('usedPointsLabel').innerText = t.pointDisc.toLocaleString('id-ID');
    $('pointDiscountVal').innerText = '-' + rp(t.pointDisc);
    $('deliveryFeeRow').classList.toggle('hidden', !t.delivery);
    $('deliveryFeeLabel').innerText = t.method === 'Ojol' ? 'Biaya Delivery Ojol Maks 4 km + Bag:' : 'Biaya Delivery Tim Kopi Pia:';
    $('deliveryFeeVal').innerText = rp(t.delivery);
    $('grandTotal').innerText = rp(t.total);
    $('cashbackRow').classList.toggle('hidden', !(t.cashback > 0 && n));
    $('cashbackRateLabel').innerText = Math.round(t.lvl.cashback * 100) + '%';
    $('cashbackVal').innerText = `+${t.cashback.toLocaleString('id-ID')} Poin`;

    $('redeemPointSection').classList.toggle('hidden', !(me && n));
    $('cartAvailablePoints').innerText = t.avail.toLocaleString('id-ID');
    const bp = $('btnTogglePoints');
    bp.disabled = !t.avail;
    bp.innerText = usePoints ? 'Batal Pakai' : 'Pakai Poin';

    $('cartShareSection').classList.toggle('hidden', !t.hasShareable);
    const used = me && me.share_used;
    $('cartShareStatusSubtext').innerText = !me ? 'Login dulu untuk klaim diskon share (1x per akun).'
        : used ? 'Jatah promo Share Paket Hemat (1x/Akun) sudah pernah digunakan.'
            : t.shareDisc ? '✅ Diskon Rp2.000 aktif untuk 1 pcs Paket Bundling.'
                : me.share_pending ? 'Bukti share sudah terkirim. Klik "Pakai" untuk mengaktifkan diskon.'
                    : 'Share link Paket Bundling & upload bukti share link kamu, Ngopers.';
    const sb = $('btnCartShare');
    sb.innerText = used ? 'Sudah Dipakai' : t.shareDisc ? 'Aktif ✓' : (me && me.share_pending) ? 'Pakai' : 'Share & Klaim';
    sb.disabled = !!used || !!t.shareDisc;

    const showSpend = t.phone && t.phone.length >= 10;
    $('cartSpendBox').classList.toggle('hidden', !showSpend);
    if (showSpend) {
        const sp = spendProgress(t.spend);
        $('cartSpendLevelLabel').innerText = `${sp.lvl.icon} ${sp.lvl.name}`;
        $('cartSpendTotalLabel').innerText = `${rp(t.spend)} (${sp.pct}%)`;
        $('cartSpendBar').style.width = sp.pct + '%';
        $('cartSpendNextLabel').innerText = sp.hint;
    }
}
function toggleUsePoints() { usePoints = !usePoints; updateCartUI(); }
function onOrderMethodChange() {
    const m = $('orderMethod').value;
    $('deliveryAddressSection').classList.toggle('hidden', m === 'Pickup');
    $('pickupCourierHint').classList.toggle('hidden', m !== 'Pickup');
    $('deliveryInfoText').innerText = `Biaya Delivery Ojol (maks 4 km) + Bag Fee ${rp(CONFIG.feeDeliveryOjol)} ditambahkan otomatis.`;
    updateCartUI();
}
function fillPickupHours() {
    const h = Math.min(23, new Date().getHours() + 1);
    $('pickupHour').innerHTML = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0')).map(o => `<option ${Number(o) === h ? 'selected' : ''}>${o}</option>`).join('');
}
function prefillCustomer() {
    if (me) { if (!$('custName').value) $('custName').value = me.name; if (!$('custPhone').value) $('custPhone').value = me.phone; }
}

// ---------------------------- SUBMIT ORDER ----------------------------
function submitOrderViaWA() {
    if (!cart.length) return showValidationAlert('Keranjangmu masih kosong! Silakan pilih menu terlebih dahulu.');
    if (!selectedOutlet) { closeModal('cartModal'); return openModal('outletNoticeModal'); }
    const name = $('custName').value.trim();
    const phone = $('custPhone').value.trim();
    if (!name) { $('custName').focus(); return showValidationAlert('Nama wajib diisi sebelum mengirim pesanan ke admin!'); }
    if (normPhone(phone).length < 10) { $('custPhone').focus(); return showValidationAlert('Nomor HP wajib diisi dengan benar sebelum mengirim pesanan ke admin!'); }
    const method = $('orderMethod').value;
    const address = $('deliveryAddress').value.trim();
    if (method !== 'Pickup' && !address) { $('deliveryAddress').focus(); return showValidationAlert('Alamat lengkap pengiriman wajib diisi untuk metode Delivery!'); }
    const t = computeTotals();
    pendingOrder = {
        brand: selectedBrand, outlet_id: selectedOutlet.id, method, address, name, phone,
        pickup: `${$('pickupHour').value}.${$('pickupMinute').value} ${$('optTimeZone').value}`,
        use_points: !!t.pointDisc, use_share: !!t.shareDisc,
        items: cart.map(c => ({ product_id: c.pid, size: c.size || null, temp: c.temp || null, ice: c.ice || null, sugar: c.sugar || null, note: c.note || '', slots: c.slots || null, detail: itemDetailText(c) }))
    };
    openModal('finalWarningModal');
}

function buildWAText(r, p) {
    const methodText = p.method === 'Ojol' ? 'Delivery (Diantar Ojol ke Alamat)' : p.method === 'Tim' ? 'Delivery (Diantar Tim Kopi Pia)' : 'Pickup (Ambil sendiri di Outlet)';
    const L = ['*Hai min, aku mau pesan ya* ☕', '', `*KODE ORDER:* ${r.code}`, `*BRAND:* ${p.brand}`, `*NAMA:* ${p.name}`, `*NOMOR HP:* ${p.phone}`, `*OUTLET:* ${r.outlet_name}`, `*METODE:* ${methodText}`];
    if (p.method !== 'Pickup') L.push(`*ALAMAT KIRIM:* ${p.address}`);
    L.push(`*WAKTU PICKUP:* ${p.pickup}`, '', '*RINCIAN PESANAN:*');
    r.items.forEach((c, i) => {
        L.push(`${i + 1}. Menu: ${c.name}`);
        if (c.slots) L.push(`Detail Item: ${c.detail}`);
        else if (!FOOD_CATS.includes(c.category)) {
            if (c.size) L.push(`Ukuran: ${c.size}`);
            L.push(`Temperatur: ${ID_TEMP[c.temp] || '-'}`);
            if (c.sugar) L.push(`Takaran Gula: ${ID_SUGAR[c.sugar]}`);
            L.push(`Takaran Es: ${c.ice ? ID_ICE[c.ice] : '-'}`);
        }
        L.push(`Catatan: ${c.note || '-'}`, `Subtotal: ${rp(c.price)}`, '');
    });
    L.push(`*SUBTOTAL MENU:* ${rp(r.subtotal)}`, `*FEE JASDOR:* ${rp(r.jasdor)}`);
    if (r.loyalty_disc) L.push(`*DISKON LOYALTY (${loyaltyLevel(r.loyalty_count).level} - Order ke-${Number(r.loyalty_count) + 1}):* -${rp(r.loyalty_disc)}`);
    if (r.share_disc) L.push(`*DISKON SHARE PAKET HEMAT (1 pcs - Bukti Foto Terlampir):* -${rp(r.share_disc)}`);
    if (r.point_disc) L.push(`*DISKON POIN (${r.point_disc} poin):* -${rp(r.point_disc)}`);
    if (r.delivery) L.push(`*${p.method === 'Ojol' ? 'BIAYA DELIVERY OJOL + BAG' : 'BIAYA DELIVERY'}:* ${rp(r.delivery)}`);
    L.push(`*TOTAL PEMBAYARAN:* ${rp(r.total)}`);
    if (r.cashback) L.push(`*CASHBACK POIN LEVEL (${Math.round(Number(r.cashback_rate) * 100)}%):* +${r.cashback} Poin (Berlaku 2 Bulan)`);
    L.push('', 'Tolong kirimin QRIS / Rekening Pembayaran dong min. Terima kasih! 🙏');
    return L.join('\n');
}

async function executeSendWA() {
    if (!pendingOrder) return;
    // buka tab dulu (sinkron) agar tidak diblokir popup-blocker, lalu isi URL setelah order tersimpan
    const win = window.open('', '_blank');
    const btn = document.querySelector('#finalWarningModal .btn-wa');
    await withBusy(btn, async () => {
        try {
            const r = await API.placeOrder(pendingOrder);
            const url = `https://wa.me/${CONFIG.waAdmin}?text=${encodeURIComponent(buildWAText(r, pendingOrder))}`;
            if (win && !win.closed) win.location.href = url; else window.location.href = url;
            closeModal('finalWarningModal');
            closeModal('cartModal');
            showToast(`Order ${r.code} tersimpan! Lanjutkan kirim di WhatsApp ☕`);
            cart = []; usePoints = false; shareDiscountActive = false; pendingOrder = null;
            saveCart();
            refreshMe();
        } catch (e) {
            if (win) win.close();
            closeModal('finalWarningModal');
            showValidationAlert(errMsg(e), 'Pesanan Gagal Dikirim');
            if (/habis|tidak ditemukan/i.test(errMsg(e))) API.loadCatalog().then(renderMenu).catch(() => { });
        }
    });
}

// ---------------------------- BEST SELLER / FAQ / TERMS ----------------------------
function openBestSeller() {
    $('bestSellerBrand').innerText = `(${selectedBrand})`;
    const list = brandProducts().filter(p => p.bestSeller);
    $('bestSellerList').innerHTML = list.length ? list.map((p, i) => `
        <button class="cart-item w-full text-left" onclick="closeModal('bestSellerModal'); openItemDetail(${p.id})">
            <span class="font-display font-black text-2xl text-crema-500 w-6">${i + 1}</span>
            <div class="w-11 h-11 rounded-2xl flex items-center justify-center text-2xl" style="background:${catVisual(p.category)[2]}">${catVisual(p.category)[1]}</div>
            <div class="flex-1"><p class="font-extrabold">${esc(p.name)}</p><p class="text-[10px] text-kopi-500">${esc(p.category)}</p></div>
            <b>${rp(p.price + extraPrice())}</b>
        </button>`).join('') : '<p class="text-center text-xs text-kopi-500 py-6">Belum ada best seller untuk brand ini.</p>';
    openModal('bestSellerModal');
}
const FAQS = [
    ['Apa itu Kopi Pia?', 'Kopi Pia adalah layanan jasa pemesanan kopi (Kopi Kenangan, Tomoro, Fore) dan makanan ringan dengan harga lebih hemat. Kami membantu kamu memesan tanpa perlu antre lama.'],
    ['Berapa biaya jasa pemesanan (Fee Jasdor)?', 'Fee Jasdor dimulai dari Rp500/item untuk menu satuan, dan Rp750/paket untuk menu hemat/bundling.'],
    ['Bagaimana cara melakukan pemesanan?', '1. Pilih brand, kota, lalu outlet terdekat.<br>2. Pilih menu dan masukkan ke keranjang.<br>3. Isi data diri dan waktu pickup/delivery.<br>4. Klik "Kirim Format Order ke Admin" via WhatsApp.'],
    ['Metode pembayaran apa saja yang tersedia?', 'Kami menerima pembayaran melalui Scan QRIS (All Payment) yang akan dikirimkan oleh admin melalui WhatsApp setelah pesananmu dikonfirmasi.'],
    ['Apakah bisa pesan antar (Delivery)?', 'Bisa! Kami menyediakan opsi pengiriman menggunakan kurir instan (Grab/Gojek) atau menggunakan Tim Internal Kopi Pia (area tertentu).'],
    ['Apa itu Pia Loyalty Card & Poin?', 'Kamu bisa mendapatkan poin dari setiap transaksi (Cashback Level), check-in harian, atau promo. Poin bisa ditukar potongan harga. Poin berlaku maksimal 2 bulan sejak diperoleh.'],
    ['Bagaimana cara klaim promo Share Diskon Rp2.000?', 'Klik tombol Share pada menu Paket Bundling, bagikan link ke teman, lalu unggah bukti screenshot share. Diskon berlaku 1x per akun.'],
    ['Bagaimana cara melacak pesanan saya?', 'Klik menu "Lacak Pesanan" di sidebar atau ikon Order di menu bawah, lalu masukkan Nomor HP atau Kode Order kamu.']
];
function renderFaq() {
    $('faqList').innerHTML = FAQS.map(f => `<div class="faq-item"><button class="faq-q" onclick="this.parentElement.classList.toggle('open')"><span>${f[0]}</span><i class="fa-solid fa-chevron-down"></i></button><div class="faq-a">${f[1]}</div></div>`).join('');
    $('termsSpendTable').innerHTML = SPEND_LEVELS.map(l => `<div class="terms-row"><span class="font-extrabold">${l.icon} ${l.name}</span><span>${rp(l.min)} - ${l.max === Infinity ? 'ke atas' : rp(l.max)}</span><span>Cashback ${Math.round(l.cashback * 100)}%</span></div>`).join('');
    $('termsLoyaltyTable').innerHTML = LOYALTY_LEVELS.map((l, i) => `<div class="terms-row"><span class="font-extrabold">${l.icon} ${l.level}</span><span>${i === 0 ? `< ${LOYALTY_LEVELS[1].minOrders} Order` : `${l.minOrders}+ Order`}</span><span>${l.discount ? `-${rp(l.discount)}/trx` : 'Belum ada'}</span></div>`).join('');
}

// ---------------------------- ANNOUNCEMENT ----------------------------
function renderAnnouncementAccount() {
    $('annNotLoggedIn').classList.toggle('hidden', !!me);
    $('annLoggedIn').classList.toggle('hidden', !me);
    if (!me) return;
    $('annUserName').innerText = me.name;
    $('annUserPoints').innerText = Number(me.points).toLocaleString('id-ID');
    $('annUserStreak').innerText = checkinStreak(me);
    const sp = spendProgress(me.spend);
    $('annSpendLevel').innerText = `${sp.lvl.icon} ${sp.lvl.name}`;
    $('annSpendTotal').innerText = sp.text;
    $('annSpendBar').style.width = sp.pct + '%';
    $('annSpendNext').innerText = sp.hint;
    const done = checkedInToday(me);
    $('annCheckinBtn').disabled = done;
    $('annCheckinBtn').innerText = done ? '✅ Sudah Check-in Hari Ini' : `Check-in Hari Ini (+${CONFIG.checkinPoints} Poin)`;
}
function showAnnouncement() {
    const a = CONFIG.announcement;
    const open = String(a.status).toUpperCase() === 'BUKA';
    $('announcementStatusBadge').innerText = open ? '🟢 TOKO BUKA' : '🔴 TOKO TUTUP';
    $('announcementStatusBadge').className = 'mini-chip ' + (open ? '!bg-emerald-500/15 !text-emerald-600' : '!bg-red-500/15 !text-red-600');
    $('announcementTitle').innerText = a.title;
    $('announcementMessage').innerText = a.message;
    $('announcementSchedule').innerText = a.schedule;
    $('announcementEstimation').innerText = a.estimation;
    renderAnnouncementAccount();
    openModal('announcementModal');
}
function closeAnnouncement() {
    store.set('announce_seen', todayStr());
    closeModal('announcementModal');
    if (!selectedOutlet) setTimeout(() => openModal('outletNoticeModal'), 250);
}

// ---------------------------- ADMIN ----------------------------
const STATUSES = ['Diterima', 'Diproses', 'Siap Diambil', 'Selesai', 'Batal'];
async function openAdminPanel() {
    if (SB_MISSING) { showToast('Koneksi database gagal dimuat. Muat ulang halaman atau hubungi pengelola web.'); return; }
    $('adminPanel').classList.add('open');
    document.body.style.overflow = 'hidden';
    $('adminEmailInput').classList.toggle('hidden', !SB);
    $('adminPasswordInput').placeholder = SB ? 'Password admin' : 'Masukkan password...';
    try { if (await API.adminCheck()) showAdminDashboard(); } catch { }
}
function closeAdminPanel() {
    $('adminPanel').classList.remove('open');
    document.body.style.overflow = '';
    if (location.search.includes('admin')) history.replaceState(null, '', location.pathname);
}
function toggleAdminPassword(show) {
    const inp = $('adminPasswordInput');
    if (typeof show !== 'boolean') show = inp.type === 'password';
    inp.type = show ? 'text' : 'password';
    $('adminPwCheck').checked = show;
    $('adminPwToggle').innerHTML = `<i class="fa-solid ${show ? 'fa-eye-slash' : 'fa-eye'}"></i>`;
    $('adminPwToggle').title = show ? 'Sembunyikan password' : 'Tampilkan password';
}
async function unlockAdmin() {
    const btn = document.querySelector('#adminLock .btn-primary');
    await withBusy(btn, async () => {
        try { await API.adminLogin($('adminEmailInput').value.trim().toLowerCase(), $('adminPasswordInput').value); $('adminPasswordInput').value = ''; toggleAdminPassword(false); showAdminDashboard(); }
        catch (e) { showToast(errMsg(e)); }
    });
}
async function adminLogout() {
    await API.adminLogout();
    $('adminDashboard').classList.add('hidden');
    $('adminLock').classList.remove('hidden');
}
function showAdminDashboard() {
    $('adminLock').classList.add('hidden');
    $('adminDashboard').classList.remove('hidden');
    $('adminStockBrand').innerHTML = BRANDS.map(b => `<option ${b.name === selectedBrand ? 'selected' : ''}>${b.name}</option>`).join('');
    renderAdmin();
    renderAdminStock();
    $('adminPriceBrand').innerHTML = BRANDS.map(b => `<option ${b.name === selectedBrand ? 'selected' : ''}>${b.name}</option>`).join('');
    renderAdminPrices();
    ['adminMenuBrand', 'adminHoursBrand'].forEach(id => $(id).innerHTML = BRANDS.map(b => `<option ${b.name === selectedBrand ? 'selected' : ''}>${b.name}</option>`).join(''));
    renderAdminMenu(); loadAdminHours();
}
let adminOrdersCache = [];
async function renderAdmin() {
    $('adminOrderList').innerHTML = '<p class="text-center text-sm text-kopi-300 py-4"><i class="fa-solid fa-spinner fa-spin"></i> Memuat...</p>';
    try {
        const [orders, shares] = await Promise.all([API.adminOrders($('adminStatusFilter').value), API.adminShares()]);
        adminOrdersCache = orders;
        const done = orders.filter(o => o.status === 'Selesai');
        const stats = [['Order (filter)', orders.length], ['Order Selesai', done.length], ['Omzet Selesai', rp(done.reduce((s, o) => s + o.total, 0))], ['Fee Jasdor', rp(done.reduce((s, o) => s + o.jasdor, 0))]];
        $('adminStats').innerHTML = stats.map(s => `<div class="admin-stat"><p class="text-[10px] text-kopi-300 font-bold">${s[0]}</p><p class="font-black text-lg text-crema-300">${s[1]}</p></div>`).join('');
        $('adminOrderList').innerHTML = orders.length ? orders.map(o => `
            <div class="admin-order">
                <div class="flex justify-between gap-2 flex-wrap">
                    <div><p class="font-black">${esc(o.code)} · ${esc(o.customer_name)}</p><p class="text-[11px] text-kopi-300"><a class="underline" target="_blank" href="https://wa.me/62${normPhone(o.customer_phone).slice(1)}">${esc(o.customer_phone)}</a> · ${new Date(o.created_at).toLocaleString('id-ID')}</p></div>
                    <select onchange="setOrderStatus('${esc(o.code)}', this.value)">${STATUSES.map(s => `<option ${s === o.status ? 'selected' : ''}>${s}</option>`).join('')}</select>
                </div>
                <p class="text-[11px] mt-1 text-kopi-200">${esc(o.brand)} · ${esc(o.outlet_name)} · ${esc(methodLabel(o.method))} · ${esc(o.pickup)}</p>
                ${o.address ? `<p class="text-[11px] text-kopi-200">📍 ${esc(o.address)}</p>` : ''}
                <ul class="text-[11px] mt-1 list-disc pl-4">${(o.items || []).map(i => `<li>${esc(i.name)} ${i.detail ? `<span class="text-kopi-300">(${esc(i.detail)})</span>` : ''} ${i.note ? `— 📝 ${esc(i.note)}` : ''} — ${rp(i.price)}</li>`).join('')}</ul>
                <p class="text-[10px] text-kopi-300 mt-1">Subtotal ${rp(o.subtotal)} · Jasdor ${rp(o.jasdor)}${o.delivery ? ' · Ongkir ' + rp(o.delivery) : ''}${o.loyalty_disc ? ' · Loyalty -' + rp(o.loyalty_disc) : ''}${o.share_disc ? ' · Share -' + rp(o.share_disc) : ''}${o.point_disc ? ' · Poin -' + rp(o.point_disc) : ''}${o.cashback ? ' · Cashback +' + o.cashback + ' poin' : ''}</p>
                <p class="text-right font-black text-crema-300 mt-1">${rp(o.total)}</p>
            </div>`).join('') : '<p class="text-center text-sm text-kopi-300 py-6">Belum ada pesanan.</p>';
        $('adminShareList').innerHTML = shares.length ? shares.map(s => `
            <div class="admin-order flex gap-3 items-start">
                ${s.proof ? `<img src="${esc(s.proof)}" class="w-16 h-16 object-cover rounded-xl cursor-pointer" alt="bukti" onclick="const w=window.open();w.document.write('<img src=\\''+this.src+'\\' style=max-width:100%>')">` : ''}
                <div class="flex-1 text-[11px]">
                    <p class="font-black text-xs">${esc(s.name)} <span class="text-kopi-300">${esc(s.phone)}</span> ${s.is_new ? '<span class="premium-badge">Akun Baru</span>' : ''}</p>
                    <p class="text-kopi-200">${esc(s.menu)} · ${new Date(s.created_at).toLocaleString('id-ID')}</p>
                    <p class="text-crema-300 font-bold">${esc(s.status)} ${s.order_code ? '· ' + esc(s.order_code) : ''}</p>
                </div>
            </div>`).join('') : '<p class="text-center text-sm text-kopi-300 py-4">Belum ada bukti share.</p>';
    } catch (e) { $('adminOrderList').innerHTML = `<p class="text-center text-sm text-red-400 py-6">${esc(errMsg(e))}</p>`; }
}
function renderAdminStock() {
    const brand = $('adminStockBrand').value || selectedBrand;
    $('adminStockList').innerHTML = PRODUCTS.filter(p => p.brand === brand).map(p => `
        <label class="admin-order flex items-center gap-2 cursor-pointer">
            <input type="checkbox" class="w-4 h-4 accent-orange-500" ${isAvailable(p) ? 'checked' : ''} onchange="setStock(${p.id}, this.checked)">
            <span class="flex-1 text-xs font-bold">${esc(p.name)} <span class="text-kopi-300 font-normal">· ${esc(p.category)}</span></span>
            <span class="text-[10px] font-black ${isAvailable(p) ? 'text-emerald-400' : 'text-red-400'}">${isAvailable(p) ? 'READY' : 'HABIS'}</span>
        </label>`).join('');
}
// ---------- Harga Menu (admin isi harga jual sendiri) ----------
const roundTo = (n, step) => Math.max(step, Math.round(n / step) * step);
function renderAdminPrices() {
    const brand = $('adminPriceBrand').value || selectedBrand;
    const kw = ($('adminPriceSearch').value || '').toLowerCase().trim();
    const list = PRODUCTS.filter(p => p.brand === brand && (!kw || p.name.toLowerCase().includes(kw) || p.category.toLowerCase().includes(kw)));
    const unset = PRODUCTS.filter(p => p.brand === brand && p.normalPrice && p.price === p.normalPrice).length;
    $('adminPriceInfo').innerText = `${list.length} menu · ${unset} masih sama dengan harga resmi`;
    $('adminPriceList').innerHTML = list.length ? list.map(p => `
        <div class="price-row" data-id="${p.id}">
            <div class="price-thumb">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${catVisual(p.category)[1]}'))">` : catVisual(p.category)[1]}</div>
            <div class="min-w-0 flex-1">
                <p class="text-xs font-bold truncate">${esc(p.name)}</p>
                <p class="text-[10px] text-kopi-300">${esc(p.category)} · Resmi: <b>${p.normalPrice ? rp(p.normalPrice) : '-'}</b></p>
            </div>
            <div class="text-right shrink-0">
                <div class="price-input-wrap"><span>Rp</span><input type="number" inputmode="numeric" min="0" step="500" value="${p.price}" data-orig="${p.price}" data-normal="${p.normalPrice || ''}" oninput="onPriceInput(this)" class="price-input"></div>
                <p class="price-save-hint text-[10px] mt-0.5">${priceHint(p.price, p.normalPrice)}</p>
            </div>
        </div>`).join('') : '<p class="text-center text-xs text-kopi-300 py-4">Tidak ada menu.</p>';
    updatePriceDirty();
}
function priceHint(price, normal) {
    if (!normal) return '';
    if (price === normal) return '<span class="text-amber-300">= harga resmi</span>';
    const pct = Math.round((1 - price / normal) * 100);
    return pct > 0 ? `<span class="text-emerald-400">hemat ${pct}%</span>` : `<span class="text-red-400">+${-pct}% dari resmi</span>`;
}
function onPriceInput(el) {
    const v = Math.max(0, parseInt(el.value || '0', 10));
    el.closest('.price-row').classList.toggle('dirty', String(v) !== el.dataset.orig);
    el.closest('.price-row').querySelector('.price-save-hint').innerHTML = priceHint(v, Number(el.dataset.normal) || null);
    updatePriceDirty();
}
function updatePriceDirty() {
    const n = document.querySelectorAll('#adminPriceList .price-row.dirty').length;
    $('adminPriceSaveBtn').disabled = !n;
    $('adminPriceSaveBtn').innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Simpan ${n ? n + ' perubahan' : ''}`;
}
function applyPriceDiscount() {
    const pct = Math.min(90, Math.max(0, Number($('adminPricePct').value) || 0));
    const step = Number($('adminPriceRound').value) || 500;
    let n = 0;
    document.querySelectorAll('#adminPriceList .price-input').forEach(el => {
        const normal = Number(el.dataset.normal); if (!normal) return;
        el.value = roundTo(normal * (1 - pct / 100), step); onPriceInput(el); n++;
    });
    showToast(n ? `${n} harga diisi (resmi −${pct}%). Cek lalu klik Simpan.` : 'Tidak ada menu dengan harga resmi');
}
async function saveAdminPrices() {
    const changes = [...document.querySelectorAll('#adminPriceList .price-row.dirty')].map(r => ({ id: Number(r.dataset.id), price: Math.max(0, parseInt(r.querySelector('.price-input').value || '0', 10)) }));
    if (!changes.length) return;
    const btn = $('adminPriceSaveBtn'); btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
    try {
        await API.adminSetPrices(changes);
        changes.forEach(c => { const p = productById(c.id); if (p) p.price = c.price; });
        renderAdminPrices(); renderMenu(); showToast(`${changes.length} harga tersimpan`);
    } catch (e) { showToast(errMsg(e)); updatePriceDirty(); }
}
function downloadPriceCsv() {
    const brand = $('adminPriceBrand').value || selectedBrand;
    const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [['id', 'brand', 'kategori', 'nama', 'harga_resmi', 'harga_jual']].concat(PRODUCTS.filter(p => p.brand === brand).map(p => [p.id, p.brand, p.category, p.name, p.normalPrice || '', p.price]));
    const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `harga-${brand.toLowerCase().replace(/\s+/g, '-')}.csv`; a.click();
}
// ---------- Kelola Menu (tambah / ubah / hapus + foto) ----------
let menuEditImage = null;   // { blob, url } foto baru yang belum di-upload
function renderAdminMenu() {
    const brand = $('adminMenuBrand').value || selectedBrand;
    const kw = ($('adminMenuSearch').value || '').toLowerCase().trim();
    const own = $('adminMenuOwnOnly').checked;
    const list = PRODUCTS.filter(p => p.brand === brand && (!own || !p.image || isBrandPhoto(p.image)) && (!kw || p.name.toLowerCase().includes(kw) || p.category.toLowerCase().includes(kw)));
    const all = PRODUCTS.filter(p => p.brand === brand);
    $('adminMenuInfo').innerText = `${list.length} menu · ${all.filter(p => p.image && !isBrandPhoto(p.image)).length} foto sendiri · ${all.filter(p => isBrandPhoto(p.image)).length} foto katalog brand · ${all.filter(p => !p.image).length} tanpa foto`;
    $('adminBrandPhotos').checked = CONFIG.showBrandPhotos !== false;
    $('adminMenuList').innerHTML = list.length ? list.map(p => `
        <div class="price-row">
            <div class="price-thumb">${p.image ? `<img src="${esc(p.image)}" alt="" loading="lazy">` : catVisual(p.category)[1]}</div>
            <div class="min-w-0 flex-1">
                <p class="text-xs font-bold truncate">${esc(p.name)}${p.available === false ? ' <span class="text-red-400">(habis)</span>' : ''}</p>
                <p class="text-[10px] text-kopi-300">${esc(p.category)} · ${rp(p.price)}${isBrandPhoto(p.image) ? ' · <span class="text-amber-300">foto katalog brand</span>' : p.image ? ' · <span class="text-emerald-400">foto sendiri</span>' : ''}</p>
            </div>
            <button onclick="openMenuEditor(${p.id})" class="admin-btn shrink-0"><i class="fa-solid fa-pen"></i> Ubah</button>
        </div>`).join('') : '<p class="text-center text-xs text-kopi-300 py-4">Belum ada menu.</p>';
    $('menuEdCatList').innerHTML = [...new Set(PRODUCTS.filter(p => p.brand === brand).map(p => p.category))].map(c => `<option value="${esc(c)}">`).join('');
}
function openMenuEditor(id) {
    const brand = $('adminMenuBrand').value || selectedBrand;
    const p = id ? productById(id) : { brand, category: '', name: '', price: 0, normalPrice: null, desc: '', image: '', bestSeller: false, available: true };
    menuEditImage = null;
    $('menuEdId').value = p.id || '';
    $('menuEdTitle').innerText = id ? 'Ubah Menu' : `Tambah Menu ${brand}`;
    $('menuEdBrand').value = p.brand;
    $('menuEdCategory').value = p.category; $('menuEdName').value = p.name;
    $('menuEdPrice').value = p.price || ''; $('menuEdNormal').value = p.normalPrice || '';
    $('menuEdDesc').value = p.desc || ''; $('menuEdImageUrl').value = p.image || '';
    $('menuEdBest').checked = !!p.bestSeller; $('menuEdAvail').checked = p.available !== false;
    $('menuEdFile').value = '';
    $('menuEdDelete').classList.toggle('hidden', !id);
    menuEdPreview();
    $('menuEditor').classList.remove('hidden');
    $('menuEditor').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
async function toggleBrandPhotos(el) {
    const on = el.checked;
    if (!on && !confirm('Sembunyikan semua foto katalog brand dari web?\n\nMenu tanpa foto sendiri akan memakai ikon. Bisa diaktifkan lagi kapan saja.')) { el.checked = true; return; }
    try { await API.adminSetBrandPhotos(on); CONFIG.showBrandPhotos = on; renderMenu(); renderAdminMenu(); showToast(on ? 'Foto katalog brand ditampilkan' : 'Foto katalog brand disembunyikan'); }
    catch (e) { el.checked = !on; showToast(errMsg(e)); }
}
function clearMenuPhoto() { menuEditImage = null; $('menuEdFile').value = ''; $('menuEdImageUrl').value = ''; menuEdPreview(); }
function closeMenuEditor() { $('menuEditor').classList.add('hidden'); menuEditImage = null; }
function menuEdPreview() {
    const url = menuEditImage ? menuEditImage.url : $('menuEdImageUrl').value.trim();
    $('menuEdPreview').innerHTML = url ? `<img src="${esc(url)}" alt="" onerror="this.replaceWith(document.createTextNode('⚠️'))">` : catVisual($('menuEdCategory').value)[1];
}
// Kecilkan foto (maks 800px) sebelum upload agar hemat kuota dan cepat dimuat
function shrinkImage(file, max = 800) {
    return new Promise((ok, no) => {
        const img = new Image(), url = URL.createObjectURL(file);
        img.onload = () => {
            const k = Math.min(1, max / Math.max(img.width, img.height));
            const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
            const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
            URL.revokeObjectURL(url);
            c.toBlob(b => b ? ok(b) : no(new Error('Gagal memproses foto')), 'image/jpeg', 0.85);
        };
        img.onerror = () => { URL.revokeObjectURL(url); no(new Error('File bukan gambar')); };
        img.src = url;
    });
}
async function onMenuEdFile(input) {
    const f = input.files[0]; if (!f) return;
    try { const blob = await shrinkImage(f); menuEditImage = { blob, url: URL.createObjectURL(blob) }; menuEdPreview(); }
    catch (e) { showToast(errMsg(e)); input.value = ''; }
}
async function saveMenuEditor() {
    const id = Number($('menuEdId').value) || null, old = id ? productById(id) : null;
    const p = {
        id, brand: $('menuEdBrand').value, category: $('menuEdCategory').value.trim(), name: $('menuEdName').value.trim(),
        price: Math.max(0, parseInt($('menuEdPrice').value || '0', 10)), normalPrice: parseInt($('menuEdNormal').value || '0', 10) || null,
        desc: $('menuEdDesc').value.trim(), image: $('menuEdImageUrl').value.trim(),
        bestSeller: $('menuEdBest').checked, available: $('menuEdAvail').checked,
        bundle: old ? old.bundle : null, shareable: old ? old.shareable : false
    };
    if (!p.category || !p.name) return showToast('Kategori dan nama menu wajib diisi');
    if (!p.price) return showToast('Harga jual wajib diisi');
    const btn = $('menuEdSave');
    await withBusy(btn, async () => {
        try {
            if (menuEditImage) p.image = await API.adminUploadImage(menuEditImage.blob);
            const saved = { ...old, ...(await API.adminSaveProduct(p)) };
            const i = PRODUCTS.findIndex(x => x.id === saved.id);
            if (i >= 0) PRODUCTS[i] = saved; else PRODUCTS.push(saved);
            closeMenuEditor(); renderAdminMenu(); renderAdminPrices(); renderAdminStock(); renderCategories(); renderMenu();
            showToast(id ? 'Menu diperbarui' : 'Menu ditambahkan');
        } catch (e) { showToast(errMsg(e)); }
    });
}
async function deleteMenuEditor() {
    const id = Number($('menuEdId').value); const p = productById(id); if (!p) return;
    if (!confirm(`Hapus menu "${p.name}"? Tindakan ini tidak bisa dibatalkan.\n\nTips: kalau hanya sementara, matikan "Tersedia" saja.`)) return;
    try {
        await API.adminDeleteProduct(id);
        PRODUCTS = PRODUCTS.filter(x => x.id !== id);
        if (cart.some(c => c.pid === id)) { cart = cart.filter(c => c.pid !== id); saveCart(); }
        closeMenuEditor(); renderAdminMenu(); renderAdminPrices(); renderAdminStock(); renderCategories(); renderMenu();
        showToast('Menu dihapus');
    } catch (e) { showToast(errMsg(e)); }
}

// ---------- Jam Buka Outlet ----------
let adminOutlets = [];
async function loadAdminHours() {
    const brand = $('adminHoursBrand').value || selectedBrand;
    $('adminHoursList').innerHTML = '<p class="text-center text-xs text-kopi-300 py-4"><i class="fa-solid fa-spinner fa-spin"></i> Memuat outlet...</p>';
    try {
        delete outletCache[brand];
        adminOutlets = await API.loadOutlets(brand);
        const cities = [...new Set(adminOutlets.map(o => o.city))].sort();
        $('adminHoursCity').innerHTML = '<option value="">Semua kota</option>' + cities.map(c => `<option>${esc(c)}</option>`).join('');
        renderAdminHours();
    } catch (e) { $('adminHoursList').innerHTML = `<p class="text-center text-xs text-red-400 py-4">${esc(errMsg(e))}</p>`; }
}
function adminHoursFiltered() {
    const city = $('adminHoursCity').value, kw = ($('adminHoursSearch').value || '').toLowerCase().trim(), empty = $('adminHoursEmpty').checked;
    return adminOutlets.filter(o => (!city || o.city === city) && (!empty || !o.hours) && (!kw || (o.name + ' ' + o.address).toLowerCase().includes(kw)));
}
function renderAdminHours() {
    const list = adminHoursFiltered(), shown = list.slice(0, 100);
    $('adminHoursInfo').innerText = `${list.length} outlet${list.length > 100 ? ' (100 pertama ditampilkan, pakai filter kota/cari)' : ''} · ${adminOutlets.filter(o => !o.hours).length} dari ${adminOutlets.length} belum ada jam buka`;
    $('adminHoursList').innerHTML = shown.length ? shown.map(o => `
        <div class="price-row" data-id="${o.id}">
            <div class="min-w-0 flex-1">
                <p class="text-xs font-bold truncate">${esc(o.name)}</p>
                <p class="text-[10px] text-kopi-300 truncate">${esc(o.city)} · ${esc(o.address)}</p>
            </div>
            <input value="${esc(o.hours)}" data-orig="${esc(o.hours)}" placeholder="07:00 - 22:00" oninput="onHoursInput(this)" class="price-input-wrap hours-input">
        </div>`).join('') : '<p class="text-center text-xs text-kopi-300 py-4">Tidak ada outlet.</p>';
    updateHoursDirty();
}
const HOURS_RE = /^([01]?\d|2[0-3])[:.][0-5]\d\s*-\s*([01]?\d|2[0-4])[:.][0-5]\d$/;
const normHours = v => { const m = v.trim().match(/^(\d{1,2})[:.](\d{2})\s*-\s*(\d{1,2})[:.](\d{2})$/); return m ? `${m[1].padStart(2, '0')}:${m[2]} - ${m[3].padStart(2, '0')}:${m[4]}` : v.trim(); };
function onHoursInput(el) {
    const v = el.value.trim();
    el.closest('.price-row').classList.toggle('dirty', v !== el.dataset.orig);
    el.classList.toggle('invalid', !!v && !HOURS_RE.test(v));
    updateHoursDirty();
}
function updateHoursDirty() {
    const n = document.querySelectorAll('#adminHoursList .price-row.dirty').length;
    $('adminHoursSaveBtn').disabled = !n;
    $('adminHoursSaveBtn').innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Simpan ${n ? n + ' perubahan' : ''}`;
}
async function saveAdminHours() {
    const rows = [...document.querySelectorAll('#adminHoursList .price-row.dirty')];
    if (rows.some(r => r.querySelector('input').classList.contains('invalid'))) return showToast('Format jam salah. Contoh: 07:00 - 22:00');
    const changes = rows.map(r => ({ id: Number(r.dataset.id), hours: normHours(r.querySelector('input').value) }));
    if (!changes.length) return;
    await withBusy($('adminHoursSaveBtn'), async () => {
        try {
            await API.adminSetOutletHours(changes);
            changes.forEach(c => { const o = adminOutlets.find(x => x.id === c.id); if (o) o.hours = c.hours; });
            afterHoursChange(); showToast(`${changes.length} jam buka tersimpan`);
        } catch (e) { showToast(errMsg(e)); }
    });
    updateHoursDirty();
}
async function fillAdminHours() {
    const brand = $('adminHoursBrand').value, city = $('adminHoursCity').value, hours = normHours($('adminHoursFill').value || '');
    const onlyEmpty = $('adminHoursFillEmpty').checked;
    if (!HOURS_RE.test(hours)) return showToast('Format jam salah. Contoh: 07:00 - 22:00');
    const target = adminOutlets.filter(o => (!city || o.city === city) && (!onlyEmpty || !o.hours)).length;
    if (!target) return showToast('Tidak ada outlet yang perlu diisi');
    if (!confirm(`Isi jam buka "${hours}" untuk ${target} outlet ${brand}${city ? ' di ' + city : ''}${onlyEmpty ? ' yang masih kosong' : ' (menimpa jam yang sudah ada)'}?`)) return;
    await withBusy($('adminHoursFillBtn'), async () => {
        try {
            const n = await API.adminFillOutletHours(brand, city || null, hours, onlyEmpty);
            adminOutlets.forEach(o => { if ((!city || o.city === city) && (!onlyEmpty || !o.hours)) o.hours = hours; });
            afterHoursChange(); showToast(`${n} outlet diisi jam ${hours}`);
        } catch (e) { showToast(errMsg(e)); }
    });
}
function afterHoursChange() {
    const brand = $('adminHoursBrand').value;
    outletCache[brand] = Promise.resolve(adminOutlets);
    if (selectedOutlet && selectedOutlet.brand === brand) {
        const o = adminOutlets.find(x => x.id === selectedOutlet.id);
        if (o) { selectedOutlet = { ...selectedOutlet, hours: o.hours }; store.set('outlet_' + brand, selectedOutlet); renderOutletHeader(); }
    }
    renderAdminHours();
}
async function setStock(id, available) {
    try { await API.adminSetStock(id, available); productById(id).available = available; renderAdminStock(); renderMenu(); showToast('Stok diperbarui'); }
    catch (e) { showToast(errMsg(e)); renderAdminStock(); }
}
async function setOrderStatus(code, status) {
    try { await API.adminSetStatus(code, status); showToast(`Status ${code} → ${status}`); renderAdmin(); }
    catch (e) { showToast(errMsg(e)); renderAdmin(); }
}
function exportOrders() {
    const blob = new Blob([JSON.stringify(adminOrdersCache, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `pesanan-kopi-pia-${todayStr()}.json`;
    a.click();
}

// ---------------------------- SCROLL ----------------------------
window.addEventListener('scroll', () => { $('floatingTopBtn').classList.toggle('show', window.scrollY > 500); }, { passive: true });

// ---------------------------- INIT ----------------------------
function renderAll() {
    selectedOutlet = validOutlet(selectedOutlet);
    renderBrands(); renderWifi(); renderCategories(); renderMenu(); renderOutletHeader(); updateCartUI();
}
async function init() {
    applyTheme();
    renderSidebar();
    renderFaq();
    fillPickupHours();
    $('yearNow').innerText = new Date().getFullYear();
    const wa1 = `https://wa.me/${CONFIG.waAdmin}`;
    $('waLink1').href = wa1; $('waLink1Text').innerText = CONFIG.waAdminDisplay;
    if (CONFIG.waAdmin2) { $('waLink2').href = `https://wa.me/${CONFIG.waAdmin2}`; $('waLink2Text').innerText = CONFIG.waAdmin2Display; }
    else $('waLink2').classList.add('hidden');
    $('sidebarWaLink').href = wa1;
    $('annChatLink').href = `${wa1}?text=${encodeURIComponent('Halo Admin Kopi Pia, mau tanya info toko')}`;
    $('annChannelLink').href = CONFIG.waChannel;
    $('qrisImg').src = CONFIG.qrisImage; $('qrisLink').href = CONFIG.qrisImage; $('qrisDownload').href = CONFIG.qrisImage;
    $('qrisMerchant').innerText = CONFIG.qrisMerchant;
    $('qrisNmid').innerText = CONFIG.qrisNmid;

    // tampilkan data bawaan dulu, lalu muat dari database
    if (SB) $('menuGrid').innerHTML = '<div class="col-span-full text-center py-12 text-kopi-500"><i class="fa-solid fa-spinner fa-spin text-2xl"></i><p class="text-xs mt-2">Memuat menu...</p></div>';
    try { await API.loadCatalog(); }
    catch (e) { console.error('Gagal memuat katalog:', e); showToast('Gagal memuat menu dari server, menampilkan data cadangan.'); }
    renderAll();
    await refreshMe();
    prefillCustomer();

    const params = new URLSearchParams(location.search);
    if (params.has('admin')) return openAdminPanel();
    const shortcut = { lacak: () => openModal('trackingModal'), best: () => openBestSeller(), outlet: () => openModal('outletModal'), akun: () => openAccountModal() }[params.get('open')];
    if (shortcut) { history.replaceState(null, '', location.pathname); return setTimeout(shortcut, 200); }
    setTimeout(maybeShowInstallBanner, 4000);
    if (params.get('register') === '1' && !me) {
        if (params.get('ref')) store.set('pending_ref', params.get('ref'));
        authMode = 'register';
        return openAccountModal();
    }
    const nearP = autoSelectNearest(selectedBrand);
    if (store.get('announce_seen', '') !== todayStr()) setTimeout(showAnnouncement, 300);
    else nearP.then(ok => { if (!ok && !selectedOutlet) openModal('outletNoticeModal'); });
}
document.addEventListener('DOMContentLoaded', init);

// ---------------------------- PWA / INSTALL APLIKASI ----------------------------
let deferredInstall = null;
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(e => console.warn('SW gagal:', e)));
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
addEventListener('appinstalled', () => { deferredInstall = null; $('installBanner').classList.add('hidden'); showToast('Aplikasi Kopi Pia terpasang! ☕'); });
function maybeShowInstallBanner() {
    if (isStandalone() || store.get('install_dismissed', 0) > Date.now()) return;
    if (!deferredInstall && !isIOS()) return;           // browser tidak mendukung install
    if (document.querySelector('.modal.open')) return setTimeout(maybeShowInstallBanner, 8000);
    $('installBanner').classList.remove('hidden');
}
function dismissInstall() {
    $('installBanner').classList.add('hidden');
    store.set('install_dismissed', Date.now() + 7 * 864e5);   // tampil lagi 7 hari kemudian
}
async function installApp() {
    if (isStandalone()) return showToast('Kamu sudah memakai aplikasi Kopi Pia ☕');
    if (deferredInstall) {
        deferredInstall.prompt();
        const { outcome } = await deferredInstall.userChoice;
        deferredInstall = null;
        $('installBanner').classList.add('hidden');
        if (outcome !== 'accepted') store.set('install_dismissed', Date.now() + 7 * 864e5);
        return;
    }
    const step = (ic, t) => `<div class="install-step"><span><i class="${ic}"></i></span><p>${t}</p></div>`;
    $('installSteps').innerHTML = isIOS()
        ? step('fa-brands fa-safari', 'Buka <b>www.kopipia.my.id</b> di <b>Safari</b>.') +
          step('fa-solid fa-arrow-up-from-bracket', 'Ketuk tombol <b>Bagikan</b> (kotak dengan panah ke atas).') +
          step('fa-regular fa-square-plus', 'Pilih <b>Tambahkan ke Layar Utama</b>, lalu ketuk <b>Tambah</b>.')
        : step('fa-brands fa-chrome', 'Buka <b>www.kopipia.my.id</b> di <b>Chrome</b>.') +
          step('fa-solid fa-ellipsis-vertical', 'Ketuk menu <b>⋮</b> di kanan atas.') +
          step('fa-solid fa-mobile-screen-button', 'Pilih <b>Install aplikasi</b> atau <b>Tambahkan ke layar utama</b>.');
    $('installBanner').classList.add('hidden');
    openModal('installModal');
}
