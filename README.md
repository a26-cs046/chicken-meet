Chicken Meet — AI Service

Layanan AI (Tim A26-CS046) untuk proyek Chicken Meet (Warung Mercon & Chicken Meet). Modul ini menangani ekstraksi catatan pesanan menggunakan NLP (Gemini API + Regex Fallback) serta rekomendasi menu berbasis FastAPI.

Fitur Utama

NLP Order Extraction (POST /api/v1/extract-note)

Merapikan catatan mentah pembeli (bahasa gaul/singkatan) menjadi teks terstruktur dengan pemisah |.

Menghasilkan extracted_tags dengan format KATEGORI:NILAI (contoh: PORSI:NASI_SETENGAH, SAMBAL:DIPISAH).

Dilengkapi mekanisme fallback berbasis Regex jika Gemini API gagal atau mengalami timeout.

Batch Order Extraction (POST /api/v1/extract-note/batch)

Mendukung pemrosesan multi-menu dalam satu pesanan (order_id) sekaligus (1 sampai 100 macam menu).

Menghitung otomatis total_menu dan total_quantity (akumulasi seluruh porsi).

Recommendation Engine

Modul rekomendasi menu dan smart logic yang terdaftar pada router layanan AI.

Struktur Folder

chicken-meet/
├── .env.example                 # Template konfigurasi terpusat (root)
├── .env                         # File environment lokal (diabaikan oleh Git)
└── ai-service/
    ├── app/
    │   ├── main.py              # Entrypoint FastAPI & pendaftaran router
    │   ├── routes/
    │   │   ├── nlp_routes.py    # Endpoint /extract-note & /extract-note/batch
    │   │   └── recommendation_route.py
    │   ├── schemas/
    │   │   ├── __init__.py
    │   │   └── nlp_schema.py    # Skema Pydantic (satuan & batch)
    │   └── services/
    │       └── nlp_extractor.py # Logika Gemini API (gemini-3.5-flash-lite) & Regex
    ├── requirements.txt
    └── README.md


Konfigurasi Environment (.env)

Proyek ini menggunakan satu file .env terpusat di root repositori (chicken-meet/.env).

Salin .env.example di root menjadi .env:

cp .env.example .env


Pastikan variabel untuk AI Service berikut sudah terisi dengan benar:

AI_SERVICE_PORT=8000
GEMINI_API_KEY=isi_api_key_gemini_baru_anda
GEMINI_MODEL=gemini-3.5-flash-lite


(Jangan pernah melakukan git push pada file .env yang berisi API Key asli.)

Cara Menjalankan (Git Bash)

Masuk ke folder root proyek (wajib pakai tanda kutip jika path mengandung spasi), aktifkan virtual environment .venv, lalu masuk ke ai-service/:

cd "/d/SEMESTER 5/Capstone/chicken-meet"
source .venv/Scripts/activate
cd ai-service


(Pastikan tanda (.venv) muncul di prompt terminal.)

Instal dependensi jika belum terpasang:

pip install -r requirements.txt


Jalankan server FastAPI:

uvicorn app.main:app --reload --port 8000


Buka dokumentasi interaktif (Swagger UI) di browser:

Swagger UI: http://127.0.0.1:8000/docs

Health Check: http://127.0.0.1:8000/health

Contoh Payload Batch (POST /api/v1/extract-note/batch)

Gunakan contoh berikut di Swagger UI untuk menguji ekstraksi beberapa menu sekaligus dalam satu pesanan:

{
  "order_id": "ORD-0201",
  "items": [
    {
      "item_name": "Ceker Mercon",
      "quantity": 2,
      "raw_note": "yg satu pedes banget, satunya sedeng aja, sambel dipisah ya bang"
    },
    {
      "item_name": "Sayap Mercon 3 + Nasi",
      "quantity": 3,
      "raw_note": "nasinya stgh aja 1 org, sisanya normal, sambel jgn dicampur"
    },
    {
      "item_name": "4pcs Chicken Wings + Nasi",
      "quantity": 2,
      "raw_note": ""
    },
    {
      "item_name": "Teh Pucuk",
      "quantity": 4,
      "raw_note": "2 dingin banget, 2 suhu ruang ga pake es"
    }
  ]
}


Catatan Integrasi Tim

Model Gemini: Menggunakan gemini-3.5-flash-lite (menggantikan gemini-2.0-flash yang sudah dihentikan).

Timeout Backend vs AI: Pastikan nilai AI_TIMEOUT_MS di Backend (port 4000) disesuaikan jika memanggil endpoint /extract-note/batch karena proses ekstraksi berjalan berurutan per item menu.