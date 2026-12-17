# Chicken Meet AI Service

Layanan *microservice* AI (Tim A26-CS046) berbasis **FastAPI** untuk aplikasi web *auto-printing* **Chicken Meet**, mencakup tiga modul utama:

1. **AI-NLP Order Extraction:** Mengekstrak dan merapikan catatan pesanan pelanggan untuk struk dapur *thermal printer* (Gemini API + *fallback* regex).
2. **Recommendation Engine & Smart Logic:** Validasi pesanan otomatis sebelum *auto-print* dan rekomendasi menu pelengkap berbasis *Association Rules*.
3. **Smart Search Terintegrasi:** Pencarian menu tahan *typo* dan berbasis *intent* rasa yang langsung terhubung dengan rekomendasi *cross-selling* serta *zero-result fallback*.

---

## Struktur Folder

```text
ai-service/
├── app/
│   ├── main.py                        # Entry point FastAPI & registrasi router
│   ├── prompts/
│   │   └── nlp_prompts.py             # System instruction untuk ekstraksi catatan NLP
│   ├── routes/
│   │   ├── nlp_routes.py              # Endpoint NLP (/api/v1/extract-note)
│   │   └── recommendation_route.py    # Endpoint Catalog, Recommend, Analyze & Search
│   ├── schemas/
│   │   ├── nlp_schema.py              # Pydantic schema NLP
│   │   └── recommendation_schema.py   # Pydantic schema Recommendation & Smart Search
│   ├── services/
│   │   ├── ai_engine.py               # Catalog, Smart Logic & Association Rules
│   │   ├── nlp_extractor.py           # Integrasi Gemini API + Regex Fallback
│   │   └── smart_search.py            # Hybrid TF-IDF + Fuzzy + Tag Search
│   └── utils/
│       ├── preprocessing.py           # Normalisasi teks catatan pesanan
│       └── fallback_regex.py          # Ekstraksi cadangan berbasis regex
├── scripts/
│   └── evaluate_models.py             # Skrip evaluasi offline Smart Search & Recommender
├── tests/
│   └── test_ai_api.py                 # Automated API testing (pytest)
├── requirements.txt
└── README.md
```

---

## Cara Menjalankan Secara Lokal

1. Masuk ke folder `ai-service/` dan aktifkan *virtual environment*:
   ```bash
   cd ai-service
   python -m venv .venv
   # Windows PowerShell:
   .venv\Scripts\Activate.ps1
   # macOS / Linux:
   source .venv/bin/activate
   ```
2. Instal dependensi:
   ```bash
   pip install -r requirements.txt
   ```
3. *(Opsional untuk NLP Gemini)* Atur *environment variable* `GEMINI_API_KEY`. Jika tidak diatur, modul NLP otomatis berjalan menggunakan mode `fallback-regex`.
4. Jalankan server FastAPI:
   ```bash
   python -m uvicorn app.main:app --reload
   ```
5. Buka dokumentasi interaktif Swagger UI di **`http://127.0.0.1:8000/docs`**.

---

## Daftar Endpoint API

| Method | Endpoint | Deskripsi |
| :--- | :--- | :--- |
| `GET` | `/health` | Cek status kesehatan layanan AI |
| `POST` | `/api/v1/extract-note` | Ekstraksi & format catatan pesanan pelanggan (NLP) |
| `GET` | `/api/v1/catalog` | Mengambil katalog menu lengkap beserta varian dan harga |
| `POST` | `/api/v1/recommend` | Rekomendasi menu pelengkap (Top-K) dari isi keranjang |
| `POST` | `/api/v1/analyze` | Validasi pesanan (*Smart Logic auto-print*) + rekomendasi |
| `POST` | `/api/v1/search` | **Smart Search** terintegrasi dengan **Product Recommendation** |

---

## Integrasi Smart Search & Product Recommendation

Endpoint `POST /api/v1/search` menghubungkan pencarian menu cerdas dengan `ai_engine` dalam satu alur *request-response*:

1. **Normalisasi & Ekspansi Sinonim:** Membersihkan *query* dan memetakan bahasa sehari-hari pelanggan (mis. `"pedes"` -> `"pedas"`, `"krispi"` -> `"crispy"`, `"minum"` -> `"minuman"`).
2. **Smart Search (Hybrid):** Menggabungkan **TF-IDF Cosine Similarity** pada metadata katalog yang diperkaya (`nama menu + varian + tags`) dengan **Fuzzy Token Matching (`rapidfuzz`)** untuk menangani *typo* dan pencarian berbasis rasa/intent.
3. **Contextual Cross-Selling:** Menu teratas dari hasil pencarian digabungkan dengan `cart_items` pelanggan lalu diteruskan ke `ai_engine.recommend_items()` untuk menghasilkan rekomendasi pelengkap berbasis *Association Rules*.
4. **Zero-Result Fallback:** Jika *query* tidak cocok dengan menu mana pun (`search_results` kosong), sistem menetapkan `is_fallback: true` dan tetap menampilkan Top-K menu terlaris agar layar pelanggan tidak kosong.

### Contoh Request & Response (`POST /api/v1/search`)

**Request:**
```json
{
  "query": "cekr pedes",
  "cart_items": [],
  "top_k_search": 5,
  "top_k_rec": 3,
  "model": "hybrid"
}
```

**Response (`200 OK`):**
```json
{
  "query": "cekr pedes",
  "normalized_query": "cekr pedas",
  "model_used": "hybrid-tfidf-fuzzy",
  "is_fallback": false,
  "latency_ms": 3.2,
  "message": "Ditemukan 5 menu yang cocok dengan 'cekr pedes'. Rekomendasi disesuaikan dengan 'Ceker Mercon'.",
  "search_results": [
    {
      "menu": "Ceker Mercon",
      "price": 15000,
      "variants": ["-"],
      "tags": ["ayam", "berkuah", "ceker", "hangat", "hemat", "hot", "kuah", "mercon", "murah", "pedas", "spicy"],
      "relevance_score": 0.8924,
      "match_method": "hybrid-tfidf-fuzzy"
    }
  ],
  "recommendations": [
    {
      "menu": "Nasi",
      "price": 5000,
      "confidence": 0.65,
      "lift": 1.18,
      "reason": "Sering dibeli bersamaan (confidence 65%, lift 1.18)."
    }
  ]
}
```

---

## Evaluasi Model & Metrik

Evaluasi dilakukan secara *offline* melalui `scripts/evaluate_models.py` menggunakan metrik ranking Top-3 (**Hit Rate@3**, **Precision@3**, **Recall@3**, **MRR@3**) dan rata-rata latensi (**Avg Latency**).

Menjalankan ulang evaluasi:
```bash
python scripts/evaluate_models.py
```

### 1. Evaluasi Smart Search (n = 23 skenario uji)

Skenario uji mencakup campuran *exact match*, *typo* pelanggan (mis. `"cekr pedes"`, `"nutrisri"`), pencarian varian, dan pencarian berbasis *intent* rasa (mis. `"minum seger"`, `"ngemil goreng kering"`).

| Model | Hit Rate@3 | Precision@3 | Recall@3 | MRR@3 | Avg Latency |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Model A: TF-IDF Baseline** | 56.5% | 0.246 | 0.565 | 0.536 | 2.79 ms |
| **Model B: Hybrid (TF-IDF + Fuzzy + Tag)** | **100.0%** | **0.536** | **0.922** | **1.000** | 3.20 ms |

**Analisis:**
* **Model A (Baseline)** gagal menangkap *typo* dan kata sifat/sinonim di luar nama menu (Hit Rate@3 hanya 56.5%).
* **Model B (Hybrid)** meningkatkan Hit Rate@3 sebesar **+43.5%** hingga mencapai **100.0%** dengan **MRR@3 = 1.000** (menu paling relevan selalu berada di peringkat ke-1), dengan tambahan latensi hanya **0.41 ms** (~3.20 ms/kueri) dan penggunaan memori rendah.

### 2. Evaluasi Product Recommendation — 80/20 Split (n = 169 skenario uji)

Evaluasi dilakukan menggunakan *train/test split* 80/20 pada transaksi valid (`data/items_reference_clean_new.csv`) dengan metode *leave-one-out* pada setiap `order_id` yang memiliki minimal 2 menu berbeda.

| Model | Hit Rate@3 | Precision@3 | Recall@3 | MRR@3 | Avg Latency |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Model A: Popularity Baseline** | **52.1%** | **0.174** | **0.521** | **0.404** | 0.00 ms |
| **Model B: Association Rules Hybrid** | 48.5% | 0.162 | 0.485 | 0.384 | 10.00 ms |

**Analisis:**
* Pada katalog F&B berukuran ringkas (12 menu), **Model A (Popularity Baseline)** unggul tipis (+3.6% Hit Rate@3) karena tingginya *popularity bias*—menu pokok seperti *Nasi* dan menu utama muncul di sebagian besar transaksi sehingga rekomendasi statis sering menebak benar.
* **Model B (Association Rules Hybrid)** menggunakan pembobotan `0.7 * confidence + 0.3 * normalized_lift` untuk memberikan variasi *cross-selling* yang spesifik terhadap konteks keranjang dan hasil pencarian alih-alih selalu menampilkan 3 menu terlaris yang sama.

### Keputusan Model Produksi
* **Smart Search:** Menggunakan **Model B (Hybrid TF-IDF + Fuzzy + Tag)** sebagai *default* produksi karena lonjakan akurasi signifikan dengan latensi sangat rendah.
* **Product Recommendation:** Menggunakan **Model B (Association Rules Hybrid)** dengan mekanisme *fallback* ke *Popularity Baseline* saat keranjang kosong atau kombinasi pasangan belum memenuhi batas minimum (*pair count*), sehingga menyeimbangkan relevansi kontekstual dan *coverage* menu populer.

---

## Pengujian Otomatis

Jalankan seluruh *unit & integration test* API menggunakan `pytest`:

```bash
python -m pytest -v
```

Seluruh 8 skenario pengujian (health check, catalog, recommendation fallback, validasi smart logic, smart search typo, intent search, dan zero-result fallback) berstatus **`PASSED`**.