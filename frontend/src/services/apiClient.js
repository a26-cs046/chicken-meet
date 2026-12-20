import axios from 'axios';

function resolveApiBaseUrl() {
  const raw = String(import.meta.env.VITE_API_BASE_URL || '').trim();
  if (!raw) return '/api/v1';

  const withProtocol =
    raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('/')
      ? raw
      : `https://${raw}`;

  const clean = withProtocol.replace(/\/+$/, '');
  if (clean.startsWith('http') && !clean.endsWith('/api/v1')) {
    return `${clean}/api/v1`;
  }
  return clean;
}

const apiBaseUrl = resolveApiBaseUrl();

export const apiClient = axios.create({
  baseURL: apiBaseUrl,
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json'
  }
});

let activeRefreshHandler = null;

export function setAuthToken(token) {
  if (token) {
    apiClient.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete apiClient.defaults.headers.common.Authorization;
  }
}

export function registerTokenRefreshHandler(handler) {
  activeRefreshHandler = handler;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;
    const isAuthRoute = String(originalRequest?.url || '').includes('/auth/');

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthRoute &&
      typeof activeRefreshHandler === 'function'
    ) {
      originalRequest._retry = true;
      try {
        const nextAccessToken = await activeRefreshHandler();
        if (nextAccessToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${nextAccessToken}`;
          return apiClient(originalRequest);
        }
      } catch {
        // Biarkan pemanggil menangani kegagalan refresh
      }
    }

    return Promise.reject(error);
  }
);

// --- AUTHENTICATION ---
export async function loginAuth({ name, password }) {
  const response = await apiClient.post('/auth/login', { name, password });
  return response.data;
}

export async function refreshAuthToken(refreshToken) {
  const response = await apiClient.put('/auth/refresh', { refreshToken });
  return response.data;
}

export async function logoutAuth(refreshToken) {
  const response = await apiClient.delete('/auth/logout', { data: { refreshToken } });
  return response.data;
}

// --- STORE STATUS (BUKA / TUTUP WARUNG) ---
export async function fetchStoreStatus() {
  const response = await apiClient.get('/store/status');
  return response.data;
}

export async function updateStoreStatusApi(isOpen) {
  const response = await apiClient.patch('/admin/store/status', {
    isOpen: Boolean(isOpen)
  });
  return response.data;
}

// --- MENUS ---
export async function fetchMenus() {
  const response = await apiClient.get('/menus');
  return response.data;
}

export async function searchMenus(query) {
  const response = await apiClient.get('/menus/search', { params: { q: query } });
  return response.data;
}

// --- RECOMMENDATIONS ---
export async function fetchRecommendations(cartItems) {
  const response = await apiClient.post('/recommendations', { cartItems });
  return response.data;
}

// --- ORDERS ---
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

export async function uploadPaymentProof(file) {
  const formData = new FormData();
  formData.append('proof', file);
  const response = await apiClient.post('/image/proofment', formData, {
    headers: {
      'Content-Type': 'multipart/form-data'
    },
    timeout: 30000
  });
  return response.data;
}

export async function fetchOrderPaymentProof(orderId) {
  const response = await apiClient.get(`/orders/${orderId}/payment-proof`);
  return response.data;
}

// --- ADMIN ---
export async function fetchAdminOrders(params = {}) {
  const response = await apiClient.get('/admin/orders', { params });
  return response.data;
}

export async function updateOrderStatus(orderId, status) {
  const response = await apiClient.patch(`/admin/orders/${orderId}/status`, { status });
  return response.data;
}

export async function updateMenuAvailabilityApi(menuId, isAvailable) {
  const response = await apiClient.patch(`/admin/menus/${menuId}/availability`, {
    isAvailable: Boolean(isAvailable)
  });
  return response.data;
}

// --- PRINT JOBS ---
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
