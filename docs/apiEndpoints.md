# Daftar Endpoint API — Chicken Meet Order

Base URL Backend REST API: `/api/v1`  
Base URL AI Service (Internal Backend): `http://ai-service:8000` (lokal: `http://127.0.0.1:8000`)

```text
PUBLIC ENDPOINTS (Tanpa Autentikasi):

ROOT:
GET    /api/v1/                                → Cek status layanan Backend API

MENUS:
GET    /api/v1/menus                           → Ambil daftar katalog menu aktif beserta varian & harga
GET    /api/v1/menus/search?q={keyword}        → Smart Search menu toleran typo (diteruskan ke AI Service)

RECOMMENDATIONS:
POST   /api/v1/recommendations                 → Ambil rekomendasi menu pendamping berdasarkan isi keranjang

ORDERS (Guest Mode Pelanggan):
POST   /api/v1/orders                          → Buat pesanan baru (wajib header Idempotency-Key) + buat PrintJob PENDING
GET    /api/v1/orders/:orderId                 → Ambil detail konfirmasi, nomor antrean, & progress pesanan pelanggan

AUTHENTICATIONS:
POST   /api/v1/authentications                 → Login (Admin / Perangkat Mode Printer) untuk mendapatkan access & refresh token
PUT    /api/v1/authentications                 → Refresh access token menggunakan refresh token aktif

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
PROTECTED ENDPOINTS (Wajib Autentikasi):

ADMIN ORDERS (Role: admin):
GET    /api/v1/admin/orders                    → Ambil daftar seluruh pesanan & status cetak real-time untuk Dashboard Admin
PATCH  /api/v1/admin/orders/:orderId/status    → Perbarui status pesanan (PREPARING / COMPLETED / CANCELLED) + validasi timestamp

ADMIN MENUS (Role: admin):
PATCH  /api/v1/admin/menus/:menuId/availability → Ubah ketersediaan stok menu (Tersedia / Habis)

PRINT JOBS (Role: printer / admin):
GET    /api/v1/print-jobs?status=PENDING       → Polling antrean cetak oleh perangkat HP Android (/printer-mode)
PATCH  /api/v1/print-jobs/:printJobId/status   → Perbarui status cetak (PRINTING / PRINTED / ERROR), retryCount, & errorMessage
POST   /api/v1/print-jobs/:printJobId/reprint  → Picu cetak ulang (fallback reprint 1 klik) dari Dashboard Admin

AUTHENTICATIONS:
DELETE /api/v1/authentications                 → Logout & cabut (revoke) sesi token aktif

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
INTERNAL ENDPOINTS — AI SERVICE (Khusus Backend, Tidak Publik):

NLP:
POST   /nlp/extract                            → Ekstrak catatan pelanggan (maks. 100 karakter) menjadi tag terstruktur

RECOMMENDATIONS:
POST   /recommend                              → Bangkitkan rekomendasi menu pendamping berdasarkan daftar menuId

SMART SEARCH:
GET    /search?q={keyword}                     → Pencocokan nama menu toleran typo menggunakan RapidFuzz

TIPS:
• Seluruh rute pelanggan (/, /orders, /order/:orderId) menggunakan PUBLIC ENDPOINTS (Guest Mode tanpa login)
• POST /api/v1/orders WAJIB menyertakan header: Idempotency-Key: <uniqueKey> untuk mencegah pesanan & struk ganda
• Protected endpoints memerlukan header: Authorization: Bearer <accessToken>
• Rute /admin/* khusus untuk role admin; rute /print-jobs/* digunakan oleh perangkat /printer-mode (dan reprint oleh admin)
• Frontend DILARANG memanggil AI Service secara langsung — seluruh permintaan AI wajib lewat Backend (/api/v1/*)
• Format respons standar Backend: { status, success, message, data }
```
