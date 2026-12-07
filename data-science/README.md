# Data Science — Order Lead Time & Order Accuracy
**Capstone Asah 2026 · Tim A26-CS046 · Warung Mercon & Chicken Meet**
Data Science Specialist: Nur Jihan Alyra Firdaus

> ⚠️ Seluruh data di folder ini adalah **DATA SIMULASI** (dummy), bukan transaksi nyata warung. Data ini dipakai untuk menyiapkan dan menguji metode pengukuran sebelum sistem dipakai di lapangan.

## Pertanyaan bisnis
Apakah alur **Web Auto-Print** membuat pesanan lebih cepat selesai (**Order Lead Time**) dan lebih akurat (**Order Accuracy**) dibanding alur lama **Manual (WA diteruskan)**?

## Struktur folder
```
ds_A26-CS046/
├── README.md
├── requirements.txt
├── data/
│   └── Data_Clean_Analisis_ChickenMeet_A26-CS046_fix.xlsx   # dataset (hanya dibaca)
├── notebooks/
│   └── Analisis_ChickenMeet_A26-CS046.ipynb                 # analisis utama, step by step
└── scripts/
    └── generate_dataset.py                                   # pembuat data simulasi (seed 46)
```

## Cara menjalankan
**Google Colab**
1. Buka `notebooks/Analisis_ChickenMeet_A26-CS046.ipynb` di Colab.
2. Pilih *Runtime → Run all*.
3. Saat diminta, unggah `data/Data_Clean_Analisis_ChickenMeet_A26-CS046_fix.xlsx`.

**Lokal / Jupyter**
```bash
pip install -r requirements.txt
jupyter notebook notebooks/Analisis_ChickenMeet_A26-CS046.ipynb   # lalu Run All
```

Hasil CSV tersimpan di `hasil_analisis/`, terpisah dari file Excel.

## Isi notebook (mengikuti AI Project Cycle)
| Bagian | Isi |
|---|---|
| 1. Setup | Library dan seluruh parameter analisis dalam satu sel |
| 2. Data Acquisition | Membaca sheet mentah dan mencatat sidik file (MD5) |
| 3. Data Understanding | EDA awal: nilai kosong, duplikat, format tanggal, status, nama menu |
| 4. Data Cleaning | 5 langkah perbaikan; setiap perubahan dicatat di `cleaning_log` (69 perubahan) |
| 5. Feature Engineering | Fitur waktu, validasi timestamp, lead time, status terlambat, cetak struk, pencocokan item, status akurasi |
| 6. EDA | Distribusi, tren harian, jam sibuk vs sepi, waktu notifikasi, jenis kesalahan |
| 7. Evaluation | Ringkasan metrik, uji Mann-Whitney dan chi-square, sensitivitas ambang |
| 8. Validasi | Cek terhadap kunci skenario (19/19 cocok), cocok 100% dengan rumus workbook, MD5 tidak berubah |
| 9. Kesimpulan | Jawaban, rekomendasi, keterbatasan |
| 10. Ekspor | CSV untuk Looker Studio dan tim |

## Menjaga dataset tidak terkontaminasi
- **File Excel hanya dibaca.** MD5 dicek di awal dan akhir notebook dan hasilnya sama (`425aa55341acafdaddc9b455e30cbdfc`).
- **Perhitungan dari sheet mentah.** Sheet hasil rumus di workbook hanya dipakai sebagai pembanding di bagian 8.
- **`kunci_skenario` tidak dipakai saat cleaning atau feature engineering.** Sheet ini adalah kunci jawaban data dummy dan baru dibuka di tahap validasi, untuk mencegah *data leakage*.
- **Timestamp bermasalah tidak diisi atau ditebak.** Pesanan seperti itu hanya ditandai dan dikeluarkan dari perhitungan lead time.

## Reprodusibilitas data
`scripts/generate_dataset.py` membuat ulang data mentah dengan seed 46. Hasilnya **identik** dengan sheet `orders_raw`, `order_items_reference`, `order_items_recorded`, `master_menu`, dan `kunci_skenario` di file Excel.
```bash
python scripts/generate_dataset.py --out hasil_generate
```

## Ringkasan hasil (data simulasi)
| Metrik | Manual (WA diteruskan) | Web Auto-Print |
|---|---|---|
| Lead time median | 32,0 menit | 13,3 menit |
| % Terlambat (> 20 menit) | 74,21% | 2,48% |
| Order Accuracy | 77,46% | 94,67% |
| Struk tercetak ≤ 15 detik | – | 97,60% |

Ketiga perbedaan signifikan secara statistik (p < 0,001). Angka yang sama juga ditampilkan di dashboard Looker Studio tim.

## Asumsi
- Ambang terlambat 20 menit, ambang outlier 120 menit, dan jam sibuk (12, 13, 18, 19, 20) adalah asumsi tim.
- Semua asumsi bisa diubah di sel parameter (bagian 1).
