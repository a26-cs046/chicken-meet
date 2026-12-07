import { fetchOrderById } from './apiClient';

const customerOrderIdsStorageKey = 'chickenMeetCustomerOrderIds';
const useBackendApi = import.meta.env.VITE_USE_BACKEND_API === 'true';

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
 * Placeholder pelacakan status pesanan:
 * - Saat VITE_USE_BACKEND_API="true", memanggil GET /api/v1/orders/:id.
 * - Selama backend belum aktif, otomatis fallback ke state lokal / localStorage.
 */
export async function trackOrderStatus(orderCode, localOrders = []) {
  const normalized = normalizeQueueCode(orderCode);
  if (!normalized) return { order: null, source: 'local' };

  if (useBackendApi) {
    try {
      const apiOrder = await fetchOrderById(normalized);
      if (apiOrder) {
        return { order: apiOrder, source: 'api' };
      }
    } catch {
      // Fallback ke data lokal bila backend belum siap
    }
  }

  const matched = localOrders.find(
    (item) =>
      normalizeQueueCode(item.id) === normalized ||
      normalizeQueueCode(item.queueNumber) === normalized
  );

  return { order: matched || null, source: 'local-placeholder' };
}
