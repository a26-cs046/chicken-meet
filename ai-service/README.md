ChickenMeet AI Service — Modul NLP Order Extraction & Smart Logic

Layanan kecerdasan buatan (microservice berbasis FastAPI) untuk sistem manajemen operasional & auto-printing UMKM Warung Mercon & Chicken Meet (Tim Capstone A26-CS046).

Modul NLP Order Extraction bertugas mengubah catatan pesanan pelanggan yang tidak terstruktur (singkatan, bahasa gaul, typo, tanda baca berlebih) menjadi instruksi dapur yang baku dan siap cetak pada thermal printer, sekaligus menghasilkan tag preferensi terstruktur yang terintegrasi dengan mesin rekomendasi menu (Menu Recommender Bridge).

1. Arsitektur & Alur Pemrosesan NLP

[Catatan Pelanggan Mentah]
        │
        ▼
┌───────────────────────────────────────────┐
│ 1. Text Preprocessing (preprocessing.py)  │
│    - Normalisasi Unicode NFKC             │
│    - Pembersihan karakter kontrol & spasi │
│    - Deteksi catatan kosong (skip-empty)  │
└───────────────────────────────────────────┘
        │
        ▼
┌───────────────────────────────────────────┐
│ 2. Primary Engine: Google Gemini API      │
│    - Model: gemini-3.5-flash-lite         │
│    - Structured Output (Pydantic Schema)  │
│    - Batas Timeout: 4.0 detik             │
└───────────────────────────────────────────┘
        │ (Jika offline / timeout / kuota habis)
        ▼
┌───────────────────────────────────────────┐
│ 3. Fallback Engine: Deterministic Regex   │
│    - Modul: fallback_regex.py             │
│    - Latensi < 5 ms (100% Zero-Downtime)  │
└───────────────────────────────────────────┘
        │
        ▼
┌───────────────────────────────────────────┐
│ 4. Receipt Formatting & Menu Recommender  │
│    - Struk siap cetak (receipt_preview)   │
│    - Saran menu pelengkap berdasarkan tag │
└───────────────────────────────────────────┘


Komponen Fitur Tambahan (Eksperimen & Notebook)

Ekstraksi Catatan Pesanan (Produksi REST API): Mengekstrak tingkat kepedasan, porsi, pemisahan sambal/bumbu, hingga penghilangan bahan tertentu (allergen/preference).

Verifikasi Pembayaran QRIS Statis (Notebook Eksperimen): Parsing notifikasi dana masuk dari berbagai e-wallet dan mobile banking (GoPay, DANA, OVO, ShopeePay, BCA, BRI, Mandiri) untuk rekonsiliasi otomatis dengan kode unik pesanan UNPAID.

2. Struktur Direktori (ai-service/)

ai-service/
├── app/
│   ├── main.py                       # Entrypoint FastAPI, CORS & registrasi router
│   ├── nlp_extractor.py              # Orkestrator Gemini API + Timeout + Regex Fallback
│   ├── preprocessing.py              # Pembersihan teks & deteksi catatan kosong
│   ├── fallback_regex.py             # Ekstraktor deterministik berbasis aturan (offline)
│   ├── prompts.py                    # System instruction & aturan baku dapur UMKM
│   ├── menu_recommender_bridge.py    # Penghubung tag NLP ke rekomendasi menu pelengkap
│   ├── routes/
│   │   ├── nlp_routes.py             # Endpoint REST API /api/v1/extract-note
│   │   └── recommendation_route.py   # Endpoint Recommendation Engine
│   └── schemas/
│       ├── __init__.py
│       └── nlp_schema.py             # Skema validasi request & response (Pydantic)
├── tests/
│   └── test_integrated_nlp_api.py    # Pengujian otomatis endpoint terintegrasi (Pytest)
├── requirements.txt                  # Daftar dependensi Python
└── README.md                         # Dokumentasi teknis modul


3. Instalasi & Menjalankan Server Lokal

Prasyarat

Python 3.10+

API Key Google Gemini (GEMINI_API_KEY)

Langkah Setup

Masuk ke direktori ai-service dan buat virtual environment:

cd ai-service
python -m venv .venv


Aktifkan virtual environment:

Git Bash (Windows):

source .venv/Scripts/activate


PowerShell / CMD (Windows):

.venv\Scripts\activate


Linux / macOS:

source .venv/bin/activate


Instal seluruh dependensi:

pip install -r requirements.txt


Konfigurasi Environment Variable:
Buat file .env di dalam folder ai-service/ dan isi kunci API Anda:

GEMINI_API_KEY=your_google_gemini_api_key_here


Jalankan server FastAPI:

uvicorn app.main:app --reload --port 8000


Akses dokumentasi interaktif Swagger UI melalui http://127.0.0.1:8000/docs.

4. Dokumentasi REST API

A. Health Check

Endpoint: GET /health

Respons (200 OK):

{
  "status": "ok",
  "service": "chicken-meet-ai-service",
  "modules": ["recommendation", "nlp-order-extraction"]
}


B. Ekstraksi Catatan Pesanan & Rekomendasi Menu

Endpoint: POST /api/v1/extract-note

Contoh Request Body:

{
  "order_id": "ORD-301",
  "item_name": "Paket Ayam Geprek Mercon",
  "quantity": 1,
  "raw_note": "bang nasinya stgh aja,, sambel dipisahin ya!! yg 1 ga pake bwg",
  "current_items": ["Paket Ayam Geprek Mercon"]
}


Contoh Response (200 OK):

{
  "order_id": "ORD-301",
  "item_name": "Paket Ayam Geprek Mercon",
  "quantity": 1,
  "source_engine": "gemini-3.5-flash-lite",
  "latency_ms": 642.15,
  "normalized_input": "bang nasinya stgh aja,, sambel dipisahin ya!! yg 1 ga pake bwg",
  "result": {
    "cleaned_note": "PORSI NASI SETENGAH | SAMBAL DIPISAH | TANPA BAWANG",
    "extracted_tags": [
      "PORSI:SETENGAH",
      "SAMBAL:PISAH",
      "TANPA:BAWANG"
    ],
    "is_fallback": false
  },
  "receipt_preview": "1x Paket Ayam Geprek Mercon\n   * PORSI NASI SETENGAH\n   * SAMBAL DIPISAH\n   * TANPA BAWANG",
  "recommended_menus": [
    {
      "menu_name": "Kulit Ayam Crispy",
      "reason": "Menu pendamping favorit pelanggan",
      "matched_tag": "DEFAULT"
    },
    {
      "menu_name": "Tahu / Tempe Goreng",
      "reason": "Pelengkap ringan untuk pesanan porsi setengah",
      "matched_tag": "PORSI:SETENGAH"
    }
  ]
}


5. Pengujian Otomatis (Pytest) & Benchmark Notebook

Untuk menjalankan skenario pengujian integrasi API (uji catatan informal, uji preferensi tidak pedas ke rekomendasi menu, uji catatan kosong, dan uji ketahanan offline regex fallback):

pytest -v tests/test_integrated_nlp_api.py


Bukti Eksperimen & Evaluasi Notebook

Notebook Benchmark Ekstraksi Catatan: data-science/NLP_Order_Extraction_Benchmark_ChickenMeet_A26-CS046.ipynb

Notebook Verifikasi Pembayaran QRIS Statis: data-science/NLP_QRIS_Payment_Verification_ChickenMeet_A26-CS046.ipynb