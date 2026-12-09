import axios from 'axios';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json'
  }
});

export function setAuthToken(token) {
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
}

export async function fetchMenus() {
  const response = await apiClient.get('/menus');
  return response.data;
}

export async function searchMenus(query) {
  const response = await apiClient.get('/menus/search', { params: { q: query } });
  return response.data;
}

export async function fetchRecommendations(menuIds) {
  const response = await apiClient.post('/recommendations', { menuIds });
  return response.data;
}

export async function createOrder(payload, idempotencyKey) {
  const response = await apiClient.post('/orders', payload, {
    headers: {
      'Idempotency-Key': idempotencyKey
    }
  });
  return response.data;
}

export async function fetchOrderById(orderId) {
  const response = await apiClient.get(`/orders/${orderId}`);
  return response.data;
}

export async function fetchAdminOrders() {
  const response = await apiClient.get('/admin/orders');
  return response.data;
}

export async function updateOrderStatus(orderId, status) {
  const response = await apiClient.patch(`/admin/orders/${orderId}/status`, { status });
  return response.data;
}

export async function updateMenuAvailabilityApi(menuId, isAvailable) {
  const response = await apiClient.patch(`/admin/menus/${menuId}/availability`, {
    is_available: isAvailable,
    isAvailable
  });
  return response.data;
}

export async function fetchPendingPrintJobs() {
  const response = await apiClient.get('/print-jobs', { params: { status: 'PENDING' } });
  return response.data;
}

export async function updatePrintJobStatus(printJobId, payload) {
  const response = await apiClient.patch(`/print-jobs/${printJobId}/status`, payload);
  return response.data;
}

export async function triggerReprint(printJobId) {
  const response = await apiClient.post(`/print-jobs/${printJobId}/reprint`);
  return response.data;
}
