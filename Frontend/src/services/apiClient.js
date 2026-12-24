const serverUrl = import.meta.env.VITE_API_URL || window.location.origin;

export const catalogApi = (path) => `/api/goldfren/v2/${path}`;

export class ApiError extends Error {
  constructor(status, detail) {
    super(`API request failed (${status})`);
    this.status = status;
    this.detail = detail;
  }
}

// Build URLs from the configured API origin and the supplied filters.
export function apiUrl(path, params = {}) {
  const url = new URL(path, serverUrl);
  for (const [key, value] of Object.entries(params)) {
    if (value !== null && value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url;
}

// Public reads use the published catalog even during an admin session.
export async function requestJson(path, { params, signal, token, ...options } = {}) {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const response = await fetch(apiUrl(path, params), {
    ...options,
    headers,
    signal,
    credentials: "omit",
  });

  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    throw new ApiError(response.status, detail);
  }
  return response.json();
}

export const retryRead = (failures, error) =>
  failures < 1 && (!error.status || error.status >= 500);
