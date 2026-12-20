/**
 * Pintu masuk driver printer untuk seluruh aplikasi (printerContext, useAutoPrintPoller, adminPage).
 * Logikanya ada di folder ./printer/ (satu class per jalur cetak):
 *
 *   printer/bluetoothPrinter.js         BluetoothPrinter        Web Bluetooth (jalur utama)
 *   printer/rawBtWebSocketTransport.js  RawBtWebSocketTransport RawBT WebSocket (cadangan)
 *   printer/rawBtIntentTransport.js     RawBtIntentTransport    RawBT intent (cadangan, butuh tap)
 *   printer/simulationTransport.js      SimulationTransport     tanpa hardware
 *   printer/receiptPrinter.js           ReceiptPrinter          pilih jalur sesuai transportMode
 *
 * Fungsi di file ini sengaja dipertahankan dengan nama & parameter lama supaya kode pemanggil tidak berubah.
 */
import { BluetoothPrinter } from './printer/bluetoothPrinter.js';
import { RawBtIntentTransport } from './printer/rawBtIntentTransport.js';
import { defaultRawBtWsUrl, RawBtWebSocketTransport } from './printer/rawBtWebSocketTransport.js';
import { ReceiptPrinter } from './printer/receiptPrinter.js';

export { defaultRawBtWsUrl } from './printer/rawBtWebSocketTransport.js';
export { escPosStringToBytes } from './printer/escPosBytes.js';

// Satu sesi Bluetooth untuk seluruh aplikasi: tetap tersambung saat pindah halaman
const bluetoothPrinter = new BluetoothPrinter();
const receiptPrinter = new ReceiptPrinter({ bluetoothPrinter });

// --- Web Bluetooth ---

export const isWebBluetoothSupported = () => bluetoothPrinter.isSupported();

export const getBluetoothPrinterStatus = () => bluetoothPrinter.getStatus();

/** Butuh tap pengguna (aturan Chrome). Cukup 1x per sesi halaman. */
export const connectBluetoothPrinter = (onStatusChange = null) => bluetoothPrinter.connect(onStatusChange);

/** Sambung ulang printer yang sudah dipilih tanpa membuka pemilih perangkat lagi. */
export const reconnectBluetoothPrinter = () => bluetoothPrinter.reconnect();

export const disconnectBluetoothPrinter = () => bluetoothPrinter.disconnect();

export const sendEscPosViaBluetooth = (escPosPayload) => bluetoothPrinter.print(escPosPayload);

// --- RawBT (cadangan) ---

export const testRawBtWebSocket = (wsUrl = defaultRawBtWsUrl, timeoutMs = 2500) =>
  new RawBtWebSocketTransport({ wsUrl }).testConnection(timeoutMs);

export const sendEscPosViaWebSocket = (escPosPayload, wsUrl = defaultRawBtWsUrl, timeoutMs = 5000) =>
  new RawBtWebSocketTransport({ wsUrl, timeoutMs }).print(escPosPayload);

export const sendEscPosViaIntent = (escPosPayload) => new RawBtIntentTransport().print(escPosPayload);

// --- Struk pesanan ---

/** Susun struk ESC/POS dari pesanan lalu cetak lewat jalur transportMode. */
export const sendReceiptToRawBt = (order, options = {}) => receiptPrinter.printOrder(order, options);
