import { randomUUID } from 'node:crypto';
import { sleep, timeNow } from './time.mjs';

/**
 * Mengirim pesanan uji: berurutan, bersamaan (--parallel), atau dobel dengan Idempotency-Key sama (--double).
 */
export class OrderSimulator {
  /**
   * @param {{ apiClient: import('./orderApiClient.mjs').OrderApiClient,
   *           orderFactory: import('./orderFactory.mjs').OrderFactory,
   *           options: import('./simulatorOptions.mjs').SimulatorOptions,
   *           log?: (line: string) => void }} deps
   */
  constructor({ apiClient, orderFactory, options, log = console.log }) {
    this.apiClient = apiClient;
    this.orderFactory = orderFactory;
    this.options = options;
    this.log = log;
  }

  /** @returns {Promise<Array<{ ok: boolean, sentAtMs: number, id?: string, queueNumber?: string, printJobId?: string }>>} */
  async run(menus) {
    const { count, isParallel, delayMs } = this.options;

    if (isParallel) {
      return Promise.all(Array.from({ length: count }, (_, index) => this.sendOne(index, menus)));
    }

    const results = [];
    for (let index = 0; index < count; index += 1) {
      results.push(await this.sendOne(index, menus));
      if (delayMs > 0 && index < count - 1) await sleep(delayMs);
    }
    return results;
  }

  // Satu pesanan (atau 3x kirim dengan key sama saat --double). Selalu resolve, tidak pernah throw
  async sendOne(index, menus) {
    const payload = this.orderFactory.build(index, menus);
    const idempotencyKey = `iot-sim-${randomUUID()}`;
    const sentAtMs = Date.now();
    const sentAt = timeNow();

    try {
      if (this.options.isDouble) {
        return { sentAtMs, ...(await this.#sendDouble(payload, idempotencyKey, sentAt)) };
      }

      const order = await this.apiClient.createOrder(payload, idempotencyKey);
      this.log(`[${sentAt}] ${order.queueNumber}  order ${order.id}`);
      return { ok: true, sentAtMs, ...order };
    } catch (error) {
      this.log(`[${sentAt}] pesanan ke-${index + 1} GAGAL: ${error.message}`);
      return { ok: false, sentAtMs };
    }
  }

  async #sendDouble(payload, idempotencyKey, sentAt) {
    const responses = await Promise.all([1, 2, 3].map(() => this.apiClient.createOrder(payload, idempotencyKey)));
    const uniqueOrderIds = new Set(responses.map((item) => item.id));
    const uniquePrintJobIds = new Set(responses.map((item) => item.printJobId));
    const ok = uniqueOrderIds.size === 1 && uniquePrintJobIds.size === 1;
    const status = ok
      ? 'OK 1 pesanan, 1 PrintJob'
      : `GAGAL ${uniqueOrderIds.size} pesanan / ${uniquePrintJobIds.size} PrintJob`;
    this.log(`[${sentAt}] ${responses[0].queueNumber}  3x kirim -> ${status}`);
    return { ok, ...responses[0] };
  }

  /** Info saja: nomor antrean boleh sama saat pesanan bersamaan (keputusan tim, pembeda = id/nama pemesan) */
  static findSharedQueueNumbers(createdOrders) {
    const ordersByQueueNumber = new Map();
    for (const order of createdOrders) {
      ordersByQueueNumber.set(order.queueNumber, [...(ordersByQueueNumber.get(order.queueNumber) || []), order]);
    }
    return [...ordersByQueueNumber.entries()].filter(([, orders]) => orders.length > 1);
  }
}
