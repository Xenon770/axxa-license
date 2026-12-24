# AXXA License Online — Cloudflare Workers

Server lisensi online AXXA versi Cloudflare Workers. Gratis, **tanpa kartu kredit**,
tidak tidur saat idle (beda dengan Render gratis). Database kode tetap di
Upstash Redis gratis yang sudah dibuat, jadi kode pembeli aman dan persisten.

## Cara deploy (lewat dashboard, tanpa CLI)

1. Daftar/masuk di **dash.cloudflare.com** (gratis, bisa pakai email; tidak minta kartu).
2. Menu kiri: **Workers & Pages** → **Create** → **Create Worker**.
3. Beri nama `axxa-license`, klik **Deploy** (kode contoh bawaan biarin dulu).
4. Klik **Edit code**, hapus semua isi editor, tempel seluruh isi file
   `worker.js` dari paket ini, lalu klik **Deploy**.
5. Buka Worker-nya → **Settings** → **Variables and Secrets** →
   **Add variable**, tambahkan 3 variabel ini lalu **Deploy/Save**:
   - `ADMIN_TOKEN` — kata sandi rahasia buatan sendiri (kunci panel admin,
     jangan bagikan ke siapa pun). Pilih tipe **Secret** kalau ada.
   - `UPSTASH_REDIS_REST_URL` — dari halaman database Upstash (bagian REST API).
   - `UPSTASH_REDIS_REST_TOKEN` — token REST dari Upstash (tipe **Secret**).
6. Alamat servermu bentuknya `https://axxa-license.<namamu>.workers.dev`.
   Buka `https://axxa-license.<namamu>.workers.dev/health` — harus muncul
   `"persistent":true`. Kalau `false`, variabel Upstash belum terisi/typo.
7. Panel admin ada di alamat utama Worker itu (tanpa `/health`): masukkan
   `ADMIN_TOKEN` untuk membuat kode, melihat daftar pembeli, mematikan kode,
   dan melepas ikatan HP.

## Catatan

- Paket gratis Workers: 100.000 request/hari — jauh lebih dari cukup untuk lisensi.
- Satu kode terkunci ke satu HP; HP lain ditolak. Kode bisa dimatikan (revoke)
  dan ikatan HP bisa dilepas (unbind) dari panel admin.
- Jangan pernah mengirim `ADMIN_TOKEN` atau token Upstash lewat chat; tempel
  langsung di dashboard Cloudflare.
- Setelah alamat Worker jadi, alamat itu diisi ke aplikasi AXXA (GYM/Brew)
  lalu APK di-rebuild agar aktivasi online jalan.
