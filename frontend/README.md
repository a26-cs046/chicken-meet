# Chicken Meet Order — Frontend (`frontend/`)

Antarmuka web responsif (*mobile-first* & desktop) berbasis **React 19 + Vite 6 + Tailwind CSS v4** untuk pelanggan, admin warung, dan konsol cetak thermal 58 mm.

---

## Area Routing

| Rute | Akses | Fungsi |
| :--- | :--- | :--- |
| `/` | Publik (Guest) | Katalog 39 menu, pencarian toleran *typo*, popup varian sambal/nasi, keranjang, & checkout |
| `/orders` | Publik (Guest) | Daftar **Pesanan Saya** tersimpan per perangkat |
| `/order/:orderId` | Publik (Guest) | Status & progress pesanan *real-time* (polling tiap 5 detik) |
| `/admin/login` | Publik | Halaman login JWT Admin Warung |
| `/admin` | Admin (JWT) | Daftar pesanan aktif + tombol **Selesai** besar, koneksi **Printer Bluetooth 1-klik**, tombol **Buka/Tutup Warung**, & toggle **Stok Menu** |
| `/printer-mode/login` | Publik | Halaman login JWT perangkat printer terpisah |
| `/printer-mode` | Printer (JWT) | Konsol cetak dedikasi (Web Bluetooth BLE, RawBT fallback, preview & ekspor PNG struk 58 mm) |

---

## Menjalankan Secara Lokal

1. Instal dependensi:
   ```bash
   npm install
   ```
2. *(Opsional)* Salin `.env.example` menjadi `.env`:
   ```env
   VITE_API_BASE_URL=/api/v1
   VITE_USE_BACKEND_API=true
   ```
   > Saat `npm run dev`, Vite otomatis mem-proxy `/api/*` ke `http://localhost:4000` dan membuka `host: 0.0.0.0:5173` agar bisa diakses langsung dari HP di Wi-Fi yang sama.
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```

---

## Pengujian & Build

```bash
# Jalankan 26 unit test (aturan bisnis, fuzzy search, NLP, API mapper, ESC/POS, Web Bluetooth)
npm test

# Build produksi ke folder dist/
npm run build
```

---

## Deploy ke Vercel

1. Import repo di Vercel dan set **Root Directory** ke **`frontend`**.
2. Framework Preset: **Vite** (`npm run build` → output `dist`).
3. Tambahkan Environment Variables (centang **Production**):
   ```env
   VITE_API_BASE_URL=https://<domain-backend>/api/v1
   VITE_USE_BACKEND_API=true
   ```
4. [`vercel.json`](./vercel.json) sudah mengatur:
   - *Reverse proxy* `/api/v1/:path*` → backend produksi (mencegah error 405 & CORS).
   - SPA fallback `/(.*)` → `/index.html` (mencegah error 404 saat refresh di `/admin`, `/orders`, atau `/printer-mode`).
5. Setelah live dengan **HTTPS**, fitur **Web Bluetooth** langsung aktif di Chrome Android tanpa perlu `chrome://flags`.
