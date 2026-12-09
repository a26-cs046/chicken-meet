import {
  createOrder,
  fetchAdminOrders,
  triggerReprint,
  updateMenuAvailabilityApi,
  updateOrderStatus
} from './apiClient';
import {
  extractOrderFromResponse,
  extractOrderListFromResponse,
  mapOrderFromApi,
  mapOrderToCreatePayload
} from './apiMapper';

const useBackendApi = import.meta.env.VITE_USE_BACKEND_API !== 'false';

export async function createOrderWithAdapter(checkoutPayload, cartItems, idempotencyKey) {
  const apiPayload = mapOrderToCreatePayload(checkoutPayload, cartItems);

  if (useBackendApi) {
    try {
      const response = await createOrder(apiPayload, idempotencyKey);
      const rawOrder = extractOrderFromResponse(response);
      const mapped = mapOrderFromApi(rawOrder);
      if (mapped) {
        return { order: mapped, source: 'api', payload: apiPayload, endpointMissing: false };
      }
    } catch (error) {
      const status = error?.response?.status;
      return {
        order: null,
        source: 'fallback',
        payload: apiPayload,
        endpointMissing: status === 404 || status === 501 || !status,
        errorMessage: error?.response?.data?.message || error?.message || null
      };
    }
  }

  return { order: null, source: 'fallback', payload: apiPayload, endpointMissing: false };
}

export async function fetchAdminOrdersWithAdapter() {
  if (useBackendApi) {
    try {
      const response = await fetchAdminOrders();
      const rawList = extractOrderListFromResponse(response);
      if (Array.isArray(rawList)) {
        return {
          orders: rawList.map(mapOrderFromApi).filter(Boolean),
          source: 'api',
          endpointMissing: false
        };
      }
    } catch (error) {
      const status = error?.response?.status;
      return {
        orders: null,
        source: 'fallback',
        endpointMissing: status === 404 || status === 501 || !status,
        errorMessage: error?.response?.data?.message || error?.message || null
      };
    }
  }

  return { orders: null, source: 'fallback', endpointMissing: false };
}

export async function updateOrderStatusWithAdapter(orderId, nextStatus) {
  if (useBackendApi) {
    try {
      const response = await updateOrderStatus(orderId, nextStatus);
      const rawOrder = extractOrderFromResponse(response);
      return { ok: true, order: mapOrderFromApi(rawOrder), source: 'api' };
    } catch {
      return { ok: false, order: null, source: 'fallback' };
    }
  }

  return { ok: false, order: null, source: 'fallback' };
}

export async function updateMenuAvailabilityWithAdapter(menuId, isAvailable) {
  if (useBackendApi) {
    try {
      await updateMenuAvailabilityApi(menuId, isAvailable);
      return { ok: true, source: 'api' };
    } catch {
      return { ok: false, source: 'fallback' };
    }
  }

  return { ok: false, source: 'fallback' };
}

export async function triggerReprintWithAdapter(printJobId) {
  if (useBackendApi) {
    try {
      await triggerReprint(printJobId);
      return { ok: true, source: 'api' };
    } catch {
      return { ok: false, source: 'fallback' };
    }
  }

  return { ok: false, source: 'fallback' };
}
