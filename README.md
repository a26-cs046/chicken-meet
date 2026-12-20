# Chicken Meet Order

Aplikasi web pemesanan makanan dan minuman (*Dine-In* & *Take Away*) untuk **Warung Mercon & Chicken Meet** (Tim Capstone Asah 2026 **A26-CS046**) yang terintegrasi dengan pencetakan struk otomatis (*zero-touch auto-printing*) ke *thermal printer* Bluetooth 58 mm langsung dari browser (**Web Bluetooth BLE**) maupun **RawBT**.

---

## Fitur Utama

- **Web Pemesanan Pelanggan (`/`, `/orders`, `/order/:orderId`) — Tanpa Login (Guest Mode):**
  - Katalog **39 menu lengkap** dengan foto, pencarian toleran *typo* (AI Smart Search + fuzzy fallback), serta kategori cepat.
  - Kustomisasi varian **Sambal / Saus** (termasuk *Sambal Mercon* & *Sambal Woku* untuk seri Mercon dan 4 varian saus untuk menu Crispy) serta pilihan **Nasi Putih / Nasi Daun Jeruk** (untuk semua menu nasi & add-on `+ Tambah Nasi`).
  - Alur pemesanan cepat: tombol **`+ Pilih`** langsung masuk keranjang atau **`Pesan Langsung`** dari popup menu, kustomisasi varian langsung di keranjang, dan rekomendasi minuman pendamping.
  - Aturan pembayaran ketat: **Take Away** wajib Nomor WhatsApp & terkunci **QRIS** (tampil QRIS resmi warung + perbesar/simpan QRIS + unggah bukti bayar), **Dine-In** mendukung **QRIS** atau **Bayar di Kasir** (wajib Nomor Meja).
  - Halaman **Pesanan Saya** & pelacakan progress pesanan *real-time* tanpa perlu login.
- **Dashboard Admin (`/admin`) — Cukup 1 HP Warung:**
  - Autentikasi JWT produksi terpisah (`POST /api/v1/auth/login` + auto-refresh token).
  - Kontrol **Printer Bluetooth 1-klik** langsung di `/admin` — struk otomatis keluar tanpa pindah halaman dan tanpa popup konfirmasi, lengkap dengan *auto-reconnect*, *Screen Wake Lock*, serta tombol **Selesai** berukuran besar.
  - Tombol **Buka / Tutup Warung** untuk menonaktifkan pemesanan pelanggan secara langsung (diverifikasi di sisi frontend maupun backend).
  - Pengelolaan ketersediaan stok menu (*Tersedia / Habis*), tombol **Bukti Bayar** untuk memeriksa foto bukti transfer QRIS pelanggan (S3 *presigned URL*), cetak ulang 1-klik, notifikasi suara pesanan baru, dan deteksi anomali *timestamp*.
- **Mode Printer Dedikasi (`/printer-mode`):**
  - Tampilan khusus untuk perangkat printer terpisah, mendukung **Web Bluetooth BLE** (utama), **RawBT WebSocket**, **RawBT Intent**, serta ekspor gambar struk 58 mm PNG siap cetak.
  - Mekanisme *recovery* otomatis untuk *print job* yang tersangkut (`claimedAt`) dan sanitasi perintah ESC/POS anti-injeksi.

---

## Arsitektur Sistem

```text
Pelanggan (Web Vercel) ──► Backend REST API (Express.js + Prisma) ──► Neon PostgreSQL
                                   │
                                   ├──► AI Service (FastAPI: NLP, Recommender, Smart Search)
                                   │
HP Warung (/admin | /printer-mode) ◄── Polling PrintJob (3 dtk)
        │
        └──► ESC/POS 58 mm via Web Bluetooth (BLE) / RawBT ──► Thermal Printer 58 mm
```

> **Aturan Gateway:** Frontend **tidak pernah** memanggil `ai-service` secara langsung. Seluruh permintaan data dan fitur AI melewati Backend REST API (`/api/v1/*`).

---

## Tech Stack

| Modul | Teknologi |
| :--- | :--- |
| **Frontend (`frontend/`)** | React 19, Vite 6, Tailwind CSS v4, Axios, Web Bluetooth API, ESC/POS 58 mm |
| **Backend (`backend/`)** | Express.js, Joi, JWT + bcrypt, Prisma ORM, Neon PostgreSQL |
| **AI Service (`ai-service/`)** | Python 3.11, FastAPI, Google Gemini API (+ Regex Fallback), RapidFuzz, Scikit-learn, Pandas |
| **IoT & Hardware (`iot/`)** | Web Bluetooth BLE (20-byte chunking + auto-reconnect), RawBT fallback, Simulator Order |
| **Data Science (`data-science/`)** | Python, Jupyter Notebook/Google Colab, Google Sheets, Looker Studio, Analisis Order Lead Time & Order Accuracy

## Struktur Repository

```text
chicken-meet/
├── frontend/                   # React + Vite + Tailwind CSS v4 (deploy Vercel)
│   ├── public/images/          # Logo, QRIS resmi, hero banner, & 20 foto menu
│   ├── src/
│   │   ├── components/         # Komponen UI (thermalReceipt, variantBottomSheet, dll.)
│   │   ├── context/            # authContext, orderContext, printerContext (lintas halaman)
│   │   ├── hooks/              # useAutoPrintPoller, useScreenWakeLock, useOrderAlertSound
│   │   ├── pages/
│   │   │   ├── customer/       # /, /orders, /order/:orderId
│   │   │   ├── admin/          # /admin, /admin/login
│   │   │   └── printerMode/    # /printer-mode, /printer-mode/login
│   │   ├── services/           # apiClient, apiMapper, menuService, orderService, printJobService
│   │   └── utils/              # menuCatalog, escPosBuilder, receiptImageExporter, printer/*
│   ├── tests/                  # 26 unit test (node --test)
│   └── vercel.json             # Reverse proxy /api/v1/* & SPA rewrite fallback
├── backend/                    # Express.js + Joi + Prisma ORM + Neon PostgreSQL
│   ├── prisma/                 # schema.prisma & migrasi database
│   ├── src/
│   │   ├── config/             # prisma.js & seed.js (39 menu + akun admin/printer)
│   │   ├── controllers/        # auth, menu, order, admin-order, print-job, store
│   │   ├── middleware/         # JWT authenticate, RBAC authorize, Joi validate
│   │   ├── routes/             # api.js (/api/v1/*)
│   │   ├── services/           # Logika bisnis, kalkulasi harga, recovery print job, klien AI
│   │   └── validators/         # Skema validasi Joi
│   └── tests/                  # Unit & integrasi test (Vitest)
├── ai-service/                 # FastAPI: NLP Order Extraction, Recommender, & Smart Search
│   ├── app/
│   │   ├── prompts/            # System instruction Gemini NLP
│   │   ├── routes/             # /api/v1/extract-note, /recommend, /analyze, /search, /catalog
│   │   ├── schemas/            # Skema Pydantic request/response
│   │   ├── services/           # nlp_extractor.py, ai_engine.py, smart_search.py
│   │   └── utils/              # preprocessing.py & fallback_regex.py
│   ├── data/                   # Dataset referensi menu & transaksi
│   └── tests/                  # Pengujian Pytest endpoint AI
├── iot/                        # Panduan printer Bluetooth 58 mm & simulator uji beban
├── data-science/               # Notebook analisis Order Lead Time & Order Accuracy
└── docs/                       # SRS, daftar endpoint API, desain NLP, & pembagian tugas
```

---

## Ringkasan Endpoint API

Daftar lengkap kontrak request/response tersedia di **[docs/apiEndpoints.md](./docs/apiEndpoints.md)**.

### Backend REST API (`/api/v1`)

| Method & Endpoint | Akses | Fungsi Utama |
| :--- | :--- | :--- |
| `GET /api/v1/` | Publik | Cek status layanan Backend API |
| `GET /api/v1/store/status` | Publik | Cek status buka/tutup warung (`isOpen`) |
| `GET /api/v1/menus` | Publik | Katalog menu aktif beserta harga dan varian |
| `GET /api/v1/menus/search?q={keyword}` | Publik | Pencarian menu toleran *typo* (AI Smart Search + fallback) |
| `POST /api/v1/recommendations` | Publik | Rekomendasi menu pendamping berdasarkan isi keranjang |
| `POST /api/v1/image/proofment` | Publik | Unggah gambar bukti pembayaran QRIS (`multipart/form-data`, field `proof`, maks 5 MB) ke S3 → `objectKey` |
| `POST /api/v1/orders` | Publik | Buat pesanan baru (wajib `Idempotency-Key`), ekstraksi NLP, & buat `PrintJob` (`PENDING`) |
| `GET /api/v1/orders/:orderId` | Publik | Detail pesanan, nomor antrean, & progress pelanggan |
| `GET /api/v1/orders/:orderId/payment-proof` | Admin | Generate *presigned URL* S3 gambar bukti pembayaran QRIS (`fileLocation`) |
| `POST /api/v1/auth/login` | Publik | Login JWT (`admin` / `printer`) |
| `PUT /api/v1/auth/refresh` | Publik | Perbarui `accessToken` dengan `refreshToken` |
| `DELETE /api/v1/auth/logout` | Publik | Cabut sesi (`refreshToken`) |
| `GET /api/v1/admin/orders` | Admin | Daftar pesanan & status cetak *real-time* |
| `PATCH /api/v1/admin/orders/:orderId/status` | Admin | Perbarui status pesanan (`RECEIVED` / `PREPARING` / `COMPLETED` / `CANCELLED`) |
| `PATCH /api/v1/admin/menus/:menuId/availability` | Admin | Toggle stok menu (`isAvailable`) |
| `PATCH /api/v1/admin/store/status` | Admin | Buka / tutup warung (`isOpen`) |
| `GET /api/v1/print-jobs?status=PENDING` | Printer / Admin | Polling antrean cetak + *recovery* job tersangkut |
| `PATCH /api/v1/print-jobs/:printJobId/status` | Printer / Admin | Update status cetak (`PRINTING`, `PRINTED`, `PENDING`, `ERROR`) |
| `POST /api/v1/print-jobs/:printJobId/reprint` | Admin | Picu cetak ulang struk |

### AI Service Internal (`/api/v1`, Khusus Backend)

- `GET /health` — Status layanan & modul aktif AI Service
- `POST /api/v1/extract-note` — Ekstraksi catatan pelanggan (Gemini API + fallback Regex)
- `POST /api/v1/recommend` — Rekomendasi Top-K menu pendamping (Association Rules)
- `POST /api/v1/search` — Smart Search hybrid (RapidFuzz + TF-IDF)
- `POST /api/v1/analyze` — Validasi *Smart Logic* + rekomendasi sekaligus
- `GET /api/v1/catalog` — Katalog referensi & *bestsellers* AI Engine

---

## Menjalankan Proyek Secara Lokal

### Opsi A — Manual per Layanan (Disarankan untuk Pengembangan)
1. **Backend (`backend/`):**
   ```bash
   cd backend
   cp .env.example .env   # Isi DATABASE_URL, ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY, AI_SERVICE_URL
   npm install
   npm run prisma:push
   npm run prisma:generate
   npm run prisma:seed
   npm run start:dev
   ```
2. **Frontend (`frontend/`):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. **AI Service (`ai-service/` — opsional, memakai fallback otomatis jika tidak menyala):**
   ```bash
   docker compose up --build ai-service
   ```

### Opsi B — Docker Compose (Seluruh Layanan)
```bash
cp .env.example .env
docker compose up --build
```
- Pakai PostgreSQL lokal tanpa Neon: `docker compose --profile local-db up --build`
- Buka JupyterLab Data Science (`http://localhost:8888`): `docker compose --profile ds up`

| Layanan | URL Lokal |
| :--- | :--- |
| **Frontend** | `http://localhost:5173` |
| **Backend API** | `http://localhost:4000/api/v1` |
| **AI Service (Swagger)** | `http://127.0.0.1:8000/docs` |

---

## Panduan Deployment Singkat

- **Frontend (Vercel):** Root Directory `frontend`, Build Command `npm run build`, Output `dist`, env `VITE_API_BASE_URL=https://<domain-backend>/api/v1` dan `VITE_USE_BACKEND_API=true`. File [`frontend/vercel.json`](./frontend/vercel.json) juga menyediakan *reverse proxy* `/api/v1/*` dan SPA rewrite fallback.
- **Backend & AI Service:** Siap di-deploy via Docker menggunakan [`backend/Dockerfile`](./backend/Dockerfile) dan [`ai-service/Dockerfile`](./ai-service/Dockerfile) (Railway / Render / Azure Container Apps / Cloud Run). Pastikan `npm run prisma:push` dan `npm run prisma:seed` dijalankan pada database Neon produksi.

---

## Dokumentasi Modul & Referensi

- **[Frontend README](./frontend/README.md)** — Rute, state global, pengujian, & deploy Vercel
- **[Backend README](./backend/README.md)** — Setup Express, Prisma/Neon, seed, & manajemen akun
- **[AI Service README](./ai-service/README.md)** — Arsitektur NLP Gemini/Regex, Recommender, & Smart Search
- **[IoT & Auto-Printing README](./iot/README.md)** — Panduan Web Bluetooth 58 mm, lembar cetak warung, & simulator beban
- **[Data Science README](./data-science/README.md)** — Analisis *Order Lead Time* & *Order Accuracy*
- **[Daftar Endpoint API](./docs/apiEndpoints.md)** — Referensi lengkap seluruh endpoint
- **[SRS Chicken Meet](./docs/SRS_chicken_meet.md)** — Spesifikasi kebutuhan perangkat lunak
- **[Pembagian Tugas Tim (A26-CS046)](./docs/taskDistribution.md)** — Matriks peran & jadwal capstone
