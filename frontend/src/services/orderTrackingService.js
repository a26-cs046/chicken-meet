import { fetchOrderById } from './apiClient';
import { extractOrderFromResponse, mapOrderFromApi } from './apiMapper';

const customerOrderIdsStorageKey = 'chickenMeetCustomerOrderIds';
const useBackendApi = import.meta.env.VITE_USE_BACKEND_API !== 'false';

export function normalizeQueueCode(rawCode) {
  return String(rawCode || '')
    .trim()
    .replace(/^#/, '')
    .toUpperCase();
}

export function getSavedCustomerOrderIds() {
  try {
    const raw = localStorage.getItem(customerOrderIdsStorageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomerOrderId(orderId) {
  const normalized = normalizeQueueCode(orderId);
  if (!normalized) return [];

  const current = getSavedCustomerOrderIds();
  const updated = [normalized, ...current.filter((id) => id !== normalized)].slice(0, 30);

  try {
    localStorage.setItem(customerOrderIdsStorageKey, JSON.stringify(updated));
  } catch {
    // Abaikan jika storage tidak tersedia
  }
  return updated;
}

/**
 * Mengambil status pesanan terbaru dari Backend GET /api/v1/orders/:id (API-first).
 * Jika endpoint belum tersedia / backend offline, fallback ke state pesanan in-memory.
 */
export async function trackOrderStatus(orderCode, fallbackOrders = []) {
  const cleanCode = String(orderCode || '').trim().replace(/^#/, '');
  const normalized = normalizeQueueCode(orderCode);
  if (!normalized) return { order: null, source: 'fallback' };

  if (useBackendApi) {
    try {
      const response = await fetchOrderById(cleanCode);
      const rawOrder = extractOrderFromResponse(response);
      const mapped = mapOrderFromApi(rawOrder);
      if (mapped) {
        return { order: mapped, source: 'api' };
      }
    } catch {
      // Fallback ke data in-memory saat endpoint GET /orders/:id belum tersedia
    }
  }

  const matched = fallbackOrders.find(
    (item) =>
      normalizeQueueCode(item.id) === normalized ||
      normalizeQueueCode(item.queueNumber) === normalized
  );

  return { order: matched || null, source: 'fallback' };
}
