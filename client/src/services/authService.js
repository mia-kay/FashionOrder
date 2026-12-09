import { apiFetch } from '../utils/apiFetch';

const AUTH_BASE = '/api/auth';

export const authService = {
  async me() {
    return apiFetch(`${AUTH_BASE}/me`, { skipAuthRedirect: true });
  },

  async login({ email, password }) {
    return apiFetch(`${AUTH_BASE}/login`, {
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify({ email, password }),
    });
  },

  async register({ name, email, password }) {
    return apiFetch(`${AUTH_BASE}/register`, {
      method: 'POST',
      skipAuthRedirect: true,
      body: JSON.stringify({ name, email, password }),
    });
  },

  async logout() {
    return apiFetch(`${AUTH_BASE}/logout`, {
      method: 'POST',
      skipAuthRedirect: true,
    });
  },
};
