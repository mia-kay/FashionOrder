import { apiFetch } from '../utils/apiFetch';

const API = '/api/orders';

export const orderService = {
  async getOrders(params = {}) {
    const q = new URLSearchParams();
    if (params.status && params.status !== 'all') q.set('status', params.status);
    if (params.search?.trim()) q.set('search', params.search.trim());
    return apiFetch(`${API}${q.size ? `?${q}` : ''}`);
  },
  async getOrderById(id) {
    return apiFetch(`${API}/${id}`);
  },
  async createOrder(data) {
    return apiFetch(API, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async updateOrder(id, data) {
    return apiFetch(`${API}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async deleteOrder(id) {
    return apiFetch(`${API}/${id}`, {
      method: 'DELETE',
    });
  },
  async updateStatus(id, status) {
    return apiFetch(`${API}/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
};
