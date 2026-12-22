# Chicken Meet Order — Backend REST API (`backend/`)

REST API berbasis **Express.js + Joi + Prisma ORM + Neon PostgreSQL** yang berperan sebagai *single gateway* untuk pemesanan, autentikasi JWT, manajemen antrean cetak (`PrintJob`), kontrol buka/tutup warung, dan perantara ke AI Service.

---

## Prasyarat & Konfigurasi `.env`

Salin `.env.example` menjadi `.env` di folder `backend/` dan isi variabel berikut:

```env
DATABASE_URL="postgresql://<user>:<password>@<host>/<db>?sslmode=require&connect_timeout=15"
NODE_ENV=development
BE_HOST=localhost
BE_PORT=4000
ACCESS_TOKEN_KEY="<string-rahasia-panjang>"
REFRESH_TOKEN_KEY="<string-rahasia-panjang>"
AI_SERVICE_URL="http://127.0.0.1:8000"
AI_TIMEOUT_MS=5000
CORS_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
```

---

## Setup Database & Menjalankan Lokal

```bash
npm install
npm run prisma:push        # Sinkronkan tabel ke PostgreSQL (termasuk print_jobs.claimed_at & store_settings)
npm run prisma:generate    # Generate Prisma Client
npm run prisma:seed        # Isi 39 menu + akun awal admin & printer (aman, memakai upsert)
npm run start:dev          # Jalankan server lokal di http://localhost:4000
```

- **Melihat isi database:** jalankan `npx prisma studio` lalu buka `http://localhost:5555`.
- **Menjalankan pengujian:** `npx vitest run`.

---

## Manajemen Akun & Keamanan Password

Password pada tabel `users` disimpan menggunakan hash **bcrypt** (`password_hash`). Jika mengganti password secara manual lewat Prisma Studio / Neon Console, generate hash-nya terlebih dahulu:

```bash
node -e "import('bcrypt').then(async ({default: b}) => console.log(await b.hash('PASSWORD_BARU', 10)))"
```

Tempel hasil hash (`$2b$10$...`) ke kolom `password_hash` pada tabel `users`.

---

## Integrasi AI & Fallback Aman

Backend meneruskan 3 fitur ke `AI_SERVICE_URL` (dengan *timeout* & fallback otomatis sehingga transaksi tidak pernah gagal jika AI Service sedang mati):
- `POST /api/v1/extract-note` — dipanggil saat `POST /api/v1/orders` memiliki catatan (`rawNote`), hasilnya disimpan ke `extractedNoteJson`.
- `POST /api/v1/recommend` — dipanggil melalui `POST /api/v1/recommendations`.
- `POST /api/v1/search` — dipanggil melalui `GET /api/v1/menus/search?q=...` (fallback ke pencarian Prisma).

---

## Penyimpanan Bukti Pembayaran & Deployment

- **Penyimpanan File Bukti Bayar QRIS (S3 + Multer):** `POST /api/v1/image/proofment` mengunggah gambar (field `proof`, maks 5 MB) ke bucket S3 dan mengembalikan `objectKey` untuk disimpan pada `paymentProofName`. Admin dapat melihat gambarnya melalui `GET /api/v1/orders/:orderId/payment-proof` yang menghasilkan *presigned URL* sementara (`fileLocation`).
- **Deployment Container:** [`Dockerfile`](./Dockerfile) sudah menjalankan `npm run prisma:generate` dan `npm run start` dengan `BE_HOST=0.0.0.0`.
- **Referensi Endpoint Lengkap:** Lihat [`../docs/apiEndpoints.md`](../docs/apiEndpoints.md).
