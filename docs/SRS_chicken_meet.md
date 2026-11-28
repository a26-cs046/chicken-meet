# Software Requirements Specification (SRS)
## Chicken Meet Order — Web Pemesanan dengan Zero-Touch Auto-Printing

**Versi:** 1.0  
**Target Sistem:** Aplikasi Web Pemesanan (Customer, Admin Dashboard, & Mode Printer)  
**Domain:** Kuliner / F&B (*Dine-In* & *Take Away*)

---

## 1. Pendahuluan

### 1.1 Tujuan Dokumen
Dokumen ini berfungsi sebagai pedoman teknis utama dalam perancangan, pengembangan, integrasi, dan pengujian aplikasi web **Chicken Meet Order**. Spesifikasi ini mencakup arsitektur sistem, kebutuhan fungsional, kebutuhan non-fungsional, kontrak antarmuka API, skema basis data inti, format cetak struk, serta kriteria penerimaan (*acceptance criteria*).

### 1.2 Ringkasan Produk
**Chicken Meet Order** adalah aplikasi web pemesanan makanan dan minuman berbasis tautan/QR Code yang terintegrasi dengan sistem pencetakan struk otomatis (*zero-touch auto-printing*). Aplikasi ini dirancang untuk menghilangkan proses penerusan pesanan secara manual via pesan instan dengan mengalirkan data pesanan pelanggan secara langsung dari browser ke *thermal printer* di area dapur/kasir.

### 1.3 Ruang Lingkup Sistem

#### Dalam Cakupan (*In-Scope*)
* **Web Pemesanan Pelanggan (`/`):** Antarmuka *mobile-first* tanpa login (*guest mode*) yang mencakup katalog menu, pilihan varian, *Smart Search*, manajemen keranjang, rekomendasi menu pendamping, formulir *checkout* dengan validasi aturan bisnis, serta layar konfirmasi nomor antrean.
* **Backend REST API & Database:** Gerbang tunggal (*single gateway*) untuk validasi input, kalkulasi harga *server-side*, mekanisme anti duplikasi pesanan (*idempotency*), pencatatan *timestamp* log pesanan, dan manajemen antrean cetak (*print queue*).
* **AI Service Terisolasi:** Layanan terpisah untuk ekstraksi catatan pesanan tidak terstruktur (NLP), rekomendasi menu pendamping, dan pencarian menu toleran kesalahan ketik (*fuzzy search*), lengkap dengan mekanisme *graceful fallback*.
* **Mode Printer (`/printer-mode`):** Halaman khusus pada perangkat Android toko yang memantau antrean cetak secara otomatis, merender data ke format ESC/POS 58 mm, dan mencetak struk fisik melalui aplikasi **RawBT** ke *thermal printer* Bluetooth.
* **Dashboard Admin (`/admin`):** Antarmuka pemantauan status pesanan secara *real-time* yang dilengkapi tombol cetak manual satu klik dan cetak ulang (*reprint*).

#### Di Luar Cakupan (*Out-of-Scope*)
* Aplikasi *mobile native* (Android/iOS di Play Store/App Store).
* Integrasi *payment gateway* otomatis (pembayaran menggunakan QRIS statis/unggah bukti bayar atau tunai di kasir sesuai aturan layanan).
* Registrasi dan autentikasi akun pelanggan.
* Manajemen stok bahan baku, inventaris, dan pembukuan keuangan internal.
* Integrasi kurir atau layanan pengiriman pihak ketiga.

---

## 2. Deskripsi Umum & Arsitektur Sistem

### 2.1 Arsitektur Tingkat Tinggi
Sistem menerapkan arsitektur terpisah (*decoupled architecture*) yang terdiri dari empat komponen utama:

1. **Frontend Web App (React + CSS Framework Modern):**
   Menyediakan tiga area *routing*: Web Pelanggan (`/`), Dashboard Admin (`/admin`), dan Mode Printer (`/printer-mode`). Seluruh komunikasi data dilakukan melalui Backend REST API (Frontend tidak diperbolehkan memanggil AI Service secara langsung).
2. **Backend REST API (Express.js + Joi + Prisma ORM + Neon PostgreSQL):**
   Mengelola seluruh logika bisnis, validasi skema, penyimpanan data persisten, manajemen `PrintJob`, serta menjadi perantara pemanggilan AI Service.
3. **AI Service (Python FastAPI/Flask + Gemini API + RapidFuzz):**
   Menangani pemrosesan NLP ekstraksi catatan, pembangkitan rekomendasi menu, dan pencocokan pencarian pintar.
4. **Perangkat Auto-Printing Toko (HP Android + RawBT + Thermal Printer Bluetooth 58 mm):**
   Menjalankan halaman `/printer-mode` untuk melakukan *polling* antrean cetak berstatus `PENDING` dan mengeksekusi perintah cetak ESC/POS tanpa sentuhan manual.

### 2.2 Peran & Hak Akses Pengguna

| Peran | Akses Area | Aktivitas Utama |
| :--- | :--- | :--- |
| **Pelanggan (*Guest*)** | Publik (`/`) | Membuka tautan/QR, mencari & memilih menu beserta varian, melihat rekomendasi, mengisi form *checkout*, dan melihat konfirmasi nomor antrean. |
| **Staf Dapur / Kasir** | Terbatas (`/printer-mode`, `/admin`) | Menerima struk fisik yang tercetak otomatis untuk menyiapkan pesanan, serta melakukan cetak ulang bila terjadi kendala printer/kertas. |
| **Admin / Pemilik** | Terbatas (`/admin`) | Memantau seluruh pesanan masuk dan status cetaknya (`PENDING`, `PRINTING`, `PRINTED`, `ERROR`, `COMPLETED`) serta memicu cetak manual satu klik. |

### 2.3 Alur Kerja Utama (*End-to-End Flow*)
1. Pelanggan membuka aplikasi web di ponsel melalui QR Code atau tautan.
2. Pelanggan menelusuri katalog atau menggunakan *Smart Search*, memilih varian (misal: saus *spicy*, *sambal matah*, *sambal mercon*, atau tambahan *nasi daun jeruk*), lalu memasukkan item ke keranjang.
3. Saat meninjau keranjang sebelum *checkout*, sistem menampilkan rekomendasi menu pendamping.
4. Pelanggan memilih tipe pesanan (*Dine-In* atau *Take Away*), mengisi data formulir dan catatan khusus (opsional), lalu menekan **Kirim Pesanan**.
5. Backend memvalidasi skema payload, mengecek `Idempotency-Key`, menghitung ulang total harga di sisi server, meneruskan catatan ke AI Service untuk diekstrak, menyimpan transaksi ke PostgreSQL, dan membuat entri `PrintJob` berstatus `PENDING`.
6. Frontend menampilkan layar konfirmasi beserta nomor antrean kepada pelanggan.
7. Perangkat Android pada `/printer-mode` mengambil `PrintJob` berstatus `PENDING`, mengonversinya menjadi format ESC/POS 58 mm, mencetak struk melalui RawBT, lalu memperbarui status `PrintJob` menjadi `PRINTED`.

### 2.4 Asumsi & Batasan Teknis
* **Data Katalog:** Berbasis daftar produk kuliner (ceker mercon, sayap mercon, bakso mercon, ceker tanpa tulang mercon, *chicken wings*, *chicken pop*, kulit crispy, pilihan saus, nasi daun jeruk, dan minuman) menggunakan data harga yang dikonfigurasi pada basis data.
* **Perangkat Toko:** HP Android yang menjalankan `/printer-mode` diasumsikan layar tetap menyala (*stay awake*), terhubung ke daya (*charger*), memiliki koneksi internet, terpasang RawBT, dan terhubung Bluetooth ke *thermal printer* 58 mm.
* **Infrastruktur *Free Tier*:**
  * **Neon PostgreSQL** menerapkan *scale-to-zero* (nonaktif otomatis setelah 5 menit tanpa aktivitas), sehingga *backend* harus menangani *cold start* koneksi secara aman.
  * **Cloudflare Workers** memiliki batas eksekusi 10 ms CPU dan runtime non-Node standar; untuk layanan Express + Prisma yang stabil, gunakan *deployment* Node.js penuh (seperti Render atau VPS) untuk *backend*, dan hosting statis/edge (seperti Cloudflare Pages/Netlify) untuk *frontend*.
  * **Gemini API** memiliki batas kuota *free tier*, sehingga sistem wajib menerapkan *timeout* singkat dan mekanisme *fallback* agar transaksi tidak pernah terblokir oleh gangguan AI.

---

## 3. Kebutuhan Fungsional (*Functional Requirements*)

### 3.1 Modul Frontend Pelanggan (`/`)
* **FR-01 Katalog Menu & Varian:** Menampilkan daftar menu aktif berdasarkan kategori, harga, status ketersediaan, serta opsi varian (saus dan tambahan nasi).
* **FR-02 Smart Search Menu:** Menyediakan kolom pencarian yang mampu mentoleransi kesalahan pengetikan (*typo*) dengan memanggil endpoint pencarian *fuzzy* di *backend*.
* **FR-03 Manajemen Keranjang Belanja:** Mendukung aksi tambah, ubah kuantitas, hapus item, dan kalkulasi subtotal *real-time*. Jika keranjang kosong, tombol *Checkout* wajib dinonaktifkan (*disabled*) atau menampilkan pesan `"Keranjang masih kosong, silakan pilih menu terlebih dahulu"` tanpa mengirimkan *request* ke server.
* **FR-04 Rekomendasi Menu Pendamping:** Menampilkan saran menu pendamping (misal: minuman saat pelanggan menambahkan makanan utama seperti Sayap Mercon) ketika pelanggan melihat keranjang sebelum *checkout*. Jika keranjang kosong atau item tidak valid, sistem tidak menampilkan rekomendasi khusus atau menampilkan menu umum secara aman.
* **FR-05 Formulir Checkout & Validasi Aturan Bisnis:**
  * Wajib mengisi **Nama Pemesan** dan memilih **Tipe Pesanan** (`DINE_IN` atau `TAKE_AWAY`).
  * **Aturan *Take Away*:**
    * **Wajib mengisi Nomor WhatsApp** (jika kosong, *submit* ditolak dengan pesan peringatan jelas).
    * **Metode pembayaran terkunci hanya pada QRIS** untuk nominal berapapun (opsi *"Bayar di Kasir"* / tunai tidak ditampilkan/tidak tersedia).
  * **Aturan *Dine-In*:**
    * Dapat memilih **QRIS** atau **Bayar di Kasir**.
    * Jika memilih **Bayar di Kasir**, pelanggan **wajib mengisi Nomor Meja**.
  * Menyediakan kolom **Catatan Khusus** (*special request*) opsional dengan indikator batas karakter.
* **FR-06 Umpan Balik Visual & Layar Konfirmasi:** Menampilkan *loading state* saat transaksi dikirim (dan menonaktifkan tombol *submit* sementara), pesan galat yang informatif saat gagal, serta halaman konfirmasi berisi rincian pesanan, status, dan **Nomor Antrean** setelah transaksi sukses.

### 3.2 Modul Backend, Validasi, & Antrean Cetak
* **FR-07 Validasi Skema & Kalkulasi Server-Side:** Memvalidasi seluruh input menggunakan *schema validation* (**Joi**), memverifikasi eksistensi dan ketersediaan menu di database, serta menghitung ulang subtotal dan `total_price` sepenuhnya di sisi server.
* **FR-08 Idempotency (Anti Double-Submit):** Endpoint pembuatan pesanan mewajibkan *header* `Idempotency-Key` unik yang dibangkitkan *client* per sesi *checkout*. Permintaan berulang dengan `Idempotency-Key` yang sama harus mengembalikan respons pesanan yang sudah terbentuk tanpa membuat *record* pesanan atau `PrintJob` baru.
* **FR-09 Manajemen Antrean Cetak (*Print Queue*):** Setiap pesanan valid otomatis membuat tepat 1 entri `PrintJob` berstatus `PENDING` dalam satu transaksi database (*atomic transaction*). Status `PrintJob` mengikuti siklus `PENDING` -> `PRINTING` -> `PRINTED` (atau `ERROR`). Status hanya berubah menjadi `PRINTED` setelah `/printer-mode` mengirimkan konfirmasi sukses.
* **FR-10 Pencatatan Timestamp & Validasi Anomali:** Merekam penanda waktu pada tiap tahap (`created_at`, `queued_at`, `printed_at`, `completed_at`). Sistem wajib memvalidasi urutan logis waktu (misalnya menolak atau menandai sebagai *outlier* jika `completed_at` lebih awal dari `created_at` atau `printed_at` lebih awal dari `queued_at`).

### 3.3 Modul AI Service (Internal API)
* **FR-11 Preprocessing & Pembatasan Teks Catatan:** Sebelum dikirim ke model NLP, teks catatan dibersihkan dan dipotong (*truncate*) menjadi maksimal **100 karakter** apabila melebihi batas (termasuk input panjang lebih dari 500 karakter) agar struk tidak boros kertas. Catatan kosong atau hanya berisi simbol acak tidak bermakna (misal `"???"`) harus diabaikan tanpa menyebabkan *error*.
* **FR-12 Ekstraksi Catatan Pesanan (NLP):** Mengonversi teks catatan informal (contoh: *"ayamnya dipisah, tanpa daun jeruk"*) menjadi objek JSON terstruktur agar dapat dicetak secara menonjol pada struk dapur.
* **FR-13 Rekomendasi Menu & Smart Search:** Menyediakan rekomendasi menu pendamping menggunakan Gemini API (dengan *prompt* terstruktur) dan pencarian nama menu menggunakan **RapidFuzz**.
* **FR-14 Graceful Fallback AI:** Apabila AI Service atau Gemini API mengalami *timeout*, *rate limit*, atau *error*, Backend wajib tetap menyimpan dan mencetak pesanan menggunakan data pesanan terstruktur serta menjalankan *fallback* berbasis Regex atau mencetak teks catatan asli pelanggan apa adanya.

### 3.4 Modul Auto-Printing & Dashboard Admin
* **FR-15 Zero-Touch Auto-Printing (`/printer-mode`):** Melakukan *polling* berkala (misal setiap 2–3 detik) terhadap endpoint antrean `PENDING`, mengunci tugas ke status `PRINTING` untuk mencegah cetak ganda, memformat struk menjadi perintah ESC/POS 58 mm, mengirimkannya ke aplikasi **RawBT**, dan melaporkan status `PRINTED` ke *backend*.
* **FR-16 Penanganan Error Printer:** Jika printer mati, Bluetooth terputus, atau tutup kertas terbuka/habis, `/printer-mode` melaporkan status `ERROR`/`PENDING` beserta `error_message` ke *backend* tanpa membuat halaman *hang*. Antrean akan dicoba cetak kembali saat kondisi pulih.
* **FR-17 Dashboard Admin (`/admin`):** Menampilkan daftar pesanan masuk dan status cetaknya secara *real-time*, dilengkapi filter status, tombol **Cetak Satu Klik** (untuk pesanan `PENDING`/`ERROR`), tombol **Cetak Ulang (*Reprint*)**, serta tombol pembaruan status selesai (`COMPLETED`).

---

## 4. Kebutuhan Non-Fungsional (*Non-Functional Requirements*)

| ID | Kategori | Spesifikasi Target |
| :--- | :--- | :--- |
| **NFR-01** | **Performa** | Total waktu dari pelanggan menekan **Kirim Pesanan** hingga struk fisik selesai tercetak di *thermal printer* harus $\le 15$ detik pada koneksi internet normal. |
| **NFR-02** | **Keandalan** | Menjamin *zero duplicate print* (tidak ada cetak ganda untuk satu transaksi) dan *zero order loss* (pesanan tetap tersimpan aman di antrean saat printer mati atau AI Service gagal). |
| **NFR-03** | **Usabilitas** | Desain *mobile-first* yang responsif untuk layar ponsel pelanggan, dapat digunakan tanpa login, dan tata letak struk fisik 58 mm mudah dibaca cepat oleh staf dapur. |
| **NFR-04** | **Keamanan** | Seluruh komunikasi web dan API wajib menggunakan protokol **HTTPS**. Rute `/admin`, `/printer-mode`, dan endpoint administratif dilindungi autentikasi/token akses terbatas. Tidak menyimpan data sensitif pelanggan. |
| **NFR-05** | **Kompatibilitas** | Web pelanggan berjalan optimal di Chrome/Safari seluler modern. `/printer-mode` kompatibel dengan browser Android + RawBT + *thermal printer* Bluetooth 58 mm berstandar ESC/POS. |
| **NFR-06** | **Maintainability** | Kode dikelola secara modular (*decoupled*) dengan penomoran versi REST API (`/api/v1/...`), validasi skema terpusat, dan konfigurasi sensitif dipisahkan melalui *environment variables* (`.env`). |

---

## 5. Spesifikasi Teknis

### 5.1 Kontrak Endpoint REST API (`/api/v1`)

| Method & Endpoint | Akses | Deskripsi |
| :--- | :--- | :--- |
| `GET /api/v1/menus` | Publik | Mengambil daftar katalog menu aktif beserta opsi varian dan harga. |
| `GET /api/v1/menus/search?q={keyword}` | Publik | Meneruskan kata kunci pencarian ke AI Service (RapidFuzz) dan mengembalikan daftar menu relevan. |
| `POST /api/v1/recommendations` | Publik | Mengirim daftar `menu_id` di keranjang ke AI Service untuk mendapatkan rekomendasi menu pendamping. |
| `POST /api/v1/orders` | Publik | Membuat pesanan baru (wajib *header* `Idempotency-Key`), validasi Joi, kalkulasi harga server-side, ekstraksi NLP, simpan `Order` + `OrderItem` + `PrintJob` (`PENDING`). |
| `GET /api/v1/orders/:id` | Publik | Mengambil detail konfirmasi, nomor antrean, dan status pesanan untuk layar pelanggan. |
| `GET /api/v1/admin/orders` | Terbatas | Mengambil daftar seluruh pesanan beserta status `PrintJob` dan *timestamp* untuk Dashboard Admin. |
| `PATCH /api/v1/admin/orders/:id/status` | Terbatas | Memperbarui status pesanan (misal: `COMPLETED`) beserta validasi logis `completed_at`. |
| `GET /api/v1/print-jobs?status=PENDING` | Terbatas | Diambil berkala oleh `/printer-mode` untuk mendapatkan antrean cetak baru. |
| `PATCH /api/v1/print-jobs/:id/status` | Terbatas | Memperbarui status cetak (`PRINTING`, `PRINTED`, `ERROR`), `retry_count`, `error_message`, dan `printed_at`. |
| `POST /api/v1/print-jobs/:id/reprint` | Terbatas | Mengembalikan status tugas cetak ke `PENDING` (atau membuat job cetak ulang) dari Dashboard Admin. |

### 5.2 Kontrak Endpoint Internal AI Service
Endpoint berikut hanya diakses oleh Backend Express (tidak diekspos ke Frontend):

* `POST /nlp/extract`
  * **Input:** `{ "raw_note": "ayamnya dipisah, tanpa daun jeruk" }`
  * **Output:** `{ "cleaned_note": "...", "extracted_tags": ["Pisah ayam", "Tanpa daun jeruk"], "is_fallback": false }`
* `POST /recommend`
  * **Input:** `{ "cart_menu_ids": ["menu_01"] }`
  * **Output:** `{ "recommended_menu_ids": ["menu_09", "menu_10"], "reason": "Cocok dengan menu pedas" }`
* `GET /search?q={keyword}`
  * **Output:** `{ "results": [{ "menu_id": "menu_01", "score": 92.5 }] }`

### 5.3 Model Data Inti (Neon PostgreSQL + Prisma ORM)

| Tabel / Model | Kolom Utama | Keterangan |
| :--- | :--- | :--- |
| **`Menu`** | `id` (UUID/String, PK), `name`, `category`, `price` (Int), `variants_json` (JSONB), `is_available` (Boolean), `created_at`, `updated_at` | Master data katalog menu, harga, dan konfigurasi pilihan varian saus/nasi. |
| **`Order`** | `id` (PK), `queue_number` (String/Int), `idempotency_key` (String, Unique), `customer_name`, `whatsapp_number` (Nullable), `order_type` (`DINE_IN` \| `TAKE_AWAY`), `table_number` (Nullable), `payment_method` (`QRIS` \| `CASH`), `payment_proof_url` (Nullable), `raw_note` (Nullable), `extracted_note_json` (JSONB, Nullable), `total_price` (Int), `status` (`RECEIVED` \| `PREPARING` \| `COMPLETED` \| `CANCELLED`), `is_timestamp_anomaly` (Boolean), `created_at`, `completed_at` (Nullable) | Menyimpan transaksi utama, data pelanggan sesuai aturan layanan, catatan mentah & hasil NLP, serta penanda waktu siklus hidup pesanan. |
| **`OrderItem`** | `id` (PK), `order_id` (FK -> `Order`), `menu_id` (FK -> `Menu`), `menu_name_snapshot`, `quantity` (Int), `selected_variant_json` (JSONB), `unit_price` (Int), `subtotal` (Int) | Rincian item dalam satu pesanan dengan *snapshot* nama dan harga satuan saat transaksi dibuat. |
| **`PrintJob`** | `id` (PK), `order_id` (FK -> `Order`), `status` (`PENDING` \| `PRINTING` \| `PRINTED` \| `ERROR`), `retry_count` (Int, default 0), `error_message` (Nullable), `queued_at`, `printed_at` (Nullable) | Antrean cetak terkelola untuk menjamin pencetakan otomatis tanpa duplikasi maupun kehilangan struk. |

### 5.4 Struktur Minimum Struk Thermal 58 mm (ESC/POS)
Lebar karakter standar kertas 58 mm adalah sekitar **32 karakter per baris**. Informasi minimum yang wajib tercetak jelas:
1. **Header:** Nama Warung, Nomor Antrean (ukuran font besar/tebal), dan Waktu Pesan.
2. **Info Pelanggan:** Nama Pemesan, Tipe Pesanan (`DINE-IN - Meja X` atau `TAKE AWAY`), Nomor WA (jika *Take Away*), dan Metode Pembayaran (`QRIS` / `TUNAI`).
3. **Daftar Item:** Kuantitas, Nama Menu, Varian Saus, Tambahan Nasi, dan Subtotal per item.
4. **Catatan Khusus (Highlight):** Hasil ekstraksi NLP (cetak tebal/terpisah per poin) atau teks asli hasil *fallback* (maksimal 100 karakter).
5. **Footer:** Total Harga dan ID Pesanan singkat.

---

## 6. Kriteria Penerimaan (*Acceptance Criteria*)

| Kode | Skenario Pengujian | Hasil yang Diharapkan |
| :--- | :--- | :--- |
| **AC-01** | Pesan *Sayap Mercon + Nasi* dengan varian saus melalui ponsel, isi nama, lalu klik **Kirim Pesanan**. | Layar konfirmasi dan nomor antrean tampil; struk fisik tercetak otomatis dalam waktu $\le 15$ detik berisi seluruh rincian (menu, jumlah, varian, nasi, nama, nomor antrean, dan total). |
| **AC-02** | Pilih tipe *Take Away* lalu tekan *Checkout* tanpa mengisi nomor WhatsApp. | Permintaan ditolak di *frontend* maupun *backend* dengan pesan peringatan wajib mengisi nomor WhatsApp. |
| **AC-03** | Pilih tipe *Take Away* dengan nominal belanja berapapun (baik kecil maupun besar). | Opsi *"Bayar di Kasir"* tidak tersedia; sistem hanya mengizinkan pembayaran via QRIS. |
| **AC-04** | Kosongkan keranjang lalu tekan tombol **Checkout** / **Kirim Pesanan**. | Tombol dalam kondisi nonaktif (*disabled*) atau muncul pesan `"Keranjang masih kosong, silakan pilih menu terlebih dahulu"`, dan tidak ada *HTTP request* yang dikirim ke server. |
| **AC-05** | Klik tombol **Kirim Pesanan** berkali-kali secara cepat (*double submit*). | Berkat `Idempotency-Key`, hanya 1 `Order` tersimpan di database dan hanya 1 struk yang tercetak. |
| **AC-06** | Matikan *thermal printer* atau buka tutup kertas saat pesanan masuk, lalu normalkan kembali. | Status `PrintJob` menjadi `PENDING`/`ERROR`, halaman `/printer-mode` tidak *hang*, dan struk tercetak otomatis saat printer pulih atau via tombol **Cetak Ulang** di `/admin`. |
| **AC-07** | Uji catatan khusus: (a) *"ayamnya dipisah, tanpa daun jeruk"*, (b) kosong / `"???"`, (c) teks lebih dari 500 karakter. | (a) Terekstrak terstruktur dan tercetak menonjol di struk; (b) Diabaikan secara aman tanpa *crash*; (c) Dipotong (*truncate*) maksimal 100 karakter sebelum diekstrak/dicetak. |
| **AC-08** | Simulasi gangguan/timeout pada Gemini API saat *checkout*. | Pesanan tetap berhasil tersimpan dan tercetak menggunakan mekanisme *fallback* (Regex atau teks catatan asli) tanpa memblokir pelanggan. |
| **AC-09** | Tambahkan *Sayap Mercon* ke keranjang; lalu uji kondisi keranjang kosong atau item tidak valid. | Muncul rekomendasi minuman saat *Sayap Mercon* ditambahkan; saat keranjang kosong/tidak valid, tidak muncul rekomendasi spesifik atau tampil menu umum secara aman. |
| **AC-10** | Kirim 3 pesanan beruntun dan simulasikan *timestamp* tidak logis (waktu selesai lebih awal dari waktu pesan). | 3 pesanan tercatat berurutan secara akurat; input *timestamp* tidak logis ditolak atau ditandai sebagai anomali (`is_timestamp_anomaly = true`). |