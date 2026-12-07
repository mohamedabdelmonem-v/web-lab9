import { apiRequest } from './request.js';

export function registerUser(email, password) {
  return apiRequest('/api/auth/register', { method: 'POST', body: { email, password } });
}

export function loginUser(email, password) {
  return apiRequest('/api/auth/login', { method: 'POST', body: { email, password } });
}

export function fetchCurrentUser(signal) {
  return apiRequest('/api/me', { signal });
}