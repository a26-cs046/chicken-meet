import test from 'node:test';
import assert from 'node:assert/strict';

// Lingkungan browser tiruan: window.setTimeout & navigator.bluetooth
globalThis.window = globalThis;
const fakeBluetooth = { nextDevice: null, requestDevice: async () => fakeBluetooth.nextDevice };
Object.defineProperty(globalThis, 'navigator', {
  value: { bluetooth: fakeBluetooth },
  configurable: true,
  writable: true
});

const {
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  escPosStringToBytes,
  getBluetoothPrinterStatus,
  isWebBluetoothSupported,
  sendEscPosViaBluetooth,
  sendReceiptToRawBt
} = await import('../src/utils/rawBtBridge.js');

const woyaServiceUuid = '000018f0-0000-1000-8000-00805f9b34fb';
const woyaWriteCharUuid = '00002af1-0000-1000-8000-00805f9b34fb';

// Printer BLE palsu: mencatat setiap potongan byte yang ditulis
function createFakePrinter({ characteristics } = {}) {
  const writes = [];
  const listeners = new Map();
  const makeChar = (uuid, properties) => ({
    uuid,
    properties,
    writeValueWithResponse: async (chunk) => writes.push({ uuid, bytes: Array.from(chunk) }),
    writeValueWithoutResponse: async (chunk) => writes.push({ uuid, bytes: Array.from(chunk) })
  });
  const chars = (characteristics || [
    { uuid: '0000ffff-0000-1000-8000-00805f9b34fb', properties: { write: true } }, // tulis, tapi bukan favorit
    { uuid: woyaWriteCharUuid, properties: { write: true } }
  ]).map(({ uuid, properties }) => makeChar(uuid, properties));

  const gatt = {
    connected: false,
    connectCalls: 0,
    async connect () {
      gatt.connectCalls += 1;
      gatt.connected = true;
      return gatt;
    },
    disconnect () {
      gatt.connected = false;
    },
    async getPrimaryServices () {
      return [{ uuid: woyaServiceUuid, getCharacteristics: async () => chars }];
    }
  };

  const device = {
    name: 'RPP02N_939C',
    gatt,
    addEventListener: (type, handler) => listeners.set(type, handler),
    removeEventListener: (type) => listeners.delete(type),
    // Simulasi printer putus (keluar jangkauan / mati sebentar)
    dropConnection () {
      gatt.connected = false;
      listeners.get('gattserverdisconnected')?.();
    }
  };

  return { device, gatt, writes };
}

const joinedBytes = (writes) => writes.flatMap((item) => item.bytes);

test.afterEach(() => {
  disconnectBluetoothPrinter();
});

test('isWebBluetoothSupported membaca navigator.bluetooth', () => {
  assert.equal(isWebBluetoothSupported(), true);
});

test('connect memilih characteristic tulis favorit & melaporkan status terhubung', async () => {
  const printer = createFakePrinter();
  fakeBluetooth.nextDevice = printer.device;

  const statusUpdates = [];
  const status = await connectBluetoothPrinter((update) => statusUpdates.push(update));

  assert.equal(status.connected, true);
  assert.equal(status.hasPairedDevice, true);
  assert.equal(status.deviceName, 'RPP02N_939C');
  assert.equal(status.serviceUuid, woyaServiceUuid);
  assert.equal(status.characteristicUuid, woyaWriteCharUuid);
  assert.ok(statusUpdates.length >= 1);
});

test('kirim ESC/POS dipecah per 20 byte, urut, ke characteristic favorit', async () => {
  const printer = createFakePrinter();
  fakeBluetooth.nextDevice = printer.device;
  await connectBluetoothPrinter();

  const payload = 'A'.repeat(45);
  const result = await sendEscPosViaBluetooth(payload);

  assert.equal(result.ok, true);
  assert.equal(result.transport, 'bluetooth');
  assert.equal(result.deviceName, 'RPP02N_939C');
  assert.deepEqual(printer.writes.map((item) => item.bytes.length), [20, 20, 5]);
  assert.ok(printer.writes.every((item) => item.uuid === woyaWriteCharUuid));
  assert.deepEqual(joinedBytes(printer.writes), Array.from(escPosStringToBytes(payload)));
});

test('dua struk bersamaan tidak saling menimpa (antrean tulis berurutan)', async () => {
  const printer = createFakePrinter();
  fakeBluetooth.nextDevice = printer.device;
  await connectBluetoothPrinter();

  const first = 'X'.repeat(50);
  const second = 'Y'.repeat(50);
  await Promise.all([sendEscPosViaBluetooth(first), sendEscPosViaBluetooth(second)]);

  assert.equal(String.fromCharCode(...joinedBytes(printer.writes)), first + second);
});

test('printer putus sebentar: cetak berikutnya menyambung ulang otomatis tanpa tap', async () => {
  const printer = createFakePrinter();
  fakeBluetooth.nextDevice = printer.device;
  await connectBluetoothPrinter();

  printer.device.dropConnection();
  assert.equal(getBluetoothPrinterStatus().connected, false);
  assert.equal(getBluetoothPrinterStatus().hasPairedDevice, true);

  const result = await sendEscPosViaBluetooth('HALO');
  assert.equal(result.ok, true);
  assert.equal(printer.gatt.connectCalls, 2);
  assert.equal(String.fromCharCode(...joinedBytes(printer.writes)), 'HALO');
  assert.equal(getBluetoothPrinterStatus().connected, true);
});

test('printer tanpa characteristic tulis ditolak dengan pesan BLE vs Classic', async () => {
  const printer = createFakePrinter({
    characteristics: [{ uuid: '00002a00-0000-1000-8000-00805f9b34fb', properties: { read: true } }]
  });
  fakeBluetooth.nextDevice = printer.device;

  await assert.rejects(connectBluetoothPrinter(), /Karakteristik tulis ESC\/POS tidak ditemukan/);
  assert.equal(printer.gatt.connected, false);
  assert.equal(getBluetoothPrinterStatus().hasPairedDevice, false);
});

test('putus manual: status kosong dan cetak ditolak sampai dihubungkan lagi', async () => {
  const printer = createFakePrinter();
  fakeBluetooth.nextDevice = printer.device;
  await connectBluetoothPrinter();

  const status = disconnectBluetoothPrinter();
  assert.equal(status.connected, false);
  assert.equal(status.hasPairedDevice, false);
  assert.equal(printer.gatt.connected, false);
  await assert.rejects(sendEscPosViaBluetooth('HALO'), /belum dihubungkan/);
});

test('sendReceiptToRawBt jalur bluetooth mengirim struk ESC/POS lengkap ke printer', async () => {
  const printer = createFakePrinter();
  fakeBluetooth.nextDevice = printer.device;
  await connectBluetoothPrinter();

  const order = {
    id: 'order-1',
    queueNumber: 'A001',
    customerName: 'Rito',
    orderType: 'TAKE_AWAY',
    paymentMethod: 'QRIS',
    items: [{ name: 'Ayam Geprek', qty: 1, price: 15000 }],
    totalPrice: 15000
  };
  const result = await sendReceiptToRawBt(order, { transportMode: 'bluetooth' });

  assert.equal(result.transport, 'bluetooth');
  const printedText = String.fromCharCode(...joinedBytes(printer.writes));
  assert.match(printedText, /A001/);
  assert.match(printedText, /Rito/i);
});

test('browser tanpa Web Bluetooth memberi pesan yang jelas', async () => {
  const original = globalThis.navigator;
  Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
  try {
    assert.equal(isWebBluetoothSupported(), false);
    await assert.rejects(connectBluetoothPrinter(), /HTTPS atau localhost|tidak mendukung Web Bluetooth/);
  } finally {
    Object.defineProperty(globalThis, 'navigator', { value: original, configurable: true, writable: true });
  }
});
