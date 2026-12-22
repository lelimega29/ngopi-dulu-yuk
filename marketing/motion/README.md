# Generator video motion Kopi Pia

Membuat video 9:16 (1080×1920, 30 fps) dari daftar adegan teks.

```bash
# butuh Node.js, Playwright (chromium) dan ffmpeg
node marketing/motion/render.js marketing/motion/v1.json marketing/video/01-gaji-umr.mp4
```

Format adegan (`v1.json`): `dur` detik, `lines` berisi `t` (teks/HTML) dan `c` (gaya:
`hook`, `big`, `mid`, `small`, `num`, `chip`, `step`, `btn`). `count` membuat angka berhitung naik.
`end: true` untuk adegan penutup dengan logo.
