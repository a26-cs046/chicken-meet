# Rancangan Ekstraksi Teks ke Data Terstruktur (Order Note Schema)
**Proyek:** ChickenMeet — Sistem Pemesanan & Manajemen Dapur Digital (UMKM Warung Mercon & Chicken Meet)  
**Tim Capstone:** A26-CS046  
**Modul:** AI Service — Structured Data Extraction  

---

## 1. Tujuan Rancangan
Mengubah catatan pesanan informal pelanggan (teks tidak terstruktur yang mengandung singkatan, *typo*, maupun bahasa sehari-hari) menjadi format data JSON tervalidasi yang seragam sehingga dapat langsung dibaca oleh sistem *backend*, disimpan ke database analitik, dan dicetak rapi pada struk *thermal printer* dapur.

---

## 2. Spesifikasi Kontrak Data JSON (`OrderNoteExtraction`)
Struktur keluaran dikunci menggunakan skema validasi **Pydantic** agar tipe data selalu konsisten baik saat diproses oleh model Gemini API maupun jalur cadangan Regex:

```json
{
  "cleaned_note": "PORSI:NASI SETENGAH | SAMBAL:DIPISAH | KUSTOM:TIDAK PAKAI BAWANG",
  "extracted_tags": [
    "PORSI:NASI_SETENGAH",
    "SAMBAL:DIPISAH",
    "KUSTOM:TANPA_BAWANG"
  ],
  "is_fallback": false
}