/**
 * Klien REST API backend Chicken Meet untuk keperluan simulasi (endpoint publik, tanpa login).
 */
export class OrderApiClient {
  constructor(apiBaseUrl) {
    this.apiBaseUrl = apiBaseUrl;
  }

  async fetchAvailableMenus() {
    const response = await fetch(`${this.apiBaseUrl}/menus`);
    if (!response.ok) throw new Error(`GET /menus gagal: HTTP ${response.status}`);
    const body = await response.json();
    const menus = body?.data?.listMenu || body?.data?.menus || [];
    const available = menus.filter((menu) => menu.isAvailable !== false);
    if (available.length === 0) throw new Error('Tidak ada menu yang tersedia. Jalankan seed / aktifkan menu dulu.');
    return available;
  }

  /** @returns {Promise<{ id: string, queueNumber: string, printJobId: string }>} */
  async createOrder(payload, idempotencyKey) {
    const response = await fetch(`${this.apiBaseUrl}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload)
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${body?.message || 'gagal membuat pesanan'}`);
    }
    const order = body?.data?.order || body?.data;
    if (!order?.id || !order?.printJob?.id) {
      throw new Error('respons tanpa order.id / printJob.id (pesanan atau PrintJob tidak terbentuk)');
    }
    return { id: order.id, queueNumber: order.queueNumber, printJobId: order.printJob.id };
  }

  /** @returns {Promise<object|null>} PrintJob milik pesanan, atau null kalau belum bisa dibaca */
  async fetchPrintJob(orderId) {
    const response = await fetch(`${this.apiBaseUrl}/orders/${orderId}`);
    if (!response.ok) return null;
    const body = await response.json().catch(() => ({}));
    return body?.data?.printJob || null;
  }
}
