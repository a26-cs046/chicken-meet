import { buildEscPosReceipt, buildRawBtIntentUrl } from './escPosBuilder.js';

export const defaultRawBtWsUrl =
  import.meta.env?.VITE_RAWBT_WS_URL || 'ws://127.0.0.1:40213/';

// Daftar UUID layanan GATT umum pada printer thermal BLE 58mm (Eppos, Panda, Zjiang, RPP02N, MPT-II, Gprinter, Xprinter, dll.)
const blePrinterServiceUuids = [
  '000018f0-0000-1000-8000-00805f9b34fb',
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '0000ff00-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
  '0000ae30-0000-1000-8000-00805f9b34fb',
  '0000af30-0000-1000-8000-00805f9b34fb',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e'
];

const preferredBleWriteCharUuids = new Set([
  '00002af1-0000-1000-8000-00805f9b34fb',
  'bef8d6c9-9c21-4c9e-b632-bd58c1009f9f',
  '0000ff02-0000-1000-8000-00805f9b34fb',
  '0000ffe1-0000-1000-8000-00805f9b34fb',
  '49535343-8841-43f4-a8d4-ecbe34729bb3',
  '6e400002-b5a3-f393-e0a9-e50e24dcca9e'
]);

const bleSafeChunkSize = 20;

const bleSession = {
  device: null,
  server: null,
  characteristic: null,
  deviceName: null,
  serviceUuid: null,
  characteristicUuid: null,
  disconnectListener: null,
  onStatusChangeCallback: null,
  isManualDisconnect: false,
  isReconnecting: false,
  reconnectTimerId: null,
  reconnectPromise: null,
  writeChain: Promise.resolve()
};

function sleepMs(durationMs) {
  return new Promise((resolve) => window.setTimeout(resolve, durationMs));
}

function notifyBleStatusChange() {
  if (typeof bleSession.onStatusChangeCallback === 'function') {
    bleSession.onStatusChangeCallback(getBluetoothPrinterStatus());
  }
}

function clearScheduledReconnect() {
  if (bleSession.reconnectTimerId) {
    window.clearTimeout(bleSession.reconnectTimerId);
    bleSession.reconnectTimerId = null;
  }
}

export function isWebBluetoothSupported() {
  return typeof navigator !== 'undefined' && Boolean(navigator.bluetooth);
}

export function getBluetoothPrinterStatus() {
  const connected = Boolean(
    bleSession.device && bleSession.device.gatt?.connected && bleSession.characteristic
  );
  return {
    connected,
    reconnecting: bleSession.isReconnecting,
    hasPairedDevice: Boolean(bleSession.device),
    deviceName: bleSession.deviceName,
    serviceUuid: bleSession.serviceUuid,
    characteristicUuid: bleSession.characteristicUuid
  };
}

async function discoverWritableCharacteristic(server) {
  let services = [];

  try {
    services = await server.getPrimaryServices();
  } catch {
    services = [];
  }

  if (services.length === 0) {
    for (const serviceUuid of blePrinterServiceUuids) {
      try {
        const service = await server.getPrimaryService(serviceUuid);
        if (service) services.push(service);
      } catch {
        // Layanan tidak tersedia pada printer ini
      }
    }
  }

  let fallbackMatch = null;

  for (const service of services) {
    let characteristics = [];
    try {
      characteristics = await service.getCharacteristics();
    } catch {
      continue;
    }

    for (const characteristic of characteristics) {
      const props = characteristic.properties || {};
      const isWritable = Boolean(props.write || props.writeWithoutResponse);
      if (!isWritable) continue;

      if (preferredBleWriteCharUuids.has(String(characteristic.uuid).toLowerCase())) {
        return {
          serviceUuid: service.uuid,
          characteristic
        };
      }

      if (!fallbackMatch) {
        fallbackMatch = {
          serviceUuid: service.uuid,
          characteristic
        };
      }
    }
  }

  return fallbackMatch;
}

async function ensureBluetoothConnected(maxAttempts = 3) {
  if (!bleSession.device || !bleSession.device.gatt) {
    throw new Error('Printer Web Bluetooth belum dihubungkan. Klik "Hubungkan Printer" dulu.');
  }

  if (bleSession.device.gatt.connected && bleSession.characteristic) {
    return getBluetoothPrinterStatus();
  }

  if (bleSession.reconnectPromise) {
    return bleSession.reconnectPromise;
  }

  bleSession.isReconnecting = true;
  notifyBleStatusChange();

  bleSession.reconnectPromise = (async () => {
    let lastError = null;
    const retryDelaysMs = [350, 900, 1800];

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (bleSession.isManualDisconnect || !bleSession.device) {
        break;
      }

      try {
        const server = bleSession.device.gatt.connected
          ? bleSession.device.gatt
          : await bleSession.device.gatt.connect();
        const discovered = await discoverWritableCharacteristic(server);

        if (!discovered) {
          throw new Error('Karakteristik tulis ESC/POS tidak ditemukan saat menyambung ulang.');
        }

        bleSession.server = server;
        bleSession.characteristic = discovered.characteristic;
        bleSession.serviceUuid = discovered.serviceUuid;
        bleSession.characteristicUuid = discovered.characteristic.uuid;
        bleSession.isReconnecting = false;
        notifyBleStatusChange();
        return getBluetoothPrinterStatus();
      } catch (error) {
        lastError = error;
        if (attempt < maxAttempts - 1) {
          await sleepMs(retryDelaysMs[attempt] || 1500);
        }
      }
    }

    bleSession.isReconnecting = false;
    notifyBleStatusChange();
    throw lastError || new Error('Gagal menyambungkan ulang printer Web Bluetooth.');
  })();

  try {
    return await bleSession.reconnectPromise;
  } finally {
    bleSession.reconnectPromise = null;
  }
}

function scheduleBackgroundReconnect() {
  if (bleSession.isManualDisconnect || !bleSession.device || bleSession.reconnectPromise) {
    return;
  }

  clearScheduledReconnect();
  bleSession.isReconnecting = true;
  notifyBleStatusChange();

  bleSession.reconnectTimerId = window.setTimeout(async () => {
    bleSession.reconnectTimerId = null;
    try {
      await ensureBluetoothConnected(3);
    } catch {
      // Tetap simpan referensi perangkat agar bisa auto-reconnect lagi saat order baru masuk
    }
  }, 800);
}

/**
 * Menyambungkan ulang perangkat BLE yang sudah pernah dipilih tanpa membuka popup picker lagi.
 */
export async function reconnectBluetoothPrinter() {
  bleSession.isManualDisconnect = false;
  clearScheduledReconnect();
  return ensureBluetoothConnected(3);
}

/**
 * Menghubungkan printer thermal BLE 58mm secara langsung lewat Web Bluetooth API.
 * Cukup dilakukan 1x saat sesi dibuka; cetak berikutnya otomatis tanpa popup.
 */
export async function connectBluetoothPrinter(onStatusChange = null) {
  if (!isWebBluetoothSupported()) {
    const isSecure = typeof window !== 'undefined' ? window.isSecureContext : false;
    if (!isSecure) {
      throw new Error(
        'Web Bluetooth butuh HTTPS atau localhost (atau aktifkan Chrome flag untuk IP lokal).'
      );
    }
    throw new Error('Browser ini tidak mendukung Web Bluetooth. Gunakan Google Chrome.');
  }

  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: blePrinterServiceUuids
  });

  if (!device || !device.gatt) {
    throw new Error('Perangkat Bluetooth yang dipilih tidak mendukung koneksi GATT (BLE).');
  }

  // Lepaskan listener perangkat lama jika ada
  clearScheduledReconnect();
  if (bleSession.device && bleSession.disconnectListener) {
    bleSession.device.removeEventListener('gattserverdisconnected', bleSession.disconnectListener);
  }

  bleSession.isManualDisconnect = false;
  const server = await device.gatt.connect();
  const discovered = await discoverWritableCharacteristic(server);

  if (!discovered) {
    try {
      server.disconnect();
    } catch {
      // Abaikan error disconnect
    }
    throw new Error(
      'Karakteristik tulis ESC/POS tidak ditemukan pada perangkat ini. Pastikan printer mendukung Bluetooth BLE (bukan hanya Bluetooth Classic SPP).'
    );
  }

  const disconnectHandler = () => {
    bleSession.server = null;
    bleSession.characteristic = null;

    if (bleSession.isManualDisconnect) {
      bleSession.isReconnecting = false;
      notifyBleStatusChange();
      return;
    }

    scheduleBackgroundReconnect();
  };

  device.addEventListener('gattserverdisconnected', disconnectHandler);

  bleSession.device = device;
  bleSession.server = server;
  bleSession.characteristic = discovered.characteristic;
  bleSession.deviceName = device.name || 'Printer Thermal BLE';
  bleSession.serviceUuid = discovered.serviceUuid;
  bleSession.characteristicUuid = discovered.characteristic.uuid;
  bleSession.disconnectListener = disconnectHandler;
  bleSession.onStatusChangeCallback = onStatusChange;
  bleSession.isReconnecting = false;

  const status = getBluetoothPrinterStatus();
  notifyBleStatusChange();
  return status;
}

export function disconnectBluetoothPrinter() {
  bleSession.isManualDisconnect = true;
  bleSession.isReconnecting = false;
  clearScheduledReconnect();

  if (bleSession.device && bleSession.disconnectListener) {
    bleSession.device.removeEventListener('gattserverdisconnected', bleSession.disconnectListener);
  }
  if (bleSession.device?.gatt?.connected) {
    try {
      bleSession.device.gatt.disconnect();
    } catch {
      // Abaikan error disconnect
    }
  }
  bleSession.device = null;
  bleSession.server = null;
  bleSession.characteristic = null;
  bleSession.deviceName = null;
  bleSession.serviceUuid = null;
  bleSession.characteristicUuid = null;
  bleSession.disconnectListener = null;
  bleSession.onStatusChangeCallback = null;
  return getBluetoothPrinterStatus();
}

async function writeChunkToCharacteristic(characteristic, chunk) {
  const props = characteristic.properties || {};

  if (props.write && typeof characteristic.writeValueWithResponse === 'function') {
    await characteristic.writeValueWithResponse(chunk);
    return;
  }

  if (props.writeWithoutResponse && typeof characteristic.writeValueWithoutResponse === 'function') {
    await characteristic.writeValueWithoutResponse(chunk);
    return;
  }

  if (typeof characteristic.writeValue === 'function') {
    await characteristic.writeValue(chunk);
    return;
  }

  throw new Error('Karakteristik BLE tidak menyediakan metode tulis yang didukung.');
}

async function writeBytesWithChunking(characteristic, bytes, chunkSize = bleSafeChunkSize) {
  const props = characteristic.properties || {};
  // Jeda stabil mencegah buffer overflow pada printer 58mm BLE 4.0
  const delayMs = props.write ? 10 : 22;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.slice(offset, offset + chunkSize);
    await writeChunkToCharacteristic(characteristic, chunk);
    if (offset + chunkSize < bytes.length) {
      await sleepMs(delayMs);
    }
  }
}

/**
 * Mengirim byte ESC/POS langsung ke printer thermal BLE via Web Bluetooth (Zero-Touch).
 * Menggunakan antrean berurutan, paket aman 20 byte, dan auto-reconnect jika printer sempat sleep.
 */
export async function sendEscPosViaBluetooth(escPosPayload) {
  if (!bleSession.device) {
    throw new Error('Printer Web Bluetooth belum dihubungkan. Klik "Hubungkan Printer" dulu.');
  }

  const runPrintJob = async () => {
    const startedAt = performance.now();
    const bytes = escPosStringToBytes(escPosPayload);

    clearScheduledReconnect();
    await ensureBluetoothConnected(3);

    try {
      await writeBytesWithChunking(bleSession.characteristic, bytes, bleSafeChunkSize);
    } catch {
      // Jika GATT baru putus saat mulai kirim, sambung ulang bersih lalu coba kirim 1x lagi
      try {
        if (bleSession.device?.gatt?.connected) {
          bleSession.device.gatt.disconnect();
        }
      } catch {
        // Abaikan error reset koneksi
      }
      bleSession.server = null;
      bleSession.characteristic = null;
      await sleepMs(400);
      await ensureBluetoothConnected(3);
      await writeBytesWithChunking(bleSession.characteristic, bytes, bleSafeChunkSize);
    }

    const durationSec = Number(((performance.now() - startedAt) / 1000).toFixed(1));
    return {
      ok: true,
      transport: 'bluetooth',
      deviceName: bleSession.deviceName,
      durationSec: Math.max(0.3, durationSec)
    };
  };

  // Serialisasi antrean tulis agar 2 pesanan berdekatan tidak saling menimpa byte di BLE
  const queuedExecution = bleSession.writeChain.then(runPrintJob, runPrintJob);
  bleSession.writeChain = queuedExecution.catch(() => {});
  return queuedExecution;
}

/**
 * Mengonversi string perintah ESC/POS (termasuk byte kontrol 0x1B / 0x1D / 0x00)
 * menjadi Uint8Array biner murni untuk dikirim ke RawBT WebSocket Server.
 */
export function escPosStringToBytes(escPosPayload) {
  const source = String(escPosPayload || '');
  const bytes = new Uint8Array(source.length);
  for (let i = 0; i < source.length; i += 1) {
    bytes[i] = source.charCodeAt(i) & 0xff;
  }
  return bytes;
}

/**
 * Mengecek apakah RawBT Local WebSocket Server aktif pada alamat yang dikonfigurasi.
 */
export function testRawBtWebSocket(wsUrl = defaultRawBtWsUrl, timeoutMs = 2500) {
  return new Promise((resolve) => {
    if (typeof WebSocket === 'undefined') {
      resolve({ connected: false, error: 'Browser tidak mendukung WebSocket.' });
      return;
    }

    let settled = false;
    let socket = null;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (socket && socket.readyState === WebSocket.OPEN) {
        try {
          socket.close(1000, 'Ping selesai');
        } catch {
          // Abaikan error penutupan
        }
      }
      resolve(result);
    };

    const timer = window.setTimeout(() => {
      finish({
        connected: false,
        error: `Timeout koneksi ke ${wsUrl}. Pastikan RawBT WebSocket Server aktif.`
      });
    }, timeoutMs);

    try {
      socket = new WebSocket(wsUrl);
      socket.binaryType = 'arraybuffer';

      socket.onopen = () => {
        finish({ connected: true, error: null });
      };

      socket.onerror = () => {
        finish({
          connected: false,
          error: `Tidak dapat terhubung ke ${wsUrl}. Pastikan RawBT WebSocket aktif di HP Android.`
        });
      };
    } catch (error) {
      finish({
        connected: false,
        error: error?.message || 'Gagal membuka koneksi WebSocket RawBT.'
      });
    }
  });
}

/**
 * Mengirim perintah biner ESC/POS langsung ke RawBT WebSocket Server (ws://127.0.0.1:40213/)
 * tanpa membuka popup atau keluar dari tab Chrome (Zero-Touch Auto-Print).
 */
export function sendEscPosViaWebSocket(
  escPosPayload,
  wsUrl = defaultRawBtWsUrl,
  timeoutMs = 5000
) {
  return new Promise((resolve, reject) => {
    if (typeof WebSocket === 'undefined') {
      reject(new Error('Browser tidak mendukung WebSocket.'));
      return;
    }

    let settled = false;
    let socket = null;
    const startedAt = performance.now();

    const finishSuccess = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      const durationSec = Number(((performance.now() - startedAt) / 1000).toFixed(1));
      resolve({ ok: true, transport: 'websocket', durationSec: Math.max(0.2, durationSec) });
    };

    const finishError = (message) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (socket) {
        try {
          socket.close();
        } catch {
          // Abaikan error penutupan
        }
      }
      reject(new Error(message));
    };

    const timer = window.setTimeout(() => {
      finishError(`Koneksi ke RawBT WebSocket (${wsUrl}) timeout.`);
    }, timeoutMs);

    try {
      socket = new WebSocket(wsUrl);
      socket.binaryType = 'arraybuffer';

      socket.onopen = () => {
        try {
          const binaryBytes = escPosStringToBytes(escPosPayload);
          socket.send(binaryBytes);
          window.setTimeout(() => {
            try {
              socket.close(1000, 'Work complete');
            } catch {
              // Abaikan error penutupan
            }
            finishSuccess();
          }, 180);
        } catch (sendError) {
          finishError(sendError?.message || 'Gagal mengirim byte ESC/POS ke RawBT.');
        }
      };

      socket.onerror = () => {
        finishError(
          `Gagal terhubung ke RawBT WebSocket (${wsUrl}). Pastikan server lokal RawBT aktif.`
        );
      };
    } catch (initError) {
      finishError(initError?.message || 'Gagal menginisialisasi WebSocket RawBT.');
    }
  });
}

/**
 * Mengirim perintah ESC/POS melalui URL Intent rawbt:base64,... (standar RawBT Android).
 */
export function sendEscPosViaIntent(escPosPayload) {
  const intentUrl = buildRawBtIntentUrl(escPosPayload);
  window.location.href = intentUrl;
  return { ok: true, transport: 'intent', durationSec: 1.2 };
}

/**
 * Dispatcher terpadu pengiriman struk ESC/POS:
 * - 'bluetooth' : Web Bluetooth langsung ke printer BLE 58mm (Zero-Touch tanpa RawBT)
 * - 'websocket' : Zero-touch via RawBT WebSocket ws://127.0.0.1:40213/
 * - 'intent'    : URL scheme rawbt:base64,...
 * - 'simulation': Simulasi UI lokal (tanpa hardware fisik)
 */
export async function sendReceiptToRawBt(
  order,
  { transportMode = 'websocket', wsUrl = defaultRawBtWsUrl } = {}
) {
  const escPosPayload = buildEscPosReceipt(order);
  if (!escPosPayload) {
    throw new Error('Payload struk ESC/POS kosong.');
  }

  if (transportMode === 'simulation') {
    await new Promise((resolve) => window.setTimeout(resolve, 1400));
    return { ok: true, transport: 'simulation', durationSec: 1.4 };
  }

  if (transportMode === 'bluetooth') {
    return sendEscPosViaBluetooth(escPosPayload);
  }

  if (transportMode === 'intent') {
    return sendEscPosViaIntent(escPosPayload);
  }

  return sendEscPosViaWebSocket(escPosPayload, wsUrl);
}
