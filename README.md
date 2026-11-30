# Chicken Meet Order

Aplikasi web pemesanan makanan dan minuman (*Dine-In* & *Take Away*) berbasis tautan/QR Code yang terintegrasi dengan sistem pencetakan struk otomatis (*zero-touch auto-printing*) ke *thermal printer* Bluetooth 58 mm melalui **RawBT**.

---

## Ringkasan Arsitektur

Sistem menerapkan arsitektur terpisah (*decoupled architecture*) dengan empat komponen utama:

1. **Frontend Web App (`frontend/`)** — Antarmuka *mobile-first* dengan tiga area routing:
   - `/` : Web pemesanan pelanggan (*guest mode* tanpa login)
   - `/admin` : Dashboard pemantauan pesanan *real-time*, cetak satu klik, & cetak ulang (*reprint*)
   - `/printer-mode` : Halaman khusus HP Android toko untuk *auto-polling* antrean cetak dan mengirim perintah ESC/POS 58 mm ke **RawBT**
2. **Backend REST API (`backend/`)** — Gerbang tunggal (*single gateway*) untuk seluruh komunikasi data, validasi input, kalkulasi harga *server-side*, mekanisme anti *double-submit* (`Idempotency-Key`), manajemen antrean cetak (`PrintJob`), pencatatan *timestamp*, serta perantara ke AI Service.
3. **AI Service (`ai-service/`)** — Layanan internal terisolasi untuk ekstraksi catatan pesanan tidak terstruktur (NLP), rekomendasi menu pendamping, dan *Smart Search* toleran *typo*.
4. **Data Science (`data-science/`)** — Ruang kerja analisis data: penyusunan kuesioner Google Form untuk memvalidasi kebutuhan sistem pemesanan web dari sisi pelanggan dan UMKM, penyusunan *dataset* simulasi log pesanan, *data cleaning*, perhitungan **Order Lead Time** dan **Order Accuracy**, validasi hasil dengan kunci skenario, serta *dashboard* evaluasi di Looker Studio.

> **Catatan Arsitektur:** Frontend **tidak diperbolehkan** memanggil `ai-service` secara langsung. Seluruh permintaan harus melewati Backend REST API (`/api/v1/...`).

---

## Tech Stack

| Modul | Teknologi |
| :--- | :--- |
| **Frontend** | React, Tailwind CSS, ESC/POS 58 mm + RawBT |
| **Backend** | Express.js, Joi (validasi skema), Prisma ORM, Neon PostgreSQL |
| **AI Service** | Python (FastAPI / Flask), Gemini API, RapidFuzz |
| **Data Science** | Python, Jupyter Notebook, Evaluasi Prompt & Anomali Timestamp |
| **Perangkat Cetak** | HP Android (`/printer-mode`), Aplikasi RawBT, Thermal Printer Bluetooth 58 mm |

---

## Struktur Repository

```text
chicken-meet/
├── frontend/                   # React + Tailwind CSS (/, /admin, /printer-mode)
│   ├── public/
│   └── src/
│       ├── assets/             # Gambar, ikon, dan aset statis
│       ├── components/         # Komponen UI reusable
│       ├── context/            # State global (mis. keranjang belanja)
│       ├── hooks/              # Custom React hooks
│       ├── pages/
│       │   ├── customer/       # Halaman pemesanan pelanggan (/)
│       │   ├── admin/          # Halaman Dashboard Admin (/admin)
│       │   └── printerMode/    # Halaman auto-printing (/printer-mode)
│       ├── services/           # Klien HTTP ke Backend REST API (/api/v1)
│       ├── styles/             # Konfigurasi dan entry CSS Tailwind
│       └── utils/              # Helper format rupiah, waktu, & ESC/POS builder
├── backend/                    # Express.js + Joi + Prisma ORM + Neon PostgreSQL
│   ├── prisma/                 # Skema database Prisma, migrasi, & seed menu
│   ├── src/
│   │   ├── config/             # Konfigurasi env & koneksi database (handling cold-start Neon)
│   │   ├── controllers/        # Handler request/response tiap endpoint
│   │   ├── middleware/         # Autentikasi admin/printer, validasi, & error handler
│   │   ├── routes/             # Definisi rute /api/v1/*
│   │   ├── services/           # Logika bisnis, kalkulasi harga, print queue, & klien AI
│   │   ├── utils/              # Pembersihan catatan (maks 100 char) & fallback Regex
│   │   └── validators/         # Skema validasi Joi
│   └── tests/                  # Pengujian unit & integrasi API
├── ai-service/                 # Python FastAPI/Flask + Gemini API + RapidFuzz
│   ├── app/
│   │   ├── prompts/            # Template prompt terstruktur untuk Gemini API
│   │   ├── routes/             # Endpoint internal (/nlp/extract, /recommend, /search)
│   │   ├── schemas/            # Skema validasi request/response
│   │   ├── services/           # Logika NLP, rekomendasi, & fuzzy search
│   │   └── utils/              # Preprocessing teks & fallback lokal
│   └── tests/                  # Pengujian endpoint & skenario fallback AI
├── data-science/               # Ruang kerja eksperimen & evaluasi tim Data Science
│   ├── datasets/               # Sampel catatan pelanggan, katalog uji, & data timestamp
│   ├── notebooks/              # Eksperimen prompt Gemini & tuning threshold RapidFuzz
│   ├── evaluation/             # Pengujian akurasi NLP, rekomendasi, & latensi <= 15 detik
│   └── scripts/                # Skrip utilitas pemrosesan & analisis data
└── docs/                       # Dokumen SRS, ERD, kontrak API, & panduan setup RawBT
```

---

## Ringkasan Kontrak API

### 1. Backend REST API (`/api/v1`)

| Method & Endpoint | Akses | Fungsi Utama |
| :--- | :--- | :--- |
| `GET /api/v1/menus` | Publik | Daftar katalog menu aktif beserta varian dan harga |
| `GET /api/v1/menus/search?q={keyword}` | Publik | *Smart Search* toleran *typo* (meneruskan ke AI Service) |
| `POST /api/v1/recommendations` | Publik | Rekomendasi menu pendamping berdasarkan isi keranjang |
| `POST /api/v1/orders` | Publik | Membuat pesanan baru (wajib *header* `Idempotency-Key`), simpan `Order` + `OrderItem` + `PrintJob` (`PENDING`) |
| `GET /api/v1/orders/:id` | Publik | Detail konfirmasi, nomor antrean, dan status pesanan pelanggan |
| `GET /api/v1/admin/orders` | Terbatas | Daftar pesanan & status cetak *real-time* untuk Dashboard Admin |
| `PATCH /api/v1/admin/orders/:id/status` | Terbatas | Pembaruan status pesanan (`COMPLETED`, dll.) + validasi logis `completed_at` |
| `GET /api/v1/print-jobs?status=PENDING` | Terbatas | Antrean cetak yang di-*polling* berkala oleh `/printer-mode` |
| `PATCH /api/v1/print-jobs/:id/status` | Terbatas | Pembaruan status cetak (`PRINTING`, `PRINTED`, `ERROR`), `retry_count`, dan `error_message` |
| `POST /api/v1/print-jobs/:id/reprint` | Terbatas | Pemicu cetak ulang dari Dashboard Admin |

### 2. Endpoint Internal AI Service (Khusus Backend)

- `POST /nlp/extract` — Ekstraksi catatan pelanggan menjadi tag terstruktur (maksimal 100 karakter; abaikan simbol acak seperti `"???"`)
- `POST /recommend` — Rekomendasi menu pendamping berdasarkan daftar `menu_id` di keranjang
- `GET /search?q={keyword}` — Pencocokan nama menu menggunakan **RapidFuzz**

---

## Aturan Bisnis & Keandalan Kunci

- **Take Away:** Wajib mengisi Nomor WhatsApp dan metode pembayaran terkunci hanya **QRIS** (opsi tunai / *Bayar di Kasir* tidak tersedia).
- **Dine-In:** Mendukung **QRIS** atau **Bayar di Kasir** (jika *Bayar di Kasir*, wajib mengisi Nomor Meja).
- **Keranjang Kosong:** Tombol *Checkout* dinonaktifkan atau menampilkan peringatan tanpa mengirim *request* ke server.
- **Anti Duplikasi Pesanan:** Wajib memakai `Idempotency-Key` unik per sesi *checkout* agar klik berulang hanya menghasilkan 1 pesanan dan 1 struk.
- **Graceful Fallback AI:** Jika AI Service atau Gemini API *timeout* / *error*, Backend tetap memproses dan mencetak pesanan menggunakan fallback Regex atau teks asli pelanggan (maksimal 100 karakter).
- **Validasi Timestamp:** Menolak atau menandai anomali (`is_timestamp_anomaly = true`) apabila `completed_at < created_at` atau `printed_at < queued_at`.
- **Target Performa:** Total waktu sejak pelanggan menekan **Kirim Pesanan** hingga struk fisik tercetak $\le 15$ detik.

---

## Menjalankan Proyek dengan Docker Compose

Setelah masing-masing tim mengisi manifest dependensi (`frontend/package.json`, `backend/package.json`, dan `ai-service/requirements.txt`), seluruh layanan dapat dijalankan sekaligus dengan Docker Compose:

1. Salin file `.env.example` menjadi `.env` di root repository lalu isi kredensial (`DATABASE_URL` Neon dan `GEMINI_API_KEY`):
   ```bash
   cp .env.example .env
   ```
2. Jalankan seluruh layanan utama (`frontend`, `backend`, `ai-service`):
   ```bash
   docker compose up --build
   ```
3. **Opsi tambahan (Profiles):**
   - Pakai PostgreSQL lokal (tanpa Neon):
     ```bash
     docker compose --profile local-db up --build
     ```
   - Jalankan JupyterLab untuk tim Data Science (`http://localhost:8888`):
     ```bash
     docker compose --profile ds up
     ```

| Layanan | URL Lokal | Keterangan |
| :--- | :--- | :--- |
| **Frontend** | `http://localhost:5173` | React + Tailwind CSS (`/`, `/admin`, `/printer-mode`) |
| **Backend API** | `http://localhost:4000` | Express.js + Prisma ORM (`/api/v1/*`) |
| **AI Service** | `http://127.0.0.1:8000` | Python FastAPI/Flask (diakses Backend via `http://ai-service:8000`) |
| **JupyterLab (`ds`)** | `http://localhost:8888` | Opsional untuk eksperimen tim Data Science |

---

## Konvensi Pengembangan Tim

1. **Penamaan Kode:** Gunakan gaya `camelCase` untuk variabel, fungsi, properti, dan file modul kode.
2. **Branching Git:**
   - `main` — kode stabil siap rilis/demo
   - `develop` — integrasi fitur tim
   - `feat/<area>-<namaFitur>` — cabang fitur per tim (contoh: `feat/frontend-checkoutForm`, `feat/backend-printQueue`, `feat/ai-noteExtractor`, `feat/ds-promptEvaluation`)
3. **Environment Variables:** Jangan pernah meng-commit file `.env` atau *API key* (Neon `DATABASE_URL`, `GEMINI_API_KEY`, token admin). Selalu sediakan template `.env.example` di masing-masing modul.
4. **Hapus `.gitkeep` saat mulai mengisi folder:** File `.gitkeep` hanya berfungsi agar folder kosong terlacak Git dan bisa dihapus begitu ada file kode di folder terkait.

---

## Referensi Dokumen

- [Pembagian Tugas & Jadwal Tim (A26-CS046)](./docs/taskDistribution.md)
- Simpan dan perbarui dokumen spesifikasi teknis lainnya (SRS, skema ERD, kontrak JSON lengkap, dan panduan konfigurasi RawBT) di dalam folder [`docs/`](./docs).
