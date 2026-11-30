import { apiRequest } from './request.js';

export async function fetchBooks(filters = {}, signal) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== undefined && value !== null) {
      params.set(key, String(value));
    }
  });
  const qs = params.toString();
  const path = qs ? `/api/books?${qs}` : '/api/books';

  const { data, headers } = await apiRequest(path, { signal, includeHeaders: true });
  const totalCount = Number(headers.get('X-Total-Count') || data.length);
  return { books: data, totalCount };
}

export function fetchStats(signal) {
  return apiRequest('/api/stats', { signal });
}

export function createBook(bookData) {
  return apiRequest('/api/books', { method: 'POST', body: bookData });
}

export function replaceBook(id, bookData) {
  return apiRequest(`/api/books/${id}`, { method: 'PUT', body: bookData });
}

export function patchBook(id, partialData) {
  return apiRequest(`/api/books/${id}`, { method: 'PATCH', body: partialData });
}

export function deleteBook(id) {
  return apiRequest(`/api/books/${id}`, { method: 'DELETE' });
}