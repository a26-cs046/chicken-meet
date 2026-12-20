# Daftar Endpoint API — Chicken Meet Order

Base URL Backend REST API: `/api/v1`  
Base URL AI Service (Internal Backend): `http://ai-service:8000` (lokal: `http://127.0.0.1:8000`)

```text
PUBLIC ENDPOINTS (Tanpa Autentikasi):

ROOT:
GET    /api/v1/                                 → Cek status layanan Backend API
GET    /api/v1/store/status                     → Cek status buka/tutup warung (isOpen, closedMessage)

MENUS:
GET    /api/v1/menus                            → Ambil daftar katalog menu aktif beserta varian & harga (data.listMenu)
GET    /api/v1/menus/search?q={keyword}         → Cari menu berdasarkan kata kunci (data.menus)

RECOMMENDATIONS:
POST   /api/v1/recommendations                  → Ambil rekomendasi menu pendamping berdasarkan cartItems

ORDERS (Guest Mode Pelanggan):
POST   /api/v1/image/proofment                  → Unggah gambar bukti bayar QRIS (multipart/form-data, field: proof, maks 5 MB) → data.objectKey
POST   /api/v1/orders                           → Buat pesanan baru (wajib header Idempotency-Key) + buat PrintJob PENDING
GET    /api/v1/orders/:orderId                  → Ambil detail konfirmasi, nomor antrean, & progress pesanan pelanggan

AUTHENTICATIONS:
POST   /api/v1/auth/login                       → Login (role admin / printer) dengan { name, password } → JWT accessToken & refreshToken
PUT    /api/v1/auth/refresh                     → Refresh accessToken menggunakan { refreshToken }
DELETE /api/v1/auth/logout                      → Logout & cabut (revoke) sesi dengan { refreshToken }

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PROTECTED ENDPOINTS (Wajib Autentikasi):

ADMIN ORDERS (Role: admin):
GET    /api/v1/admin/orders                     → Ambil daftar seluruh pesanan & status cetak real-time (query: status, date, printFilter, search)
PATCH  /api/v1/admin/orders/:orderId/status     → Perbarui status pesanan (RECEIVED / PREPARING / COMPLETED / CANCELLED)
GET    /api/v1/orders/:orderId/payment-proof    → Generate presigned URL S3 untuk melihat foto bukti pembayaran QRIS (data.fileLocation)

ADMIN MENUS & STORE (Role: admin):
PATCH  /api/v1/admin/menus/:menuId/availability → Ubah ketersediaan stok menu dengan body { isAvailable }
PATCH  /api/v1/admin/store/status               → Buka / tutup warung dengan body { isOpen, closedMessage? }

PRINT JOBS (Role: printer / admin):
GET    /api/v1/print-jobs?status=PENDING        → Polling antrean cetak oleh HP Android (/printer-mode) → data.listPrintJob
PATCH  /api/v1/print-jobs/:printJobId/status    → Perbarui status cetak (PRINTING / PRINTED / PENDING / ERROR), retryCount, errorMessage, printedAt
POST   /api/v1/print-jobs/:printJobId/reprint   → Picu cetak ulang (khusus role admin) berdasarkan printJobId

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
INTERNAL ENDPOINTS — AI SERVICE (Khusus Backend, Tidak Publik):

HEALTH:
GET    /health                                  → Cek status layanan AI Service

RECOMMENDATIONS, SMART SEARCH & SMART LOGIC (Prefix: /api/v1):
GET    /api/v1/catalog                          → Ambil katalog referensi & bestsellers AI Engine
POST   /api/v1/recommend                        → Bangkitkan rekomendasi Top-K menu pendamping berdasarkan isi keranjang
POST   /api/v1/analyze                          → Validasi Smart Logic (keputusan auto-print) + rekomendasi menu sekaligus
POST   /api/v1/search                           → Smart Search toleran typo (RapidFuzz + TF-IDF) terintegrasi rekomendasi

NLP ORDER EXTRACTION (Prefix: /api/v1):
POST   /api/v1/extract-note                     → Ekstrak catatan pelanggan (Gemini API + fallback Regex) menjadi tag terstruktur

TIPS:
• Seluruh rute pelanggan (/, /orders, /order/:orderId) menggunakan PUBLIC ENDPOINTS (Guest Mode tanpa login)
• POST /api/v1/orders WAJIB menyertakan header: Idempotency-Key: <uniqueKey> dan payload camelCase (tableNumber hanya boleh dikirim saat DINE_IN + CASH)
• POST /api/v1/orders otomatis ditolak (403) ketika status warung ditutup (isOpen = false via PATCH /api/v1/admin/store/status)
• Protected endpoints memerlukan header: Authorization: Bearer <accessToken>
• Rute /admin/* khusus untuk role admin; rute /print-jobs/* digunakan oleh role printer & admin (reprint khusus admin)
• Frontend DILARANG memanggil AI Service secara langsung — seluruh permintaan AI wajib lewat Backend (/api/v1/*)
• Untuk pembayaran QRIS, frontend mengunggah gambar ke POST /api/v1/image/proofment terlebih dulu lalu mengirim data.objectKey sebagai paymentProofName saat POST /api/v1/orders
• Format respons standar Backend: { status, success, message, data }
```
