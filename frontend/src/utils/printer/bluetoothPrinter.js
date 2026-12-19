import { bleSafeChunkSize, blePrinterServiceUuids, preferredBleWriteCharUuids } from './bleUuids.js';
import { escPosStringToBytes } from './escPosBytes.js';

const sleepMs = (durationMs) => new Promise((resolve) => setTimeout(resolve, durationMs));
const reconnectRetryDelaysMs = [350, 900, 1800];
const backgroundReconnectDelayMs = 800;
const notPairedMessage = 'Printer Web Bluetooth belum dihubungkan. Klik "Hubungkan Printer" dulu.';

/**
 * Printer thermal BLE 58mm lewat Web Bluetooth (Chrome).
 * - connect(): 1x tap "Hubungkan Printer" (aturan Chrome), lalu sesi disimpan
 * - print(): kirim ESC/POS per 20 byte, berurutan, dan sambung ulang otomatis kalau putus
 *
 * Satu instance = satu printer. Aplikasi memakai satu instance bersama (lihat rawBtBridge.js),
 * karena sesi Bluetooth harus tetap hidup saat pindah halaman.
 */
export class BluetoothPrinter {
  #getBluetooth;
  #device = null;
  #characteristic = null;
  #deviceName = null;
  #serviceUuid = null;
  #characteristicUuid = null;
  #disconnectListener = null;
  #onStatusChange = null;
  #isManualDisconnect = false;
  #isReconnecting = false;
  #reconnectTimerId = null;
  #reconnectPromise = null;
  #writeChain = Promise.resolve();

  /**
   * @param {{ getBluetooth?: () => Bluetooth | undefined }} [options] sumber navigator.bluetooth (bisa diganti saat test)
   */
  constructor({ getBluetooth = () => globalThis.navigator?.bluetooth } = {}) {
    this.#getBluetooth = getBluetooth;
  }

  isSupported() {
    return Boolean(this.#getBluetooth());
  }

  getStatus() {
    const connected = Boolean(this.#device && this.#device.gatt?.connected && this.#characteristic);
    return {
      connected,
      reconnecting: this.#isReconnecting,
      hasPairedDevice: Boolean(this.#device),
      deviceName: this.#deviceName,
      serviceUuid: this.#serviceUuid,
      characteristicUuid: this.#characteristicUuid
    };
  }

  /**
   * Buka pemilih perangkat Chrome dan sambungkan printer. Harus dipanggil dari tap pengguna.
   */
  async connect(onStatusChange = null) {
    if (!this.isSupported()) {
      if (!globalThis.isSecureContext) {
        throw new Error(
          'Web Bluetooth butuh HTTPS atau localhost (atau aktifkan Chrome flag untuk IP lokal).'
        );
      }
      throw new Error('Browser ini tidak mendukung Web Bluetooth. Gunakan Google Chrome.');
    }

    const device = await this.#getBluetooth().requestDevice({
      acceptAllDevices: true,
      optionalServices: blePrinterServiceUuids
    });

    if (!device || !device.gatt) {
      throw new Error('Perangkat Bluetooth yang dipilih tidak mendukung koneksi GATT (BLE).');
    }

    // Lepaskan listener perangkat lama jika ada
    this.#clearScheduledReconnect();
    if (this.#device && this.#disconnectListener) {
      this.#device.removeEventListener('gattserverdisconnected', this.#disconnectListener);
    }

    this.#isManualDisconnect = false;
    const server = await device.gatt.connect();
    const discovered = await BluetoothPrinter.#discoverWritableCharacteristic(server);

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

    const disconnectHandler = () => this.#handleGattDisconnected();
    device.addEventListener('gattserverdisconnected', disconnectHandler);

    this.#device = device;
    this.#useCharacteristic(discovered);
    this.#deviceName = device.name || 'Printer Thermal BLE';
    this.#disconnectListener = disconnectHandler;
    this.#onStatusChange = onStatusChange;
    this.#isReconnecting = false;

    const status = this.getStatus();
    this.#notifyStatusChange();
    return status;
  }

  /**
   * Sambungkan ulang printer yang sudah pernah dipilih, tanpa membuka pemilih perangkat lagi.
   */
  async reconnect() {
    this.#isManualDisconnect = false;
    this.#clearScheduledReconnect();
    return this.#ensureConnected(3);
  }

  /** Putus manual (tombol "Putuskan"): tidak ada sambung ulang otomatis. */
  disconnect() {
    this.#isManualDisconnect = true;
    this.#isReconnecting = false;
    this.#clearScheduledReconnect();

    if (this.#device && this.#disconnectListener) {
      this.#device.removeEventListener('gattserverdisconnected', this.#disconnectListener);
    }
    if (this.#device?.gatt?.connected) {
      try {
        this.#device.gatt.disconnect();
      } catch {
        // Abaikan error disconnect
      }
    }
    this.#device = null;
    this.#characteristic = null;
    this.#deviceName = null;
    this.#serviceUuid = null;
    this.#characteristicUuid = null;
    this.#disconnectListener = null;
    this.#onStatusChange = null;
    return this.getStatus();
  }

  /**
   * Kirim byte ESC/POS ke printer. Struk yang dikirim bersamaan diantrekan berurutan
   * supaya byte-nya tidak bercampur di BLE.
   */
  async print(escPosPayload) {
    if (!this.#device) {
      throw new Error(notPairedMessage);
    }

    const runPrintJob = () => this.#printNow(escPosPayload);
    const queuedExecution = this.#writeChain.then(runPrintJob, runPrintJob);
    this.#writeChain = queuedExecution.catch(() => {});
    return queuedExecution;
  }

  async #printNow(escPosPayload) {
    const startedAt = performance.now();
    const bytes = escPosStringToBytes(escPosPayload);

    this.#clearScheduledReconnect();
    await this.#ensureConnected(3);

    try {
      await this.#writeBytesWithChunking(bytes);
    } catch {
      // Jika GATT baru putus saat mulai kirim, sambung ulang bersih lalu coba kirim 1x lagi
      try {
        if (this.#device?.gatt?.connected) {
          this.#device.gatt.disconnect();
        }
      } catch {
        // Abaikan error reset koneksi
      }
      this.#characteristic = null;
      await sleepMs(400);
      await this.#ensureConnected(3);
      await this.#writeBytesWithChunking(bytes);
    }

    const durationSec = Number(((performance.now() - startedAt) / 1000).toFixed(1));
    return {
      ok: true,
      transport: 'bluetooth',
      deviceName: this.#deviceName,
      durationSec: Math.max(0.3, durationSec)
    };
  }

  #handleGattDisconnected() {
    this.#characteristic = null;

    if (this.#isManualDisconnect) {
      this.#isReconnecting = false;
      this.#notifyStatusChange();
      return;
    }

    this.#scheduleBackgroundReconnect();
  }

  #useCharacteristic({ serviceUuid, characteristic }) {
    this.#characteristic = characteristic;
    this.#serviceUuid = serviceUuid;
    this.#characteristicUuid = characteristic.uuid;
  }

  #notifyStatusChange() {
    if (typeof this.#onStatusChange === 'function') {
      this.#onStatusChange(this.getStatus());
    }
  }

  #clearScheduledReconnect() {
    if (this.#reconnectTimerId) {
      clearTimeout(this.#reconnectTimerId);
      this.#reconnectTimerId = null;
    }
  }

  async #ensureConnected(maxAttempts = 3) {
    if (!this.#device || !this.#device.gatt) {
      throw new Error(notPairedMessage);
    }

    if (this.#device.gatt.connected && this.#characteristic) {
      return this.getStatus();
    }

    if (this.#reconnectPromise) {
      return this.#reconnectPromise;
    }

    this.#isReconnecting = true;
    this.#notifyStatusChange();
    this.#reconnectPromise = this.#reconnectWithRetry(maxAttempts);

    try {
      return await this.#reconnectPromise;
    } finally {
      this.#reconnectPromise = null;
    }
  }

  async #reconnectWithRetry(maxAttempts) {
    let lastError = null;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      if (this.#isManualDisconnect || !this.#device) {
        break;
      }

      try {
        const server = this.#device.gatt.connected
          ? this.#device.gatt
          : await this.#device.gatt.connect();
        const discovered = await BluetoothPrinter.#discoverWritableCharacteristic(server);

        if (!discovered) {
          throw new Error('Karakteristik tulis ESC/POS tidak ditemukan saat menyambung ulang.');
        }

        this.#useCharacteristic(discovered);
        this.#isReconnecting = false;
        this.#notifyStatusChange();
        return this.getStatus();
      } catch (error) {
        lastError = error;
        if (attempt < maxAttempts - 1) {
          await sleepMs(reconnectRetryDelaysMs[attempt] || 1500);
        }
      }
    }

    this.#isReconnecting = false;
    this.#notifyStatusChange();
    throw lastError || new Error('Gagal menyambungkan ulang printer Web Bluetooth.');
  }

  #scheduleBackgroundReconnect() {
    if (this.#isManualDisconnect || !this.#device || this.#reconnectPromise) {
      return;
    }

    this.#clearScheduledReconnect();
    this.#isReconnecting = true;
    this.#notifyStatusChange();

    this.#reconnectTimerId = setTimeout(async () => {
      this.#reconnectTimerId = null;
      try {
        await this.#ensureConnected(3);
      } catch {
        // Tetap simpan referensi perangkat agar bisa auto-reconnect lagi saat order baru masuk
      }
    }, backgroundReconnectDelayMs);
  }

  async #writeBytesWithChunking(bytes, chunkSize = bleSafeChunkSize) {
    const characteristic = this.#characteristic;
    const props = characteristic.properties || {};
    // Jeda stabil mencegah buffer overflow pada printer 58mm BLE 4.0
    const delayMs = props.write ? 10 : 22;

    for (let offset = 0; offset < bytes.length; offset += chunkSize) {
      const chunk = bytes.slice(offset, offset + chunkSize);
      await BluetoothPrinter.#writeChunk(characteristic, chunk);
      if (offset + chunkSize < bytes.length) {
        await sleepMs(delayMs);
      }
    }
  }

  static async #writeChunk(characteristic, chunk) {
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

  // Cari characteristic yang bisa ditulis: yang ada di daftar favorit dulu, kalau tidak ada pakai yang pertama
  static async #discoverWritableCharacteristic(server) {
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
          return { serviceUuid: service.uuid, characteristic };
        }

        if (!fallbackMatch) {
          fallbackMatch = { serviceUuid: service.uuid, characteristic };
        }
      }
    }

    return fallbackMatch;
  }
}
