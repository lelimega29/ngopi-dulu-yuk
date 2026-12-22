// =====================================================================
//  PENGATURAN CETAK PASFOTO
//  Supabase, nomor WA admin, dan password mode lokal memakai CONFIG di /data.js
// =====================================================================
const PF = {
    nama: 'Cetak Pasfoto',
    // Isi QRIS statis (hasil baca qris.jpg). Sistem menyisipkan nominal otomatis.
    // Ganti jika QRIS berubah. Kosongkan ('') untuk menampilkan gambar qris.jpg saja.
    qrisPayload: '00020101021126610014COM.GO-JEK.WWW01189360091430470118330210G0470118330303UMI51440014ID.CO.QRIS.WWW0215ID10266602094080303UMI5204581253033605802ID5910Jasdor Pia6006GRESIK61056112162070703A016304B4A1',
    dpi: 300,
    warna: [
        { id: 'merah', nama: 'Merah', hex: '#d0021b' },
        { id: 'biru', nama: 'Biru', hex: '#0a4fd6' },
        { id: 'putih', nama: 'Putih', hex: '#ffffff' },
        { id: 'asli', nama: 'Asli', hex: null },
    ],
    // Pilihan cepat, dalam cm (lebar × tinggi)
    ukuran: [[2, 3], [3, 4], [4, 6], [3.5, 4.5], [5, 5], [6, 9]],
    // Harga & kertas bawaan. Setelah sistem jalan, ubah lewat halaman admin → Pengaturan.
    bawaan: {
        buka: true,
        biaya_edit: 5000,
        // harga per foto menurut luas: berlaku tier pertama yang luasnya cukup (cm²)
        tier: [
            { maks_cm2: 6, harga: 1000 },      // sampai 2×3
            { maks_cm2: 12, harga: 1500 },     // sampai 3×4
            { maks_cm2: 25, harga: 2000 },     // sampai 4×6 / 5×5
            { maks_cm2: 60, harga: 4000 },     // sampai 6×9
            { maks_cm2: 160, harga: 6000 },    // sampai 10×15
            { maks_cm2: 630, harga: 15000 },   // sampai A4
        ],
        // biaya = modal per lembar (boleh 0; jika semua terisi, saran kertas memilih yang termurah)
        kertas: [
            { nama: '4R', w: 102, h: 152, biaya: 0, aktif: true },
            { nama: '3R', w: 89, h: 127, biaya: 0, aktif: false },
            { nama: '5R', w: 127, h: 178, biaya: 0, aktif: false },
            { nama: 'A5', w: 148, h: 210, biaya: 0, aktif: false },
            { nama: 'A4', w: 210, h: 297, biaya: 0, aktif: true },
        ],
        jarak: 1,      // mm antar foto
        tepi: 3,       // mm dari pinggir kertas (area yang tidak bisa dicetak printer)
    },
};
