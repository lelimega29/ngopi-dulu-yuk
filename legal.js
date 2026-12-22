// Halaman S&K / Kebijakan Privasi: isi angka dari CONFIG (data.js) dan ikuti mode gelap.
(function () {
    try { if (JSON.parse(localStorage.getItem('ndy_theme')) === 'dark') document.documentElement.classList.add('dark'); } catch (e) { }
    document.addEventListener('DOMContentLoaded', function () {
        var rp = function (n) { return 'Rp' + Number(n).toLocaleString('id-ID'); };
        document.querySelectorAll('[data-cfg]').forEach(function (el) {
            var v = CONFIG[el.dataset.cfg];
            if (v === undefined || v === '') return;
            el.textContent = el.dataset.fmt === 'rp' ? rp(v) : v;
        });
        document.querySelectorAll('[data-wa]').forEach(function (el) {
            el.href = 'https://wa.me/' + CONFIG.waAdmin + '?text=' + encodeURIComponent(el.dataset.wa);
        });
        var y = document.getElementById('yearNow'); if (y) y.textContent = new Date().getFullYear();
    });
})();
