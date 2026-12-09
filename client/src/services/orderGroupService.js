import { apiFetch } from '../utils/apiFetch';

const API = '/api/order-groups';

export const orderGroupService = {
  async list(customerId = '') {
    const q = customerId ? `?customerId=${encodeURIComponent(customerId)}` : '';
    return apiFetch(`${API}${q}`);
  },
  async get(id) {
    return apiFetch(`${API}/${id}`);
  },
  async create(data) {
    return apiFetch(API, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async addOrder(groupId, data) {
    return apiFetch(`${API}/${groupId}/orders`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async update(id, data) {
    return apiFetch(`${API}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async remove(id) {
    return apiFetch(`${API}/${id}`, {
      method: 'DELETE',
    });
  },
};
