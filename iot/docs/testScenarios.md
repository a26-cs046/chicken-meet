# Skenario Uji Auto-Print (Printer WOYA WP58D / RPP02N)

Checklist uji untuk alur **pesanan → PrintJob → Mode Printer (Chrome Android) → printer Bluetooth**.
Target Project Brief: struk keluar **≤ 15 detik** setelah pesanan masuk, urut, tanpa dobel.

## Persiapan

1. Migration `20261217120000_add_print_job_claimed_at` sudah dijalankan di database
   (`npx prisma migrate deploy` di `backend/`). Tanpa ini, polling printer gagal.
2. Backend di Render sudah "dibangunkan" (buka sekali, tunggu cold start selesai).
3. HP Android: Chrome, buka web via **HTTPS**, login Mode Printer, layar tetap nyala (Wake Lock ON).
4. Printer nyala, mode **receipt** (bukan label), kertas terisi, RawBT **tidak** sedang terhubung.
5. Mode Printer → **Hubungkan Printer Bluetooth** → pilih `RPP02N_939C` → Tes Cetak berhasil.

## Uji otomatis (tanpa hardware)

| Perintah | Yang dicek |
|---|---|
| `cd backend && npx vitest run tests/print-job.service.test.js` | Job nyangkut balik ke antrean, batas 3x → ERROR, klaim ganda ditolak 409, Cetak Ulang reset |
| `cd backend && npx vitest run tests/orders.test.js` (butuh DB) | Double submit checkout → 1 order, 1 PrintJob |
| `cd frontend && npm test` | Teks pelanggan tidak bisa menyisipkan perintah printer, emoji/aksen tidak merusak struk |

## Alat bantu: simulasi pesanan

Script [`iot/tools/simulateOrders.mjs`](../tools/simulateOrders.mjs) membuat pesanan lewat API
(Node.js 18+, tanpa install apa pun). Jalankan dari root repo:

| Skenario | Perintah |
|---|---|
| 1 – pesanan normal | `node iot/tools/simulateOrders.mjs --api <URL_API> --watch` |
| 2 – 20 pesanan beruntun | `node iot/tools/simulateOrders.mjs --api <URL_API> --count 20 --watch` |
| 3 – double submit | `node iot/tools/simulateOrders.mjs --api <URL_API> --double` |
| 13 – teks aneh | `node iot/tools/simulateOrders.mjs --api <URL_API> --tricky` |
| 14 – dine-in tunai | `node iot/tools/simulateOrders.mjs --api <URL_API> --dine-in` |
| 16 – pesanan bersamaan | `node iot/tools/simulateOrders.mjs --api <URL_API> --count 5 --parallel --watch` |

`<URL_API>` contoh: `https://<backend>.onrender.com/api/v1`.

- `--watch` menunggu sampai status PrintJob `PRINTED`/`ERROR` lalu mencetak waktu kirim → tercetak
  tiap nomor antrean, rata-rata, terlama, dan menandai yang **> 15 dtk** (akurasi ±2 dtk,
  diukur dari jam laptop, jadi jam HP yang beda tidak berpengaruh).
- Script menampilkan info kalau ada nomor antrean yang sama (boleh, pembeda = nama pemesan) dan
  keluar dengan exit code 1 kalau ada pesanan gagal, struk belum tercetak, atau terlalu lambat.

> Pesanan hasil script masuk ke database seperti pesanan asli (nama `UJI IOT xx`).
> Jangan jalankan di database produksi saat warung sedang buka.

## Uji manual di warung

Isi kolom **Hasil** dengan ✅ / ❌ + catatan (waktu, nomor antrean, foto struk kalau gagal).

| # | Skenario | Langkah | Hasil yang diharapkan | Hasil |
|---|---|---|---|---|
| 1 | Pesanan normal | Pesan 1 menu dari HP lain | Struk keluar sendiri ≤ 15 dtk, tanpa menyentuh HP printer | |
| 2 | 20 pesanan beruntun | Buat 20 pesanan secepatnya (2–3 orang sekaligus) | 20 struk keluar, urut sesuai nomor antrean, tidak ada yang dobel / hilang | |
| 3 | Double klik checkout | Tekan tombol Pesan 2–3x cepat | Hanya 1 pesanan & 1 struk | |
| 4 | Printer mati lalu nyala | Matikan printer → buat 1 pesanan → tunggu 10 dtk → nyalakan printer | Selama mati: pesanan tetap aman (PENDING/ERROR, tidak hilang). Setelah nyala: struk keluar sendiri, atau tampil di admin sebagai gagal + bisa **Cetak Ulang** | |
| 5 | Gagal 3x | Matikan printer, buat 1 pesanan, biarkan ±15–30 dtk | Toast "percobaan 1/3, 2/3", lalu status **ERROR**. Dashboard admin muncul banner merah "struk gagal dicetak" + tombol **Lihat Struk Gagal** | |
| 6 | Cetak Ulang | Dari skenario 5: nyalakan printer → admin tekan **Cetak Ulang** | Struk keluar 1x | |
| 7 | Kertas habis | Buka tutup kertas / kertas habis → buat pesanan | LED merah kedip; pesanan tidak hilang, bisa dicetak ulang setelah kertas diisi | |
| 8 | HP mati saat mencetak | Buat pesanan, langsung kunci/matikan HP printer sebelum struk keluar → nyalakan lagi & buka Mode Printer | Maks ±60 dtk kemudian pesanan kembali ke antrean dan tercetak (tidak nyangkut di PRINTING selamanya) | |
| 9 | Layar HP mati | Matikan Wake Lock, biarkan layar mati 2 menit, buat pesanan | Catat apakah struk tetap keluar. Kalau tidak: wajib Wake Lock ON saat operasional | |
| 10 | Bluetooth putus sebentar | Jauhkan HP > 10 m dari printer lalu dekatkan lagi, buat pesanan | Tersambung ulang otomatis tanpa tap, struk keluar | |
| 11 | Refresh halaman | Refresh Mode Printer, buat pesanan | Muncul pesan untuk tekan **Hubungkan Printer** lagi (aturan Chrome); setelah ditekan struk keluar | |
| 12 | Sesi login habis | Hapus sesi (logout dari HP lain / tunggu token kedaluwarsa), lalu tunggu polling | Muncul pesan merah "Sesi Mode Printer habis" + tombol **Login Ulang**, tidak diam saja | |
| 13 | Catatan aneh | Pesan dengan nama/catatan berisi emoji, huruf beraksen (José), enter berkali-kali | Struk rapi 32 kolom, emoji hilang, aksen jadi huruf biasa, tidak ada potong kertas / font aneh di tengah | |
| 14 | Dine-in + QRIS / Tunai | Pesan DINE_IN meja 5 bayar Tunai, dan TAKE_AWAY bayar QRIS | Struk tampil "DINE-IN \| MEJA 5" + "TUNAI DI KASIR", dan "TAKE AWAY" + "QRIS - CEK BUKTI" | |
| 15 | Laporan "tercetak" gagal terkirim | Buat 1 pesanan. **Begitu struk mulai keluar**, putuskan internet HP printer ±10 dtk (mode pesawat dengan Bluetooth tetap ON, atau `chrome://inspect` di laptop → DevTools → Network → **Offline**), lalu sambungkan lagi. Tunggu ±90 dtk | Muncul toast ⚠️ "sudah tercetak, tapi status belum terkirim". ±60 dtk kemudian status di admin jadi **PRINTED** dengan sendirinya. Total struk **1 lembar**, tidak dobel. (Kalau halaman Mode Printer di-refresh di tengah-tengah, struk boleh keluar 2x: batasan yang diketahui) | |
| 16 | Pesanan bersamaan | Jalankan script mode `--parallel` (lihat tabel di atas), atau 3 orang menekan Pesan di detik yang sama | Semua struk keluar, masing-masing 1x, dengan **nama pemesan yang benar**. Nomor antrean boleh sama (keputusan tim: pembeda pesanan adalah id/nama, bukan nomor antrean). Catat kalau terjadi, untuk info saja | |

## Catatan hasil

- Tanggal uji:
- Penguji:
- HP & versi Chrome:
- Rata-rata waktu pesanan → struk keluar:
- Masalah yang ditemukan:
