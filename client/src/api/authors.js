import { apiRequest } from './request.js';

export function fetchAuthors(signal) {
  return apiRequest('/api/authors', { signal });
}

export function createAuthor(authorData) {
  return apiRequest('/api/authors', { method: 'POST', body: authorData });
}

export function updateAuthor(id, partialData) {
  return apiRequest(`/api/authors/${id}`, { method: 'PATCH', body: partialData });
}

export function deleteAuthor(id) {
  return apiRequest(`/api/authors/${id}`, { method: 'DELETE' });
}