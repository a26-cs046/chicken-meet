# Tutorial: Menyambungkan Printer WOYA WP58D lewat Chrome Bluetooth

Panduan teknis untuk **tim** (developer / penguji) agar HP Android bisa mencetak struk langsung ke
printer **WOYA WP58D** (`RPP02N_939C`) lewat **Web Bluetooth** di Chrome, tanpa RawBT.
Untuk karyawan warung, pakai [Manual Guide](manualGuide.md).

---

## 1. Cara kerjanya

```text
Mode Printer (Chrome Android)
  1. navigator.bluetooth.requestDevice()   <- butuh 1 tap "Hubungkan Printer" (aturan Chrome)
  2. device.gatt.connect()                 <- koneksi BLE (GATT)
  3. cari characteristic yang bisa ditulis <- dari daftar service UUID printer thermal
  4. kirim byte ESC/POS per 20 byte        <- jeda 10–22 ms antar potongan
  5. putus? sambung ulang otomatis         <- tanpa tap, selama halaman tidak di-refresh
```

Kodenya ada di folder [`frontend/src/utils/printer/`](../../frontend/src/utils/printer/), satu class per
jalur cetak. Aplikasi memanggilnya lewat [`rawBtBridge.js`](../../frontend/src/utils/rawBtBridge.js)
(nama fungsi lama tetap dipakai, misalnya `connectBluetoothPrinter()`).

| File | Class / isi | Tugas |
|---|---|---|
| `printer/bluetoothPrinter.js` | `BluetoothPrinter` | Jalur utama Web Bluetooth (method di bawah) |
| `printer/bleUuids.js` | daftar UUID | Service & characteristic printer thermal yang dikenali |
| `printer/receiptPrinter.js` | `ReceiptPrinter` | Susun struk ESC/POS, lalu pilih jalur sesuai `transportMode` |
| `printer/rawBtWebSocketTransport.js` | `RawBtWebSocketTransport` | Cadangan: RawBT WebSocket |
| `printer/rawBtIntentTransport.js` | `RawBtIntentTransport` | Cadangan: RawBT intent (butuh tap) |
| `printer/simulationTransport.js` | `SimulationTransport` | Tanpa hardware |
| `printer/escPosBytes.js` | `escPosStringToBytes()` | String ESC/POS → byte |

Semua jalur punya method yang sama, `print(escPosPayload)`, jadi menambah jalur baru cukup dengan
membuat class baru dan mendaftarkannya di `ReceiptPrinter.getTransport()`.

Method `BluetoothPrinter`:

| Method | Tugas |
|---|---|
| `connect()` | Buka pemilih perangkat Chrome, sambung GATT, simpan sesi |
| `#discoverWritableCharacteristic()` | Cari characteristic `write` / `writeWithoutResponse` di service printer |
| `print()` | Antre cetak berurutan, sambung ulang kalau putus, kirim per potongan |
| `#writeBytesWithChunking()` | Pecah byte jadi potongan 20 byte + jeda |
| `#ensureConnected()` / `#scheduleBackgroundReconnect()` | Sambung ulang otomatis (3x: 350 ms, 900 ms, 1,8 dtk) |
| `disconnect()` | Putus manual (tombol **Putuskan**) |
| `getStatus()` | Status untuk UI: terhubung, sedang menyambung ulang, nama perangkat, UUID |

Perilakunya diuji tanpa hardware (printer BLE palsu) di
[`frontend/tests/bluetoothPrinter.test.js`](../../frontend/tests/bluetoothPrinter.test.js): `cd frontend && npm test`.

> Web Bluetooth **hanya bisa BLE** (Bluetooth Low Energy). Pairing biasa di Pengaturan Android
> (PIN `0000`) adalah **Bluetooth Classic**, yang dipakai RawBT, dan **tidak diperlukan** untuk jalur ini.

---

## 2. Syarat

| Syarat | Cek |
|---|---|
| Chrome di Android (bukan Firefox / Samsung Internet / WebView aplikasi lain) | `chrome://version` |
| Halaman dibuka lewat **HTTPS** atau **`http://localhost`** | Lihat bagian 4 |
| Bluetooth HP **ON**, Lokasi **ON**, izin Chrome **Perangkat sekitar** & **Lokasi** diizinkan | Pengaturan → Aplikasi → Chrome → Izin |
| Printer menyala, mode **struk** (bukan label), kertas terisi | Self-test: tahan **FEED** sambil menyalakan |
| Printer **tidak sedang tersambung** ke aplikasi lain (RawBT, nRF Connect) | Lampu biru printer harus **berkedip** sebelum menyambung |

---

## 3. Langkah 0: pastikan printer mendukung BLE (sekali saja)

Pakai aplikasi **nRF Connect for Mobile** (Nordic, gratis di Play Store).

1. Tutup / *Force stop* RawBT supaya printer bebas.
2. Buka nRF Connect → tab **Scanner** → **Scan**.
3. Cari `RPP02N_939C` (atau nama mirip, misalnya `RPP02N`, `Printer`, `BlueTooth Printer`).
   - **Tidak muncul sama sekali** → printer kemungkinan hanya Bluetooth Classic, jadi Web Bluetooth
     tidak bisa dipakai. Langsung ke [bagian 8: Fallback RawBT](#8-fallback-kalau-ble-tidak-bisa).
4. Tekan **Connect** → buka daftar service. Cari characteristic dengan properti **WRITE** atau
   **WRITE NO RESPONSE**. Catat **UUID service** dan **UUID characteristic**-nya.
5. Bandingkan dengan daftar di `frontend/src/utils/printer/bleUuids.js`:
   - `blePrinterServiceUuids`: UUID **service** printer harus ada di sini.
   - `preferredBleWriteCharUuids`: UUID **characteristic** sebaiknya ada di sini (tidak wajib,
     kalau tidak ada dipakai characteristic tulis pertama yang ditemukan).
6. **Disconnect** dari nRF Connect. Printer hanya bisa melayani satu koneksi.

Pasangan UUID yang sudah ada di kode (umum dipakai printer thermal 58 mm murah):

| Service | Characteristic tulis |
|---|---|
| `000018f0-0000-1000-8000-00805f9b34fb` | `00002af1-0000-1000-8000-00805f9b34fb` |
| `e7810a71-73ae-499d-8c15-faa9aef0c3f2` | `bef8d6c9-9c21-4c9e-b632-bd58c1009f9f` |
| `49535343-fe7d-4ae5-8fa9-9fafd205e455` | `49535343-8841-43f4-a8d4-ecbe34729bb3` |
| `0000ff00-0000-1000-8000-00805f9b34fb` | `0000ff02-0000-1000-8000-00805f9b34fb` |
| `0000ffe0-0000-1000-8000-00805f9b34fb` | `0000ffe1-0000-1000-8000-00805f9b34fb` |
| `6e400001-b5a3-f393-e0a9-e50e24dcca9e` | `6e400002-b5a3-f393-e0a9-e50e24dcca9e` |
| `0000ae30-…` / `0000af30-…` | (pakai characteristic tulis pertama) |

### Kalau UUID WOYA belum ada di daftar

Chrome **memblokir** service yang tidak disebut di `optionalServices`, jadi UUID-nya wajib ditambahkan:

```js
// frontend/src/utils/printer/bleUuids.js
export const blePrinterServiceUuids = [
  // ...daftar lama
  'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx' // WOYA WP58D (RPP02N_939C), hasil nRF Connect
];

export const preferredBleWriteCharUuids = new Set([
  // ...daftar lama
  'yyyyyyyy-yyyy-yyyy-yyyy-yyyyyyyyyyyy' // characteristic WRITE WOYA WP58D
]);
```

UUID ditulis **huruf kecil** dan dalam format panjang 128-bit. UUID pendek seperti `FF00` di
nRF Connect ditulis jadi `0000ff00-0000-1000-8000-00805f9b34fb`.

---

## 4. Langkah 1: buka web di HP lewat koneksi aman

Web Bluetooth hanya aktif di *secure context*. Pilih salah satu:

### Opsi A: web yang sudah di-deploy (paling gampang, dipakai saat UAT)
Buka alamat frontend `https://…` di Chrome HP. Selesai.

### Opsi B: development lokal lewat kabel USB (disarankan saat ngoding)
`http://localhost` dianggap aman oleh Chrome, jadi tidak perlu flag.

1. HP: aktifkan **Opsi Pengembang** → **USB debugging**, colok ke laptop, izinkan.
2. Laptop: jalankan backend (`cd backend && npm run start:dev`) dan frontend (`cd frontend && npm run dev`).
3. Laptop: teruskan port ke HP:
   ```bash
   adb devices                    # HP harus muncul sebagai "device"
   adb reverse tcp:5173 tcp:5173  # HP localhost:5173 -> laptop:5173
   ```
4. HP: buka Chrome → `http://localhost:5173/printer-mode/login`.
   Request `/api` otomatis diteruskan Vite ke backend di laptop (port 4000).
5. Lihat log & error: di laptop buka `chrome://inspect/#devices` → pilih tab HP → **inspect** → Console.

### Opsi C: lewat WiFi dengan IP laptop (tanpa kabel)
1. HP & laptop di WiFi yang sama. Frontend sudah `host: '0.0.0.0'`, buka `http://<IP-laptop>:5173`.
2. Di HP buka `chrome://flags/#unsafely-treat-insecure-origin-as-secure`, isi
   `http://<IP-laptop>:5173`, set **Enabled**, tekan **Relaunch**.
3. Flag ini hanya untuk uji. Jangan dipakai di HP warung.

---

## 5. Langkah 2: sambungkan printer

1. Login Mode Printer (`/printer-mode/login`) → **Masuk ke Mode Printer**. Akun printer harus ada
   di database backend (role `printer`). Untuk dev, akunnya dibuat oleh seed
   ([`backend/src/config/seed.js`](../../backend/src/config/seed.js), `npm run prisma:seed`).
   Tidak ada lagi login offline: backend harus aktif.
2. Di halaman Mode Printer, buka **Pengaturan Lanjutan (Untuk Teknisi / RawBT)** → **Jalur Koneksi Printer** → pilih **Bluetooth Langsung**.
3. Nyalakan printer (lampu biru **berkedip**) → tekan **Hubungkan Printer**.
4. Jendela pemilih Chrome muncul → pilih **`RPP02N_939C`** → **Sambungkan / Pair**.
5. Berhasil kalau muncul **Terhubung: RPP02N_939C** + **SIAP CETAK**, dan lampu biru printer
   menyala diam.
6. Tekan **Tes Cetak Struk** → 1 struk contoh keluar, lebar pas 32 karakter.

---

## 6. Langkah 3: uji auto-print tanpa sentuh HP

1. Pastikan **Layar Tetap Nyala: ON** dan **Cek Antrean (#…)** terus bertambah (keduanya di **Pengaturan Lanjutan**, juga **Cetak Otomatis: ON**).
2. Dari laptop, buat pesanan uji dan ukur waktunya:
   ```bash
   node iot/tools/simulateOrders.mjs --api <URL_API> --watch
   node iot/tools/simulateOrders.mjs --api <URL_API> --count 20 --watch
   ```
3. Lulus kalau: struk keluar sendiri, urut, tidak dobel, dan script melaporkan **≤ 15 dtk**.
4. Lanjut ke skenario lengkap di [testScenarios.md](testScenarios.md).

---

## 7. Kalau gagal: arti pesan error

| Pesan / gejala | Penyebab | Solusi |
|---|---|---|
| "Web Bluetooth butuh HTTPS atau localhost…" | Halaman dibuka lewat `http://IP` | Pakai Opsi A / B / C di bagian 4 |
| "Browser ini tidak mendukung Web Bluetooth. Gunakan Google Chrome." | Bukan Chrome, atau dibuka di dalam aplikasi lain (WhatsApp, dll.) | Buka langsung di aplikasi Chrome |
| Jendela pemilih kosong / `RPP02N_939C` tidak ada | Bluetooth / Lokasi / izin *Perangkat sekitar* mati, printer sedang dipakai RawBT / nRF, printer jauh | Nyalakan semuanya, *Force stop* RawBT, matikan-nyalakan printer, dekatkan < 1 m |
| `NotFoundError: User cancelled the requestDevice() chooser.` | Jendela pemilih ditutup tanpa memilih | Tekan **Hubungkan Printer** lagi lalu pilih printer |
| "Karakteristik tulis ESC/POS tidak ditemukan… (bukan hanya Bluetooth Classic SPP)" | UUID service printer tidak ada di `blePrinterServiceUuids`, atau printer hanya Classic | Ulangi Langkah 0, tambahkan UUID-nya, build ulang |
| `NetworkError` / "GATT Server is disconnected" | Printer mati, di luar jangkauan, atau baru dipakai aplikasi lain | Sistem mencoba sambung ulang otomatis. Kalau tetap gagal, tekan **Sambungkan Ulang** |
| Struk keluar **sebagian** lalu berhenti / ada karakter acak | Buffer printer kepenuhan (BLE terlalu cepat) | Di `printer/bluetoothPrinter.js` method `#writeBytesWithChunking` naikkan jeda, misalnya `props.write ? 10 : 22` jadi `20 : 40`, lalu uji lagi |
| Kertas terus maju panjang setelah mencetak | Printer di mode **label** | Tekan **FEED 3x** untuk kembali ke mode struk |
| Setelah *refresh* harus tekan **Hubungkan Printer** lagi | Aturan keamanan Chrome: izin perangkat hilang saat halaman dimuat ulang | Normal. Tekan sekali lagi |

---

## 8. Fallback kalau BLE tidak bisa

Kalau printer tidak muncul di nRF Connect (hanya Bluetooth Classic), Web Bluetooth tidak bisa dipakai.
Printer **sudah terbukti mencetak lewat RawBT** (driver `esc_general`, 203 dpi, lebar 384 dot):

| Jalur di **Jalur Koneksi Printer** | Syarat | Zero-touch? |
|---|---|---|
| RawBT WebSocket (`ws://127.0.0.1:40213`) | Aplikasi RawBT dengan server lokal aktif | ✅ |
| RawBT Intent (`rawbt:`) | Aplikasi RawBT terpasang | ❌ butuh tap tiap struk |

Detail perbandingan jalur ada di [README IoT](../README.md#jalur-pengiriman-ke-printer-transportmode).
