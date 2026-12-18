# Manual Guide: Printer Struk Otomatis

Panduan untuk **karyawan & pemilik Warung Mercon & Chicken Meet**. Setelah langkah di bawah,
setiap pesanan online akan langsung tercetak sendiri di printer, tanpa meneruskan chat WhatsApp.

Versi bergambar untuk dibaca di HP / dicetak:
[`panduanLengkapPrinter.html`](panduanLengkapPrinter.html) (lengkap, dari hari pertama) dan
[`caraSambungPrinter.html`](caraSambungPrinter.html) (1 halaman, untuk ditempel dekat printer).

---

## 1. Perlengkapan

| Barang | Keterangan |
|---|---|
| Printer thermal **WOYA WP58D** | Muncul di Bluetooth dengan nama **`RPP02N_939C`** |
| Adaptor printer **9V 2A** | Bawaan printer |
| Kertas thermal **58 mm** | Sisi mengilap menghadap ke luar / ke atas |
| HP Android + **Google Chrome** | HP khusus kasir, tetap di warung |
| WiFi warung | HP harus terhubung internet |
| Nama perangkat & password Mode Printer | Diberikan tim / admin |

---

## 2. Pengaturan pertama (cukup sekali)

### 2.1 Siapkan printer
1. Colok adaptor, masukkan kertas, tutup rapat penutupnya.
2. Tekan tombol power. Lampu biru berkedip = printer menunggu sambungan Bluetooth.
3. **Tes printer:** matikan printer, lalu tahan tombol **FEED** sambil menyalakannya.
   Printer mencetak halaman uji. Kalau tidak keluar apa-apa, cek kertas & adaptor.
4. Pastikan printer dalam **mode struk** (bukan mode label). Kalau kertas terus maju
   panjang tanpa henti setelah mencetak, tekan **FEED 3x** untuk pindah mode.

### 2.2 Siapkan HP
1. Nyalakan **Bluetooth** dan **Lokasi**. Saat Chrome meminta izin **Perangkat sekitar** atau
   **Lokasi**, pilih **Izinkan** (Android butuh izin ini untuk mencari printer Bluetooth).
2. Kalau aplikasi **RawBT** terpasang dan sedang terhubung ke printer, tutup dulu.
   Printer hanya bisa tersambung ke **satu** aplikasi sekaligus.
3. Buka **Chrome**, masuk ke alamat web warung, lalu buka halaman **`/printer-mode/login`**.
   Simpan ke layar utama (menu ⋮ → *Tambahkan ke Layar Utama*) supaya mudah dibuka.

### 2.3 Login Mode Printer
1. Isi **Nama / ID Perangkat Toko** (contoh: `ANDROID-KASIR-01`).
2. Isi **Password / Token Perangkat Printer**.
3. Tekan **Masuk ke Mode Printer**.

---

## 3. Setiap buka warung

1. Nyalakan printer (lampu biru berkedip).
2. Di HP, buka Mode Printer.
3. Tekan **Hubungkan Printer**.
4. Di jendela Chrome yang muncul, pilih **`RPP02N_939C`** → **Sambungkan / Pair**.
5. Tunggu tulisan **Terhubung: RPP02N_939C** dan label **SIAP CETAK**. Lampu biru printer jadi menyala diam.
6. Tekan **Tes Cetak Struk**. Satu struk contoh harus keluar. Colok HP ke charger.
7. **Biarkan halaman Mode Printer tetap terbuka.** Pesanan baru akan tercetak sendiri.

### Menu "Pengaturan Lanjutan (Untuk Teknisi / RawBT)"

Menu ini tertutup secara bawaan (di bagian bawah halaman, tekan judulnya untuk membuka). Isinya
sudah benar dari awal, cukup dicek saat ada masalah:

| Pengaturan | Harus | Keterangan |
|---|---|---|
| **Cetak Otomatis** | **ON** | Kalau OFF, pesanan tidak tercetak sendiri. Kembali ON setelah halaman dimuat ulang |
| **Layar Tetap Nyala** | **ON** | Menjaga layar HP tidak mati |
| **Jalur Koneksi Printer** | **Bluetooth Langsung** | Pilihan lain (RawBT / Simulasi) hanya untuk teknisi |
| **Cek Antrean (#… • jam)** | angka `#` terus bertambah | Tanda HP tersambung ke server dan memeriksa pesanan baru tiap 3 detik |

> Pagi pertama buka, server kadang masih "tidur". Kalau **Cek Antrean** masih tertulis **Idle**,
> tunggu ±1 menit sampai angkanya mulai bertambah.

> Boleh pindah ke **Kelola Pesanan** di HP yang sama tanpa memutus printer.
> Jangan menutup tab Chrome, menekan *refresh*, atau membuka aplikasi lain terlalu lama.

---

## 4. Lampu printer

| Lampu | Arti | Yang dilakukan |
|---|---|---|
| Biru menyala diam | Tersambung ke HP | Normal |
| Biru berkedip | Belum / putus sambungan | Di HP tekan **Sambungkan Ulang** atau **Hubungkan Printer** |
| Merah berkedip | Kertas habis / penutup terbuka / terlalu panas | Isi kertas, tutup rapat, atau diamkan printer beberapa menit |
| Mati semua | Tidak ada daya | Cek adaptor & tombol power |

---

## 5. Kalau ada masalah

| Masalah | Penyebab umum | Solusi |
|---|---|---|
| Tombol **Hubungkan Printer** tidak bisa ditekan | Bukan Chrome, atau web dibuka lewat `http://` | Buka pakai **Chrome** dengan alamat **`https://`** |
| `RPP02N_939C` tidak muncul di daftar | Bluetooth/Lokasi HP mati, printer mati, atau sedang dipakai RawBT | Nyalakan Bluetooth & Lokasi, tutup RawBT, matikan-nyalakan printer, dekatkan HP (< 10 m) |
| Halaman sempat di-*refresh* / Chrome ditutup | Aturan Chrome: izin Bluetooth hilang setelah halaman dimuat ulang | Tekan **Hubungkan Printer** lagi 1x |
| Muncul **Sesi Mode Printer habis** | Login sudah kedaluwarsa | Tekan **Login Ulang**, login, lalu **Hubungkan Printer** lagi |
| Tersambung tapi pesanan tidak tercetak | **Cetak Otomatis: OFF** | Buka **Pengaturan Lanjutan** → tekan sampai **Cetak Otomatis: ON** |
| **Cek Antrean** (di Pengaturan Lanjutan) tertulis **Idle** atau angkanya tidak bertambah | WiFi warung putus, atau server masih bangun dari "tidur" | Cek WiFi HP, tunggu ±1 menit. Kalau tetap Idle, tutup tab lalu buka lagi Mode Printer → **Hubungkan Printer** |
| Toast "Gagal cetak … percobaan 1/3" | Sambungan Bluetooth putus sebentar | Biarkan, sistem mencoba lagi otomatis sampai 3x |
| Toast "Struk … sudah tercetak, tapi status belum terkirim ke server" | Internet putus tepat setelah struk keluar | Biarkan & **jangan refresh**. Dalam ±1 menit status dibetulkan otomatis, struk **tidak** dicetak dobel |
| Struk tidak keluar, di admin muncul **struk gagal dicetak** | Sudah gagal 3x (printer mati / kertas habis) | Perbaiki printer → di dashboard admin tekan **Lihat Struk Gagal** → **Cetak Ulang** |
| HP mati / baterai habis saat mencetak | Pesanan tertahan | Nyalakan HP, buka Mode Printer, **Hubungkan Printer**. Dalam ±1 menit pesanan otomatis dicetak lagi |
| Struk terpotong / huruf berantakan | Mode label aktif atau kertas salah pasang | Tekan **FEED 3x** (mode struk), cek sisi kertas |

Pesanan **tidak pernah hilang** saat printer bermasalah: pesanan tetap tersimpan di sistem dan
bisa dicetak ulang dari dashboard admin.

---

## 6. Tutup warung

1. Di Mode Printer tekan **Putuskan**, lalu matikan printer.
2. Charge HP untuk besok.
3. Simpan kertas di tempat kering & tidak terkena panas/matahari (kertas thermal bisa menghitam).

---

## 7. Spesifikasi printer (WOYA WP58D)

| Item | Nilai |
|---|---|
| Lebar kertas / area cetak | 58 mm / 48 mm |
| Resolusi | 203 dpi (8 titik/mm) → 384 titik → **32 karakter per baris** |
| Perintah | ESC/POS |
| Koneksi | Bluetooth (PIN `0000`, jangkauan ≤ 10 m), USB, port laci kas |
| Daya | Adaptor 9V 2A |

---

Video tutorial: *(menyusul, tautan ditambahkan di sini)*
