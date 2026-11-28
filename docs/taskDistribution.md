# Pembagian Tugas Tim — Proyek Chicken Meet Order

**ID Tim Capstone:** A26-CS046 (Asah 2026 led by Dicoding supported by GoTo)  
**UMKM Mitra:** Warung Mercon & Chicken Meet (Kuliner / F&B)  
**Periode Pengerjaan:** 20 November 2026 – 20 Desember 2026 (4 Minggu)  
**Dokumen Acuan:**
- [Project Plan - A26-CS046 (Google Docs)](https://docs.google.com/document/d/1t0HMZ_BSAendW_wP0zZrYBG5ZQiV0JLTCrVuZ3vDImI/edit)
- [Gantt Chart Proyek Chicken Meet (Google Sheets)](https://docs.google.com/spreadsheets/d/1s3h6UQslhAhpa-GdnQcPk-NyruGLujNsu6pATYHOvKA/edit)

---

## 1. Struktur Tim & Area Kepemilikan Repository

| No | ID Peserta | Nama Lengkap | Divisi / Learning Path | Peran Proyek | Area Kerja Utama di Repo |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | `FS452B6Y0701` | **Haidar Khadafi** | FS — AI Full-Stack Developer | Front-end Developer & Project Manager | `frontend/` (`/`, `/admin`), koordinasi tim |
| 2 | `FS452B6Y0691` | **Gusesa Abida Ghifar** | FS — AI Full-Stack Developer | Back-end Developer | `backend/` (`prisma/`, `src/`, `tests/`) |
| 3 | `FS452B6Y1585` | **Riva Dwi Hartanto** | FS — AI Full-Stack Developer | IoT & Hardware Integration | `frontend/src/pages/printerMode/`, `frontend/src/utils/` (ESC/POS & RawBT) |
| 4 | `AE452B6Y1109` | **Muhammad Azhar Wahyu Wicaksono** | AI — Next-Gen AI Engineer | NLP & Order Extraction Specialist | `ai-service/` (`/nlp/extract`, preprocessing, fallback Regex) |
| 5 | `AE452B6Y1483` | **Rafif Fauzi** | AI — Next-Gen AI Engineer | AI Recommendation & Smart Logic Engineer | `ai-service/` (`/recommend`, `/search` RapidFuzz, evaluasi 2 model) |
| 6 | `DS452B6X1406` | **Nur Jihan Alyra Firdaus** | DS — Data Science Specialist | Data Scientist | `data-science/` (`datasets/`, `notebooks/`, `evaluation/`, `scripts/`) |

---

## 2. Rincian Tugas per Anggota

### 2.1 Haidar Khadafi — Front-end Developer & Project Manager
- **Area Repo:** `frontend/src/pages/customer/`, `frontend/src/pages/admin/`, `frontend/src/components/`, `frontend/src/context/`, `frontend/src/services/`, `frontend/src/styles/`
- **Target Hasil Utama:** Web Pemesanan Pelanggan (`/`) dan Dashboard Admin (`/admin`) berbasis React + Tailwind CSS yang responsif *mobile-first*, dapat diakses publik via ponsel, serta menampilkan penanda visual (*loading*, sukses, gagal) yang jelas.

#### Daftar Tugas Mingguan
- **Minggu 1 (20–26 Nov):**
  - [ ] Merancang UI/UX, *wireframe* low/mid-fidelity, *sitemap*, *user flow*, serta *design system* (palet warna, tipografi, navigasi).
  - [ ] Mengoordinasikan riset kebutuhan pengguna bersama seluruh anggota (Google Forms).
- **Minggu 2 (27 Nov–06 Des):**
  - [ ] Mengembangkan halaman pemesanan pelanggan (`/`): katalog menu & varian, *Smart Search*, keranjang (*cart*), tampilan rekomendasi menu pendamping, dan form *checkout* dengan validasi aturan bisnis (keranjang kosong, nomor WA, metode pembayaran).
  - [ ] Membangun tampilan dasar Dashboard Admin (`/admin`) untuk pemantauan status pesanan *real-time* beserta tombol cetak satu klik & cetak ulang (*reprint*).
- **Minggu 3 (07–13 Des):**
  - [ ] Mengintegrasikan notifikasi/status pesanan, konfirmasi nomor antrean, dan pembaruan status *real-time* di Dashboard Admin.
  - [ ] Mengintegrasikan *frontend* dengan *endpoint* Backend (`/api/v1/menus`, `/search`, `/recommendations`, `/orders`, `/admin/orders`) termasuk pengiriman `Idempotency-Key`.
- **Minggu 4 (14–20 Des):**
  - [ ] Memimpin koordinasi QA internal, UAT langsung di warung, perbaikan UI berdasarkan *feedback* UMKM, serta finalisasi *Manual Guide* & serah terima proyek.

#### Tanggung Jawab Pengujian & Mitigasi Risiko
- **Uji Wajib:** Validasi form *checkout* (nomor WA & aturan pembayaran QRIS/Tunai) serta validasi keranjang kosong (tombol *disabled* / peringatan tanpa mengirim *request* ke server).
- **Mitigasi:** Uji responsivitas di berbagai ukuran layar ponsel; jika ada kendala anggota berhalangan, realokasi tugas sementara sebagai Project Manager.

---

### 2.2 Gusesa Abida Ghifar — Back-end Developer
- **Area Repo:** `backend/prisma/`, `backend/src/` (`config/`, `controllers/`, `middleware/`, `routes/`, `services/`, `utils/`, `validators/`), `backend/tests/`
- **Target Hasil Utama:** REST API Express.js + Joi + Prisma ORM + Neon PostgreSQL sebagai *single gateway* yang menyimpan pesanan, menghitung harga *server-side*, mencegah *double submit*, mengelola antrean cetak (`PrintJob`), serta menjembatani panggilan ke AI Service dengan *graceful fallback*.

#### Daftar Tugas Mingguan
- **Minggu 1 (20–26 Nov):**
  - [ ] Mendesain kontrak REST API (`/api/v1/...`), *endpoint*, *routing*, dan struktur proyek Express.
  - [ ] Menyusun skema database (`Menu`, `Order`, `OrderItem`, `PrintJob`) menggunakan Prisma ORM & Neon PostgreSQL (termasuk penanganan *scale-to-zero* / *cold start*) beserta migrasi awal.
- **Minggu 2 (27 Nov–06 Des):**
  - [ ] Membangun *endpoint* inti katalog, pembuatan pesanan (validasi Joi, kalkulasi *server-side*, `Idempotency-Key`), dan modul antrean cetak (`PrintJob`: `PENDING` → `PRINTING` → `PRINTED` / `ERROR`).
  - [ ] Menerapkan pencatatan *timestamp* (`created_at`, `queued_at`, `printed_at`, `completed_at`) beserta validasi anomali urutan waktu (`is_timestamp_anomaly`).
- **Minggu 3 (07–13 Des):**
  - [ ] Mengintegrasikan alur *end-to-end* web, backend, database, QRIS/*trigger* cetak otomatis, dan penghubung ke `ai-service` (dengan *timeout* singkat & *graceful fallback* jika AI gagal).
  - [ ] Mengamankan rute terbatas (`/api/v1/admin/*` dan `/api/v1/print-jobs/*`) dengan autentikasi token.
- **Minggu 4 (14–20 Des):**
  - [ ] Perbaikan *bug* backend hasil QA/UAT, penguatan validasi data, dan finalisasi *deployment* server stabil.

#### Tanggung Jawab Pengujian & Mitigasi Risiko
- **Uji Wajib:** Penanganan *spam order* / *concurrency* (*double submit* tombol *Checkout* berkali-kali → hanya 1 pesanan tersimpan & 1 `PrintJob` terbuat berkat `Idempotency-Key`).
- **Mitigasi:** Pengujian rutin via Postman Collection; pencatatan log dan penyimpanan sementara agar pesanan tidak hilang saat gangguan API/AI.

---

### 2.3 Riva Dwi Hartanto — IoT & Hardware Integration
- **Area Repo:** `frontend/src/pages/printerMode/`, `frontend/src/utils/` (ESC/POS 58 mm *formatter* & integrasi RawBT), `docs/` (panduan setup printer)
- **Target Hasil Utama:** Halaman `/printer-mode` pada HP Android toko yang menerima antrean cetak dari backend secara otomatis (*zero-touch*) dan mencetak struk fisik 58 mm via **RawBT** dalam waktu **$\le 15$ detik** tanpa cetak ganda.

#### Daftar Tugas Mingguan
- **Minggu 1 (20–26 Nov):**
  - [ ] Riset & persiapan perangkat keras (HP Android toko, aplikasi RawBT, *thermal printer* Bluetooth 58 mm berstandar ESC/POS) serta menyepakati format tata letak struk 32 karakter/baris bersama tim.
- **Minggu 2 (27 Nov–06 Des):**
  - [ ] Membangun halaman Mode Printer (`/printer-mode`) dengan *polling* berkala ke `/api/v1/print-jobs?status=PENDING`, penguncian status `PRINTING`, konversi data ke perintah ESC/POS 58 mm, pengiriman ke RawBT, dan pelaporan status `PRINTED`/`ERROR`.
- **Minggu 3 (07–13 Des):**
  - [ ] Menguji integrasi dengan *thermal printer* asli toko, memvalidasi kecepatan cetak $\le 15$ detik, menangani antrean tanpa duplikasi, dan memastikan HP tetap menyala (*stay awake* + terhubung *charger*).
- **Minggu 4 (14–20 Des):**
  - [ ] Uji ulang stabilitas printer saat UAT di warung, pengujian skenario *error handling* & tombol cetak ulang, serta menyusun bagian panduan koneksi printer pada *Manual Guide* & video tutorial.

#### Tanggung Jawab Pengujian & Mitigasi Risiko
- **Uji Wajib:**
  1. Cetak struk otomatis ($\le 15$ detik, tanpa cetak ganda, pesanan tetap antre saat printer dimatikan dan tercetak saat dinyalakan kembali).
  2. *Error handling* kertas habis/tutup kertas terbuka (status berubah ke `PENDING`/`ERROR`, halaman tidak *hang*, cetak otomatis saat kertas diisi kembali).
- **Mitigasi:** Pengujian hardware sejak awal Minggu 2; menyediakan cadangan tombol cetak satu klik & *reprint* di Dashboard Admin.

---

### 2.4 Muhammad Azhar Wahyu Wicaksono — NLP & Order Extraction Specialist
- **Area Repo:** `ai-service/app/` (`routes/`, `services/`, `prompts/`, `schemas/`, `utils/`), `ai-service/tests/`
- **Target Hasil Utama:** Layanan REST API internal (`POST /nlp/extract` via FastAPI/Flask) yang melakukan *preprocessing* catatan pelanggan (maksimal 100 karakter, abaikan simbol acak) dan mengekstrak teks informal menjadi JSON terstruktur untuk dicetak menonjol di struk dapur.

#### Daftar Tugas Mingguan
- **Minggu 1 (20–26 Nov):**
  - [ ] Merancang *pipeline* NLP ekstraksi catatan pesanan menggunakan Gemini API, skema output JSON (`cleaned_note`, `extracted_tags`, `is_fallback`), serta aturan *fallback* Regex.
- **Minggu 2 (27 Nov–06 Des):**
  - [ ] Mengimplementasikan *preprocessing* teks (pembersihan, *truncate* maksimal 100 karakter, deteksi teks kosong / simbol acak seperti `"???"`) dan membangun *endpoint* `POST /nlp/extract`.
- **Minggu 3 (07–13 Des):**
  - [ ] Mengintegrasikan layanan NLP dengan Backend Express dan menguji respons *timeout* / *graceful fallback* ketika kuota Gemini API habis atau bermasalah.
- **Minggu 4 (14–20 Des):**
  - [ ] Pengujian menyeluruh terhadap berbagai variasi kalimat pesanan informal, penyempurnaan *prompt*/ekstraksi, dan penulisan dokumentasi teknis modul NLP.

#### Tanggung Jawab Pengujian & Mitigasi Risiko
- **Uji Wajib:**
  1. Catatan informal `"ayamnya dipisah, tanpa daun jeruk"` → terekstrak terstruktur & tercetak tebal di struk; catatan kosong/`"???"` → diabaikan aman tanpa *crash*.
  2. Batas karakter catatan $> 500$ karakter → dipotong (*truncate*) maksimal 100 karakter sebelum diekstrak/dicetak.
- **Mitigasi:** Selalu sediakan *fallback* berbasis Regex atau teks asli pelanggan yang sudah dipotong agar tidak pernah memblokir transaksi.

---

### 2.5 Rafif Fauzi — AI Recommendation & Smart Logic Engineer
- **Area Repo:** `ai-service/app/` (`routes/`, `services/`, `prompts/`, `schemas/`, `utils/`), `ai-service/tests/`
- **Target Hasil Utama:** Fitur rekomendasi menu pendamping (`POST /recommend` via Gemini API) dan *Smart Search* toleran *typo* (`GET /search?q=...` via RapidFuzz), dilengkapi **perbandingan 2 model + metrik evaluasi di README**.

#### Daftar Tugas Mingguan
- **Minggu 1 (20–26 Nov):**
  - [x] Merancang pendekatan model rekomendasi menu pendamping, *Smart Logic*, serta metrik evaluasi perbandingan 2 model *(status Gantt Chart: Selesai)*.
- **Minggu 2 (27 Nov–06 Des):**
  - [ ] Mengembangkan *endpoint* `POST /recommend` (Gemini API + aturan *fallback* lokal) dan `GET /search` berbasis **RapidFuzz** untuk pencarian toleran salah ketik.
- **Minggu 3 (07–13 Des):**
  - [ ] Mengintegrasikan *Smart Search* dan *Product Recommendation* ke aplikasi melalui Backend Express.
  - [ ] Melakukan eksperimen perbandingan 2 model/pendekatan dan mendokumentasikan metrik evaluasinya di README.
- **Minggu 4 (14–20 Des):**
  - [ ] Pengujian edge-case rekomendasi & pencarian pintar, evaluasi hasil akhir, dan finalisasi dokumentasi README modul AI.

#### Tanggung Jawab Pengujian & Mitigasi Risiko
- **Uji Wajib:** Tambahkan *"Sayap Mercon"* ke keranjang → muncul rekomendasi minuman; saat keranjang kosong atau item tidak valid → tidak muncul rekomendasi spesifik atau tampil menu umum secara aman tanpa *error*.
- **Mitigasi:** Menyediakan aturan rekomendasi sederhana (*rule-based fallback*) bila panggilan API AI gagal/terkena *rate limit*.

---

### 2.6 Nur Jihan Alyra Firdaus — Data Science Specialist
- **Area Repo:** `data-science/` (`datasets/`, `notebooks/`, `evaluation/`, `scripts/`)
- **Target Hasil Utama:** Dataset *dummy* log pesanan yang bersih (*data wrangling* selesai), jawaban analisis atas efisiensi waktu pemesanan (*Order Lead Time*), keterlambatan pemrosesan, dan akurasi rincian pesanan, serta dashboard/ringkasan evaluasi di Google Sheets / Looker Studio.

#### Daftar Tugas Mingguan
- **Minggu 1 (20–26 Nov):**
  - [ ] Menyusun dataset *dummy* log pesanan berdasarkan *use case* UMKM (menyelaraskan atribut *timestamp* dengan Back-end Developer) dan merancang metrik analisis *Order Lead Time* serta akurasi pesanan.
- **Minggu 2 (27 Nov–06 Des):**
  - [ ] Melakukan pembersihan data (*data cleaning*) dan *data wrangling* pada data *dummy* log pesanan di Google Sheets / `data-science/` sehingga siap dianalisis.
- **Minggu 3 (07–13 Des):**
  - [ ] Menghitung metrik *Order Lead Time*, durasi keterlambatan pemrosesan, dan tingkat akurasi rincian pesanan (perbandingan sebelum vs sesudah sistem).
  - [ ] Menyajikan hasil analisis, kuesioner, dan evaluasi sistem melalui Google Sheets / Looker Studio.
- **Minggu 4 (14–20 Des):**
  - [ ] Finalisasi analisis menggunakan hasil simulasi UAT di warung, dokumentasi metrik & *insight* bisnis, serta melengkapi laporan akhir proyek.

#### Tanggung Jawab Pengujian & Mitigasi Risiko
- **Uji Wajib:** Pencatatan log waktu 3 pesanan beruntun (urutan *timestamp* akurat) dan simulasi *timestamp* tidak logis (waktu selesai lebih awal dari waktu pesan → ditolak atau ditandai `is_timestamp_anomaly = true` / *outlier*).
- **Mitigasi:** Koordinasi rutin dengan Back-end Developer untuk memastikan kesesuaian skema atribut log pesanan.

---

## 3. Tugas Bersama Seluruh Anggota (`ALL`)

| Minggu | Periode | Pekerjaan Bersama | Target Hasil |
| :-: | :--- | :--- | :--- |
| **Minggu 1** | 20–26 Nov | Riset kebutuhan pengguna & alur pemesanan (Google Forms) | Daftar kebutuhan & alur pengguna |
| **Minggu 4** | 14–20 Des | QA internal & UAT simulasi langsung di Warung Mercon & Chicken Meet | Form evaluasi UAT, daftar *bug* di Google Sheets bersama & perbaikan |
| **Minggu 4** | 14–20 Des | Penyusunan *Manual Guide*, video demo/tutorial, dokumentasi akhir, & serah terima | Repo bersih, *Manual Book*, & video demo operasional |

---

## 4. Ringkasan Timeline 4 Minggu (Acuan Gantt Chart)

| No | Minggu | Divisi | Pekerjaan / Jobdesk | Penanggung Jawab | Target Hasil | Status Awal |
| :-: | :-: | :-: | :--- | :--- | :--- | :--- |
| 1 | 1 (20–26 Nov) | FS | Riset kebutuhan pengguna & alur pemesanan (Google Forms) | Seluruh anggota | Daftar kebutuhan & alur pengguna | Proses 25% |
| 2 | 1 (20–26 Nov) | FS | Merancang UI/UX, *wireframe*, *sitemap*, & *user flow* | Haidar Khadafi | *Wireframe* & rancangan antarmuka | Tertunda |
| 3 | 1 (20–26 Nov) | FS | Mendesain REST API, *endpoint*, *routing*, & struktur DB awal | Gusesa Abida Ghifar | Draft REST API & skema database | Tertunda |
| 4 | 1 (20–26 Nov) | AI | Merancang *pipeline* NLP ekstraksi catatan pesanan | Muhammad Azhar W. W. | Rancangan ekstraksi teks terstruktur | Tertunda |
| 5 | 1 (20–26 Nov) | AI | Merancang pendekatan model rekomendasi & *Smart Logic* | Rafif Fauzi | Rancangan rekomendasi & metrik | Selesai |
| 6 | 1 (20–26 Nov) | DS | Menyusun data *dummy* log pesanan & rancangan analisis | Nur Jihan Alyra F. | Dataset *dummy* & metrik analisis | Tertunda |
| 7 | 2 (27 Nov–06 Des) | FS | Mengembangkan halaman pemesanan (menu, *cart*, *checkout*) | Haidar Khadafi | Halaman pemesanan berfungsi | Tertunda |
| 8 | 2 (27 Nov–06 Des) | FS | Membangun backend, simpan pesanan, *endpoint*, & *print queue* | Gusesa Abida Ghifar | API & modul antrean cetak siap | Belum dimulai |
| 9 | 2 (27 Nov–06 Des) | FS | Membangun mode printer di HP toko & integrasi RawBT | Riva Dwi Hartanto | Mode printer menerima pesanan | Belum dimulai |
| 10 | 2 (27 Nov–06 Des) | AI | Implementasi NLP ekstraksi catatan pesanan informal | Muhammad Azhar W. W. | Ekstraksi berjalan via API | Belum dimulai |
| 11 | 2 (27 Nov–06 Des) | AI | Mengembangkan fitur rekomendasi menu & *Smart Logic* | Rafif Fauzi | Rekomendasi menu berjalan | Belum dimulai |
| 12 | 2 (27 Nov–06 Des) | DS | *Data cleaning* & *data wrangling* data *dummy* pesanan | Nur Jihan Alyra F. | Data bersih siap dianalisis | Belum dimulai |
| 13 | 3 (07–13 Des) | FS | Integrasi *end-to-end* web, backend, DB, QRIS, & auto-printing | Gusesa Abida Ghifar | Alur web-to-printer terhubung | Belum dimulai |
| 14 | 3 (07–13 Des) | FS | Uji printer asli, penanganan antrean, & cetak tanpa duplikasi | Riva Dwi Hartanto | Struk cetak otomatis $\le 15$ detik | Belum dimulai |
| 15 | 3 (07–13 Des) | FS | Integrasi notifikasi/status pesanan & dashboard *real-time* | Haidar Khadafi | Status tampil & alur MVP terhubung | Belum dimulai |
| 16 | 3 (07–13 Des) | AI | Integrasi NLP & rekomendasi ke aplikasi + pengujian API | Muhammad Azhar W. W. | Modul NLP terintegrasi | Belum dimulai |
| 17 | 3 (07–13 Des) | AI | Integrasi *Smart Search* & rekomendasi + evaluasi 2 model | Rafif Fauzi | Terintegrasi + metrik di README | Belum dimulai |
| 18 | 3 (07–13 Des) | DS | Menghitung *Order Lead Time*, keterlambatan, & akurasi pesanan | Nur Jihan Alyra F. | Hasil analisis metrik pesanan | Belum dimulai |
| 19 | 3 (07–13 Des) | DS | Menyajikan hasil analisis via Google Sheets / Looker Studio | Nur Jihan Alyra F. | Dashboard/ringkasan evaluasi | Belum dimulai |
| 20 | 4 (14–20 Des) | FS | QA, UAT di warung, perbaikan UI/API, & validasi alur | Seluruh anggota | Hasil QA/UAT & perbaikan | Belum dimulai |
| 21 | 4 (14–20 Des) | FS | Uji ulang integrasi printer, *error handling*, & cetak ulang | Riva Dwi Hartanto | Integrasi printer stabil | Belum dimulai |
| 22 | 4 (14–20 Des) | FS | Perbaikan backend, validasi data, & finalisasi sistem | Gusesa Abida Ghifar | Backend final & stabil | Belum dimulai |
| 23 | 4 (14–20 Des) | AI | Pengujian variasi catatan, perbaikan NLP, & dokumentasi | Muhammad Azhar W. W. | NLP teruji & terdokumentasi | Belum dimulai |
| 24 | 4 (14–20 Des) | AI | Pengujian rekomendasi/*Smart Search* & dokumentasi README | Rafif Fauzi | AI teruji & README lengkap | Belum dimulai |
| 25 | 4 (14–20 Des) | DS | Finalisasi analisis, evaluasi UAT, & laporan metrik/*insight* | Nur Jihan Alyra F. | Laporan evaluasi final | Belum dimulai |
| 26 | 4 (14–20 Des) | ALL | Penyusunan *manual guide*, video demo, & serah terima | Seluruh anggota | Dokumentasi & demo final | Belum dimulai |

---

## 5. Titik Integrasi & Ketergantungan Antar Anggota

Agar pengerjaan paralel tidak saling menghambat, sepakati kontrak berikut sejak awal Minggu 2:

1. **Haidar (FE) ↔ Gusesa (BE):**
   - Struktur JSON `GET /api/v1/menus`, `POST /api/v1/orders` (termasuk header `Idempotency-Key`), `GET /api/v1/orders/:id`, dan `GET /api/v1/admin/orders`.
2. **Riva (IoT/Printer) ↔ Gusesa (BE):**
   - Kontrak polling `GET /api/v1/print-jobs?status=PENDING`, pembaruan `PATCH /api/v1/print-jobs/:id/status`, dan pemicu `POST /api/v1/print-jobs/:id/reprint`.
3. **Azhar & Rafif (AI) ↔ Gusesa (BE):**
   - Kontrak internal `POST /nlp/extract`, `POST /recommend`, dan `GET /search?q=...` beserta batas *timeout* singkat agar Backend segera menjalankan *fallback* bila AI Service sibuk.
4. **Jihan (DS) ↔ Gusesa (BE):**
   - Keseragaman nama kolom log *timestamp* (`created_at`, `queued_at`, `printed_at`, `completed_at`, `is_timestamp_anomaly`) agar format data *dummy* identik dengan ekspor database produksi.

---

## 6. Catatan Penyelarasan Dokumen (Perlu Disepakati Tim)

- **Aturan Pembayaran *Take Away* vs *Dine-In*:**
  - Pada **SRS (FR-05 & AC-03)**: *Take Away* wajib isi nomor WA dan **terkunci hanya QRIS untuk nominal berapapun**; *Dine-In* boleh QRIS atau *Bayar di Kasir* (wajib isi nomor meja).
  - Pada **Project Plan (Rencana Pengujian)**: sempat tercantum simulasi batas maksimal bayar tunai Rp 40.000 (`Rp 45.000` diarahkan wajib QRIS).
  - **Tindak lanjut:** Haidar (FE/PM) dan Gusesa (BE) perlu menyepakati satu aturan final (disarankan mengikuti SRS terbaru) lalu memperbarui skenario uji di Google Sheets QA bersama sebelum implementasi validasi di Minggu 2.
