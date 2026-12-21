# AXXA License Online

Server lisensi online untuk aplikasi AXXA (GYM, BREW, VO, TEAM).
Satu kode terikat ke satu HP. Kode bisa dimatikan (revoke) dari panel admin,
bisa diberi masa berlaku, dan ikatan HP bisa dilepas kalau pembeli ganti HP.

## Isi folder

- `server.js` — server Node.js, tanpa dependensi eksternal (tidak perlu `npm install`)
- `public/index.html` — panel admin web
- `data/licenses.json` — database kode (dibuat otomatis saat kode pertama dibuat)

## Menjalankan di komputer sendiri (tes)

```bash
cd axxa-license-online
ADMIN_TOKEN=token-rahasia-yang-kuat node server.js
```

Buka `http://localhost:3000`, masukkan token admin yang sama, buat kode.

## Deploy gratis

### Render (paling mudah)
1. Buat akun gratis di render.com
2. Upload folder ini ke GitHub, lalu di Render pilih **New → Web Service**, hubungkan repo-nya
3. Build Command: kosongkan. Start Command: `node server.js`
4. Di **Environment**, tambah variabel `ADMIN_TOKEN` = token rahasia kuat buatanmu
5. Deploy. Alamat servermu jadi seperti `https://axxa-license.onrender.com`

Catatan: paket gratis Render tidur kalau lama tidak dipakai (bangun lagi ±30 detik
saat aktivasi pertama) dan file database bisa terhapus saat redeploy. Untuk jualan
serius, pakai disk persisten Render berbayar atau VPS.

### Railway
1. Buat akun di railway.app, **New Project → Deploy from GitHub repo**
2. Tambah variabel `ADMIN_TOKEN`
3. Railway otomatis menjalankan `node server.js` (port dari env `PORT`)

### Cloudflare
Server ini Node.js biasa, jadi tidak jalan langsung di Cloudflare Workers.
Pakai Cloudflare hanya untuk domain + HTTPS di depan VPS/Render.

### VPS (kontrol penuh, ±Rp50–100 rb/bulan)
```bash
# di VPS (Ubuntu), install Node.js dulu
git clone <repo-kamu> && cd axxa-license-online
ADMIN_TOKEN=token-rahasia-yang-kuat PORT=3000 node server.js
```
Agar tetap jalan setelah terminal ditutup pakai `pm2`:
```bash
npm install -g pm2
ADMIN_TOKEN=token-rahasia-yang-kuat pm2 start server.js --name axxa-license
```
Pasang Nginx/Caddy di depan untuk HTTPS dengan domainmu.

## ADMIN_TOKEN

Token admin adalah kata sandi panel dan endpoint admin. Buat yang panjang dan acak,
misalnya hasil `openssl rand -hex 24`. Jangan bagikan ke pembeli, jangan tulis di
aplikasi. Ganti token = ganti env `ADMIN_TOKEN` lalu restart server.

## Endpoint

| Method | Endpoint | Keterangan |
|---|---|---|
| POST | `/api/activate` | `{code, app, deviceId}` — aktivasi, mengikat kode ke HP |
| POST | `/api/verify` | `{code, app, deviceId}` — cek lisensi masih sah |
| POST | `/api/admin/codes` | `{app, buyer, days}` — buat kode (header `x-admin-token`) |
| GET | `/api/admin/codes` | Daftar semua kode (header `x-admin-token`) |
| POST | `/api/admin/revoke` | `{code}` — matikan kode |
| POST | `/api/admin/unbind` | `{code}` — lepas ikatan HP (pembeli ganti HP) |

`app` salah satu dari `GYM`, `BREW`, `VO`, `TEAM`. `days` 0/kosong = selamanya.

## Menghubungkan aplikasi

Di aplikasi (contoh AXXA GYM) isi konstanta `LICENSE_SERVER_URL` dengan alamat
servermu, misalnya `https://axxa-license.onrender.com`, lalu build ulang APK.
Kalau konstanta dikosongkan, aplikasi kembali ke lisensi offline checksum.
