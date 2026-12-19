# Chicken Meet AI Service (`ai-service/`)

Microservice kecerdasan buatan berbasis **Python FastAPI** untuk sistem pemesanan & *auto-printing* **Warung Mercon & Chicken Meet** (Tim Capstone **A26-CS046**).

Layanan ini menyediakan 3 kapabilitas utama yang diakses secara internal oleh Backend REST API:
1. **NLP Order Extraction (`/api/v1/extract-note`)** — Mengubah catatan pelanggan tidak terstruktur (singkatan, bahasa gaul, *typo*) menjadi instruksi dapur terstruktur menggunakan **Google Gemini API** dengan **Regex Fallback** deterministik (< 5 ms, *zero-downtime*).
2. **Recommendation Engine & Smart Logic (`/api/v1/recommend`, `/api/v1/analyze`)** — Rekomendasi menu pendamping berbasis *Association Rules* (*Support, Confidence, Lift*) + validasi anomali pesanan sebelum cetak.
3. **Smart Search (`/api/v1/search`)** — Pencarian menu hybrid berbasis **RapidFuzz + TF-IDF** yang toleran terhadap *typo* dan sinonim lokal.

---

## Alur Pemrosesan NLP

```text
[Catatan Pelanggan Mentah]
        │
        ▼
1. Text Preprocessing (app/utils/preprocessing.py)
   - Normalisasi Unicode NFKC, pembersihan karakter kontrol, & skip catatan kosong
        │
        ▼
2. Primary Engine: Google Gemini API (app/services/nlp_extractor.py)
   - Urutan kandidat model: GEMINI_MODEL (env) → gemini-2.5-flash-lite → gemini-2.5-flash → gemini-2.0-flash
   - Structured Output (Pydantic Schema) dengan timeout 4.0 detik
        │ (Jika API key kosong / offline / timeout)
        ▼
3. Fallback Engine: Deterministic Regex (app/utils/fallback_regex.py)
   - Latensi < 5 ms, 100% tersedia tanpa internet
```

---

## Struktur Direktori

```text
ai-service/
├── app/
│   ├── main.py                         # Entrypoint FastAPI, CORS, /health, & registrasi router
│   ├── prompts/
│   │   └── nlp_prompts.py              # System instruction & aturan dapur UMKM
│   ├── routes/
│   │   ├── nlp_routes.py               # POST /api/v1/extract-note
│   │   └── recommendation_route.py     # GET /api/v1/catalog, POST /recommend, /analyze, /search
│   ├── schemas/
│   │   ├── nlp_schema.py               # Skema Pydantic NLP Extraction
│   │   └── recommendation_schema.py    # Skema Pydantic Recommender & Smart Search
│   ├── services/
│   │   ├── nlp_extractor.py            # Orkestrator Gemini API + timeout + Regex fallback
│   │   ├── ai_engine.py                # Association Rules Recommender & Smart Logic
│   │   └── smart_search.py             # Hybrid RapidFuzz + TF-IDF Smart Search
│   └── utils/
│       ├── preprocessing.py            # Normalisasi teks catatan
│       └── fallback_regex.py           # Ekstraktor aturan cadangan (offline)
├── data/
│   └── items_reference_clean_new.csv   # Dataset referensi menu & pola pembelian
├── notebooks/
│   └── Smart_Logic_Recommender.ipynb   # Eksperimen & evaluasi recommender
├── tests/
│   └── test_ai_api.py                  # Pengujian endpoint AI (Pytest)
├── Dockerfile                          # Container produksi (uvicorn ${PORT:-8000})
└── requirements.txt                    # Dependensi Python
```

---

## Instalasi & Menjalankan Server

### Opsi 1 — Docker (Paling Cepat)
Dari folder root repository:
```bash
docker compose up --build ai-service
```

### Opsi 2 — Python Virtual Environment
Prasyarat: **Python 3.11+**.
```bash
cd ai-service
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
```
Buat file `.env` di `ai-service/` (opsional; jika `GEMINI_API_KEY` tidak diisi, NLP otomatis menggunakan Regex fallback):
```env
GEMINI_API_KEY=your_google_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash-lite
```
Jalankan server:
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
Swagger UI tersedia di `http://127.0.0.1:8000/docs`.

---

## Ringkasan Endpoint REST API

| Method & Endpoint | Fungsi |
| :--- | :--- |
| `GET /health` | Cek status layanan & modul aktif (`nlp-extractor`, `recommendation-smart-logic`) |
| `GET /api/v1/catalog` | Daftar katalog referensi & *bestsellers* AI Engine |
| `POST /api/v1/extract-note` | Ekstraksi catatan pelanggan (`order_id`, `item_name`, `quantity`, `raw_note`) menjadi `cleaned_note` & `extracted_tags` |
| `POST /api/v1/recommend` | Rekomendasi Top-K menu pendamping berdasarkan isi keranjang |
| `POST /api/v1/analyze` | Validasi *Smart Logic* (`can_auto_print`, `validation_alerts`) + rekomendasi |
| `POST /api/v1/search` | Pencarian menu hybrid toleran *typo* + rekomendasi pelengkap |

---

## Pengujian Otomatis

```bash
cd ai-service
pytest -v
```
