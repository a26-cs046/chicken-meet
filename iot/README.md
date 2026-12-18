# IoT & Hardware Integration: Zero-Touch Auto-Printing

Bagian IoT dari **Chicken Meet Order** (Capstone Asah 2026, tim A26-CS046).
Penanggung jawab: **Riva Dwi Hartanto** (IoT & Hardware Integration).

**Masalah:** pesanan online masuk ke WhatsApp pemilik lalu diteruskan manual ke karyawan, sehingga
terlambat 15–45 menit dan sering salah (misalnya "ayam + nasi" datang tanpa nasi).

**Solusi:** setiap pesanan dari web langsung tercetak sebagai struk di dapur, tanpa ada yang menyentuh
HP atau meneruskan chat. Target: struk keluar **≤ 15 detik** setelah pesanan masuk.

**Batasan lapangan:** warung hanya punya **WiFi dan satu HP Android**. Tidak ada PC, mesin kasir,
IP publik, atau mikrokontroler.

---

## Isi folder ini

| Path | Isi |
|---|---|
| [`README.md`](README.md) | Dokumen ini: arsitektur, keputusan desain, peta kode, hasil uji |
| [`docs/manualGuide.md`](docs/manualGuide.md) | Manual Guide untuk karyawan & pemilik warung |
| [`docs/panduanLengkapPrinter.html`](docs/panduanLengkapPrinter.html) | Panduan lengkap bergambar untuk pemilik warung: atur HP & izin Chrome, login Mode Printer, sambung printer, 4 status di layar, checklist "siap jualan", solusi masalah |
| [`docs/caraSambungPrinter.html`](docs/caraSambungPrinter.html) | Lembar 1 halaman bergambar untuk pemilik warung (orang awam): 5 langkah sambung printer tiap pagi + kalau struk tidak keluar. Buka di browser → Ctrl+P untuk dicetak & ditempel di dekat printer |
| [`docs/bluetoothSetup.md`](docs/bluetoothSetup.md) | Tutorial teknis menyambungkan WOYA WP58D lewat Chrome Bluetooth (cek BLE, HTTPS/`adb reverse`, arti pesan error) |
| [`docs/testScenarios.md`](docs/testScenarios.md) | Skenario uji (otomatis + UAT di warung) dengan kolom hasil |
| [`tools/simulateOrders.mjs`](tools/simulateOrders.mjs) | Script pembuat pesanan uji (beban 20 pesanan, pesanan bersamaan, double submit, teks aneh) + ukur waktu sampai struk tercetak (`--watch`) |
| [`tools/simulator/`](tools/simulator/) | Class untuk script di atas: `SimulatorOptions`, `OrderApiClient`, `OrderFactory`, `OrderSimulator`, `PrintWatcher` |

Kode program IoT **tetap berada di `frontend/` dan `backend/`**, karena di sanalah kode itu dijalankan
dan di-build. Lokasinya ada di [Peta kode](#peta-kode).

---

## Arsitektur

```mermaid
flowchart LR
  C["HP pelanggan<br/>Web pemesanan"] -->|"POST /orders<br/>Idempotency-Key"| B["Backend REST API<br/>Express + Prisma (Render)"]
  B -->|"Order + PrintJob PENDING"| D[("Neon PostgreSQL<br/>tabel print_jobs = antrean")]
  P["HP Android warung<br/>Chrome: /printer-mode"] -->|"GET /print-jobs tiap 3 dtk"| B
  P -->|"PATCH status<br/>PRINTING / PRINTED / PENDING"| B
  P -->|"ESC/POS via Web Bluetooth (BLE)"| T["Printer thermal 58 mm<br/>WOYA WP58D (RPP02N)"]
  A["Dashboard admin"] -->|"POST /print-jobs/:id/reprint"| B
```

Printer berada di WiFi warung di balik NAT, jadi server di cloud **tidak bisa mengirim (push)** ke printer.
Karena itu HP di warung yang **menarik (pull)** pekerjaan cetak dari backend setiap 3 detik, lalu
meneruskannya ke printer lewat Bluetooth. Tabel `print_jobs` di database berfungsi sebagai antrean.

### Siklus hidup PrintJob

```mermaid
stateDiagram-v2
  [*] --> PENDING: pesanan dibuat (1 order = 1 PrintJob)
  PENDING --> PRINTING: HP printer mengklaim job (atomic, 409 jika sudah diklaim)
  PRINTING --> PRINTED: byte ESC/POS terkirim ke printer
  PRINTING --> PENDING: gagal ke-1/2 atau diam > 60 dtk
  PRINTING --> ERROR: gagal ke-3
  ERROR --> PENDING: admin tekan Cetak Ulang
  PRINTED --> PENDING: admin tekan Cetak Ulang
```

### Alur satu pesanan

```mermaid
sequenceDiagram
  participant Pelanggan
  participant Backend
  participant HP as HP Printer (Chrome)
  participant Printer
  Pelanggan->>Backend: POST /orders (Idempotency-Key)
  Backend-->>Pelanggan: 201 + nomor antrean (PrintJob PENDING)
  loop tiap 3 detik
    HP->>Backend: GET /print-jobs (pulihkan job nyangkut, lalu ambil PENDING)
  end
  HP->>Backend: PATCH status PRINTING (klaim)
  HP->>Printer: ESC/POS dipecah per 20 byte (BLE)
  alt berhasil
    HP->>Backend: PATCH status PRINTED (dicoba ulang s.d. 3x kalau jaringan gagal)
  else gagal
    HP->>Backend: PATCH status PENDING (backend ubah ke ERROR di percobaan ke-3)
  end
```

---

## Keputusan desain

| Keputusan | Alasan | Alternatif yang ditolak |
|---|---|---|
| HP Android menarik job (polling 3 dtk) | Printer di balik NAT, tanpa IP publik / port forwarding | Server push langsung ke printer |
| Database sebagai antrean | Volume hanya beberapa pesanan per jam | RabbitMQ / MQTT broker (berlebihan untuk MVP) |
| **Web Bluetooth** langsung dari Chrome | Tanpa aplikasi tambahan; hanya butuh 1 tap "Hubungkan Printer" per sesi | Link `rawbt:` / `intent:` butuh tap tiap struk, jadi tidak *zero-touch* |
| RawBT tetap tersedia sebagai cadangan | Untuk printer yang hanya Bluetooth Classic (bukan BLE) | – |
| Hardware: HP warung + printer thermal Bluetooth | Sesuai yang sudah dimiliki warung, biaya minimal | ESP32 + printer TTL, Raspberry Pi, PC + PrintNode, printer cloud Epson/Star |

### Jalur pengiriman ke printer (`transportMode`)

| Mode | Cara kerja | Zero-touch? | Catatan |
|---|---|---|---|
| `bluetooth` (default) | Web Bluetooth GATT → printer BLE | ✅ setelah 1x tap per sesi | Butuh HTTPS + Chrome Android + printer BLE |
| `websocket` | RawBT local server `ws://127.0.0.1:40213` | ✅ | Butuh aplikasi RawBT dengan server lokal aktif |
| `intent` | Link `rawbt:base64,...` | ❌ biasanya butuh tap | `PRINTED` hanya berarti "diserahkan ke RawBT" |
| `simulation` | Tanpa hardware | – | Untuk demo / uji di laptop |

---

## Keandalan

| Risiko | Penanganan |
|---|---|
| Pelanggan menekan "Pesan" berkali-kali | `Idempotency-Key` + `orderId` unik di `PrintJob` → 1 pesanan, 1 struk |
| Dua perangkat / dua siklus polling mencetak job yang sama | Klaim atomic `PENDING → PRINTING` (`updateMany`), kalah klaim = 409. Ditambah `inFlightJobIdsRef` di frontend |
| Klaim gagal karena jaringan | Struk **tidak** dicetak tanpa klaim yang sah (mencegah cetak dobel) |
| Dua struk dikirim bersamaan ke BLE | Antrean tulis berurutan (`writeChain`) supaya byte tidak bercampur |
| Bluetooth putus sesaat | Sambung ulang otomatis di latar belakang, plus 1x kirim ulang |
| HP mati / tab ditutup saat mencetak | Job `PRINTING` > 60 dtk dikembalikan ke antrean (`recoverStuckJobs`) |
| Struk sudah keluar tapi laporan `PRINTED` gagal terkirim (internet putus sesaat) | Laporan dicoba ulang 3x. Kalau tetap gagal, HP mengingat job itu 3 menit: saat backend mengembalikannya ke antrean, job langsung dilaporkan `PRINTED` **tanpa dicetak ulang** |
| Printer terus gagal | Maksimal **3 percobaan**, lalu `ERROR` → banner merah + tombol Cetak Ulang di dashboard admin |
| Sesi login printer kedaluwarsa | Pesan "Sesi Mode Printer habis" + tombol **Login Ulang** (tidak berhenti diam-diam) |
| Nama/catatan pelanggan berisi byte ESC/POS | `sanitizeReceiptText()` membuang byte kontrol, sehingga teks tidak bisa memotong kertas atau membuka laci kas |
| Emoji / huruf beraksen merusak tata letak 32 kolom | Dikonversi ke ASCII (é → e) atau dibuang |

---

## Peta kode

| File | Fungsi |
|---|---|
| [`frontend/src/utils/escPosBuilder.js`](../frontend/src/utils/escPosBuilder.js) | Menyusun struk ESC/POS 32 kolom + `sanitizeReceiptText()` |
| [`frontend/src/utils/printer/`](../frontend/src/utils/printer/) | Driver printer, satu class per jalur: `BluetoothPrinter` (Web Bluetooth: cari service/characteristic, chunk 20 byte, reconnect), `RawBtWebSocketTransport`, `RawBtIntentTransport`, `SimulationTransport`, dan `ReceiptPrinter` yang memilih jalur |
| [`frontend/src/utils/rawBtBridge.js`](../frontend/src/utils/rawBtBridge.js) | Pintu masuk driver printer untuk aplikasi (nama fungsi lama dipertahankan) |
| [`frontend/src/hooks/useAutoPrintPoller.js`](../frontend/src/hooks/useAutoPrintPoller.js) | Mesin polling: ambil job → klaim → cetak → lapor hasil |
| [`frontend/src/context/printerContext.jsx`](../frontend/src/context/printerContext.jsx) | State printer bersama (status BLE, mode, wake lock) untuk Mode Printer & admin |
| [`frontend/src/pages/printerMode/`](../frontend/src/pages/printerMode/) | UI Mode Printer (login, Hubungkan Printer, Tes Cetak, Login Ulang) |
| [`frontend/src/hooks/useScreenWakeLock.js`](../frontend/src/hooks/useScreenWakeLock.js) | Menjaga layar HP tetap nyala |
| [`frontend/src/services/printJobService.js`](../frontend/src/services/printJobService.js) | Adapter API print job (termasuk deteksi 401) |
| [`backend/src/services/print-job.service.js`](../backend/src/services/print-job.service.js) | Antrean cetak: daftar job, klaim atomic, pemulihan job nyangkut, batas 3x, cetak ulang |
| [`backend/prisma/schema.prisma`](../backend/prisma/schema.prisma) | Model `PrintJob` (`status`, `retryCount`, `claimedAt`, …) |
| [`backend/src/routes/api.js`](../backend/src/routes/api.js) | `GET /print-jobs`, `PATCH /print-jobs/:id/status`, `POST /print-jobs/:id/reprint` |

---

## Pengujian

**Otomatis (tanpa hardware):**

| Perintah | Isi | Hasil terakhir |
|---|---|---|
| `cd backend && npx vitest run tests/print-job.service.test.js` | Klaim, job nyangkut, batas 3x, cetak ulang | 10/10 lulus |
| `cd frontend && npm test` | Driver Bluetooth dengan printer BLE palsu (chunk 20 byte, antrean, sambung ulang) + sanitasi struk + aturan bisnis | 26/26 lulus |
| `cd backend && npx vitest run tests/orders.test.js` | Double submit → 1 order, 1 PrintJob (butuh DB) | – |

**Di lokasi (printer & HP asli):** 16 skenario di [`docs/testScenarios.md`](docs/testScenarios.md),
dibantu [`tools/simulateOrders.mjs`](tools/simulateOrders.mjs) (`--watch` mengukur waktu pesanan → struk
tercetak terhadap target ≤ 15 dtk). Jadwal UAT: 24–31 Desember 2026 di warung.

---

## Batasan yang diketahui

- **Printer harus mendukung BLE.** Web Bluetooth tidak bisa memakai Bluetooth Classic. Cek dengan
  aplikasi nRF Connect (scan → `RPP02N_939C` harus muncul). Kalau tidak muncul, pakai mode RawBT.
- **Halaman Mode Printer harus tetap terbuka** di Chrome. Setelah *refresh*, karyawan perlu menekan
  "Hubungkan Printer" sekali lagi (aturan keamanan Chrome).
- Web Bluetooth hanya jalan di **HTTPS** (atau `localhost`) dan di Chrome/Edge, tidak di Safari/Firefox.
- Hosting gratis: Render tidur setelah ±15 menit tanpa trafik (cold start 30–60 dtk), Neon tidur
  setelah 5 menit dan punya batas jam komputasi bulanan. Polling tiap 3 dtk sebaiknya hanya saat jam buka.
- Daftar "sudah tercetak tapi belum terlapor" hanya disimpan di memori halaman. Kalau Mode Printer
  di-*refresh* tepat saat laporan `PRINTED` gagal, struk itu bisa tercetak 2x.
- Nomor antrean bisa sama kalau dua pesanan masuk di detik yang sama. Ini keputusan tim: pembeda
  pesanan adalah id / nama pemesan.
- Kolom `claimed_at` butuh migration `20261217120000_add_print_job_claimed_at`
  (`npx prisma migrate deploy`) sebelum backend versi ini di-deploy.
