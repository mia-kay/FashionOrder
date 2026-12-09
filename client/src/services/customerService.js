import { apiFetch } from '../utils/apiFetch';

const BASE = '/api/customers';

export const customerService = {
  async list(search = '') {
    return apiFetch(`${BASE}${search ? `?search=${encodeURIComponent(search)}` : ''}`);
  },
  async get(id) {
    return apiFetch(`${BASE}/${id}`);
  },
  async create(data) {
    return apiFetch(BASE, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
  async update(id, data) {
    return apiFetch(`${BASE}/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },
  async remove(id) {
    return apiFetch(`${BASE}/${id}`, {
      method: 'DELETE',
    });
  },
};
