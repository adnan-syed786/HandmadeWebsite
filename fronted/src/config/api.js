// Central API base configuration
// Use the Vite proxy locally and same-origin /api in production by default.
// Set VITE_API_BASE when the API is hosted on a separate origin.
export const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');
export const apiUrl = (path) => `${API_BASE}${path}`;
