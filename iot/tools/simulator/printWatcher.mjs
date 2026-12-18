import { sleep, timeNow } from './time.mjs';

const targetPrintSec = 15;
const watchIntervalMs = 2000;

/**
 * Memantau status PrintJob sampai PRINTED/ERROR dan mengukur waktu pesanan → struk tercetak.
 * Waktu diukur dari jam komputer ini (bukan printedAt dari HP), jadi selisih jam HP tidak
 * memengaruhi hasil (akurasi ±2 dtk).
 */
export class PrintWatcher {
  /**
   * @param {{ apiClient: import('./orderApiClient.mjs').OrderApiClient, timeoutMs: number,
   *           log?: (line: string) => void }} deps
   */
  constructor({ apiClient, timeoutMs, log = console.log }) {
    this.apiClient = apiClient;
    this.timeoutMs = timeoutMs;
    this.log = log;
  }

  /** @returns {Promise<boolean>} true kalau semua tercetak ≤ target */
  async watch(orders) {
    this.log(`\nMenunggu struk tercetak (maks ${this.timeoutMs / 1000} dtk, cek tiap ${watchIntervalMs / 1000} dtk)...`);
    const waiting = new Map(orders.map((order) => [order.id, order]));
    const deadline = Date.now() + this.timeoutMs;

    while (waiting.size > 0 && Date.now() < deadline) {
      await sleep(watchIntervalMs);
      await Promise.all([...waiting.values()].map((order) => this.#checkOrder(order, waiting)));
    }

    for (const order of waiting.values()) {
      order.printStatus = 'TIMEOUT';
      this.log(`[${timeNow()}] ${order.queueNumber}  BELUM TERCETAK setelah ${this.timeoutMs / 1000} dtk`);
    }

    return this.#printSummary(orders);
  }

  async #checkOrder(order, waiting) {
    const printJob = await this.apiClient.fetchPrintJob(order.id).catch(() => null);
    if (!printJob || (printJob.status !== 'PRINTED' && printJob.status !== 'ERROR')) return;

    order.printStatus = printJob.status;
    order.printSec = (Date.now() - order.sentAtMs) / 1000;
    order.printRetryCount = printJob.retryCount;
    waiting.delete(order.id);

    const flag = printJob.status === 'ERROR'
      ? `ERROR: ${printJob.errorMessage || '-'}`
      : order.printSec <= targetPrintSec ? 'OK' : `LAMBAT (> ${targetPrintSec} dtk)`;
    this.log(`[${timeNow()}] ${order.queueNumber}  ${printJob.status} ${order.printSec.toFixed(1)} dtk  ${flag}`);
  }

  #printSummary(orders) {
    const printed = orders.filter((order) => order.printStatus === 'PRINTED');
    const slow = printed.filter((order) => order.printSec > targetPrintSec);
    const retried = printed.filter((order) => order.printRetryCount > 0);
    const durations = printed.map((order) => order.printSec);

    this.log(`\nTercetak: ${printed.length}/${orders.length}`);
    if (durations.length > 0) {
      const average = durations.reduce((sum, value) => sum + value, 0) / durations.length;
      this.log(`Waktu cetak: rata-rata ${average.toFixed(1)} dtk, terlama ${Math.max(...durations).toFixed(1)} dtk (target <= ${targetPrintSec} dtk)`);
    }
    if (slow.length > 0) this.log(`Lebih dari ${targetPrintSec} dtk: ${slow.map((order) => order.queueNumber).join(', ')}`);
    if (retried.length > 0) this.log(`Tercetak setelah percobaan ulang: ${retried.map((order) => order.queueNumber).join(', ')}`);

    return printed.length === orders.length && slow.length === 0;
  }
}
