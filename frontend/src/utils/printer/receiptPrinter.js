import { buildEscPosReceipt } from '../escPosBuilder.js';
import { RawBtIntentTransport } from './rawBtIntentTransport.js';
import { defaultRawBtWsUrl, RawBtWebSocketTransport } from './rawBtWebSocketTransport.js';
import { SimulationTransport } from './simulationTransport.js';

/**
 * Mencetak struk pesanan lewat jalur yang dipilih di Mode Printer (transportMode).
 * Semua jalur punya method yang sama, print(escPosPayload), jadi ReceiptPrinter tinggal
 * memilih jalurnya:
 * - 'bluetooth' : Web Bluetooth langsung ke printer BLE 58mm (zero-touch, tanpa RawBT)
 * - 'websocket' : RawBT WebSocket ws://127.0.0.1:40213/ (zero-touch)
 * - 'intent'    : URL rawbt:base64,... (butuh tap)
 * - 'simulation': tanpa hardware
 */
export class ReceiptPrinter {
  #bluetoothPrinter;
  #intentTransport;
  #simulationTransport;

  /**
   * @param {{ bluetoothPrinter: import('./bluetoothPrinter.js').BluetoothPrinter,
   *           intentTransport?: RawBtIntentTransport, simulationTransport?: SimulationTransport }} deps
   */
  constructor({
    bluetoothPrinter,
    intentTransport = new RawBtIntentTransport(),
    simulationTransport = new SimulationTransport()
  }) {
    this.#bluetoothPrinter = bluetoothPrinter;
    this.#intentTransport = intentTransport;
    this.#simulationTransport = simulationTransport;
  }

  async printOrder(order, { transportMode = 'websocket', wsUrl = defaultRawBtWsUrl } = {}) {
    const escPosPayload = buildEscPosReceipt(order);
    if (!escPosPayload) {
      throw new Error('Payload struk ESC/POS kosong.');
    }

    return this.getTransport(transportMode, wsUrl).print(escPosPayload);
  }

  getTransport(transportMode, wsUrl = defaultRawBtWsUrl) {
    switch (transportMode) {
      case 'simulation':
        return this.#simulationTransport;
      case 'bluetooth':
        return this.#bluetoothPrinter;
      case 'intent':
        return this.#intentTransport;
      default:
        // Alamat WebSocket bisa diubah di Mode Printer, jadi dibuat sesuai alamat terbaru
        return new RawBtWebSocketTransport({ wsUrl });
    }
  }
}
