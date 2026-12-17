# Rancangan Pipeline NLP & Ekstraksi Teks ke Data Terstruktur
**Proyek:** ChickenMeet — Sistem Pemesanan & Manajemen Dapur Digital (UMKM Warung Mercon & Chicken Meet)  
**Tim Capstone:** A26-CS046  
**Modul:** AI Service — NLP Order Extraction  

---

## 1. Rancangan Pipeline NLP untuk Ekstraksi Catatan Pesanan

Pipeline NLP dirancang dengan arsitektur bertahap (*end-to-end pipeline*) yang memisahkan proses pembersihan teks, inferensi model bahasa besar (LLM), dan mekanisme pemulihan gangguan (*fail-safe*) agar latensi tetap rendah dan operasional kasir/dapur tidak pernah terhenti.

### Diagram Alur Pemrosesan (`process_order_note`)
```text
[Raw Customer Note] 
        │
        ▼
┌───────────────────────────────────────────┐
│ 1. Text Preprocessing & Slang Mapping     │
│ - Normalisasi Unicode (NFKC)              │
│ - Filter karakter kontrol & simbol aneh   │
│ - Deteksi catatan kosong (EMPTY_MARKERS)  │──► Jika Kosong ──► ["TIDAK ADA CATATAN"] (skip-empty)
│ - Normalisasi slang F&B (SLANG_MAP)       │
└───────────────────────────────────────────┘
        │
        ▼ (Normalized Text)
┌───────────────────────────────────────────┐
│ 2. LLM Structured Extraction (Gemini API) │
│ - Model utama : gemini-3.5-flash-lite     │
│ - Cadangan    : gemini-3.8-flash, latest  │
│ - Batas waktu : 4.0 detik (ThreadPool)    │
│ - Skema output: Pydantic JSON Schema      │
└───────────────────────────────────────────┘
        │
        ├──► Berhasil (< 4.0 dtk) ──► Output JSON Terstruktur (`is_fallback: false`)
        │
        ▼ Timeout / Error Jaringan
┌───────────────────────────────────────────┐
│ 3. Deterministic Regex Fallback           │
│ - Pencocokan pola kata kunci F&B lokal    │
│ - Tanpa ketergantungan internet/API       │
└───────────────────────────────────────────┘
        │
        ▼
  Output JSON Terstruktur (`is_fallback: true`)