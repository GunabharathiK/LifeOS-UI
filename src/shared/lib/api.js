import axios from 'axios';

// Always this site's own address, so browsers keep the session cookie. Vite (vite.config.js) and Vercel (vercel.json) pass it on to the API.
export const API_BASE = '/api';
export const apiUrl = (path) => `${API_BASE}${path}`;
export const api = axios.create({ baseURL: API_BASE, headers: { 'X-Requested-With': 'mlo' }, withCredentials: true });

export class ApiError extends Error {
  constructor({ message, code, status, details }) {
    super(message);
    Object.assign(this, { code, status, details });
  }
}
let onSignedOut = () => {};
export const setSignedOutHandler = (fn) => { onSignedOut = fn; };

api.interceptors.response.use((r) => r.data, (err) => {
  if (axios.isCancel(err)) throw err;
  const res = err.response;
  if (res?.status === 401 && !res.config.url.startsWith('/auth/')) onSignedOut();
  const body = res?.data?.error;
  throw new ApiError({
    status: res?.status, code: body?.code ?? (res ? 'SERVER' : 'OFFLINE'), details: body?.details,
    message: body?.message ?? (res && res.status < 500 ? 'The request failed. Try again.' : "Can't reach the server. Nothing was saved. Check your connection and try again."),
  });
});
