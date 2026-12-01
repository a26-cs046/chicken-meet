import {
  createOrder,
  fetchAdminOrders,
  triggerReprint,
  updateOrderStatus
} from './apiClient';
import { mapOrderFromApi, mapOrderToCreatePayload } from './apiMapper';

const useBackendApi = import.meta.env.VITE_USE_BACKEND_API === 'true';

export async function createOrderWithAdapter(checkoutPayload, cartItems, idempotencyKey) {
  const apiPayload = mapOrderToCreatePayload(checkoutPayload, cartItems);

  if (useBackendApi) {
    try {
      const response = await createOrder(apiPayload, idempotencyKey);
      const rawOrder = response?.data || response;
      const mapped = mapOrderFromApi(rawOrder);
      if (mapped) {
        return { order: mapped, source: 'api', payload: apiPayload };
      }
    } catch {
      // Fallback ke penyimpanan lokal bila backend belum aktif
    }
  }

  return { order: null, source: 'local-placeholder', payload: apiPayload };
}

export async function fetchAdminOrdersWithAdapter(localOrders = []) {
  if (useBackendApi) {
    try {
      const response = await fetchAdminOrders();
      const rawList = Array.isArray(response?.data) ? response.data : response;
      if (Array.isArray(rawList)) {
        return {
          orders: rawList.map(mapOrderFromApi).filter(Boolean),
          source: 'api'
        };
      }
    } catch {
      // Fallback ke data lokal
    }
  }

  return { orders: localOrders, source: 'local-placeholder' };
}

export async function updateOrderStatusWithAdapter(orderId, nextStatus) {
  if (useBackendApi) {
    try {
      await updateOrderStatus(orderId, nextStatus);
      return { ok: true, source: 'api' };
    } catch {
      // Fallback ke state lokal
    }
  }

  return { ok: true, source: 'local-placeholder' };
}

export async function triggerReprintWithAdapter(printJobId) {
  if (useBackendApi) {
    try {
      await triggerReprint(printJobId);
      return { ok: true, source: 'api' };
    } catch {
      // Fallback ke dispatcher lokal
    }
  }

  return { ok: true, source: 'local-placeholder' };
}
