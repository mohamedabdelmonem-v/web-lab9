const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export async function apiRequest(endpoint, { method = 'GET', body, signal, includeHeaders = false } = {}) {
  const headers = {};
if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${BASE_URL}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal
  });

  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(data.error || `Request failed with status ${response.status}`);
    err.details = data.details || [];
    throw err;
  }

  if (includeHeaders) {
    return { data, headers: response.headers };
  }

  return data;
}