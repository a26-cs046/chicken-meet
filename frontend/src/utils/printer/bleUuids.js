// UUID layanan GATT umum pada printer thermal BLE 58mm (Eppos, Panda, Zjiang, RPP02N, MPT-II, Gprinter, Xprinter, dll.).
// Chrome hanya mengizinkan service yang terdaftar di sini (optionalServices). Kalau printer baru tidak bisa
// dihubungkan, cek UUID-nya dengan nRF Connect lalu tambahkan (lihat iot/docs/bluetoothSetup.md).
export const blePrinterServiceUuids = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000af30-0000-1000-8000-00805f9b34fb',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
];

// Characteristic tulis yang diutamakan. Kalau tidak ada, dipakai characteristic tulis pertama yang ditemukan.
export const preferredBleWriteCharUuids = new Set([
  '00002af1-0000-1000-8000-00805f9b34fb',
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
  '0000ff02-0000-1000-8000-00805f9b34fb',
  '0000ffe1-0000-1000-8000-00805f9b34fb',
  '49535343-8841-43f4-a8d4-ecbe34729bb3',
  '6e400002-b5a3-f393-e0a9-e50e24dcca9e'
]);

// Ukuran paket aman untuk BLE 4.0 (MTU default 23 byte - 3 byte header)
export const bleSafeChunkSize = 20;
