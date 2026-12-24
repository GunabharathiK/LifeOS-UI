import { render } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { AuthContext } from '../modules/auth/index.js';
import { api } from '../shared/lib/api.js';
import { createQueryClient } from '../shared/lib/query.js';

export const testUser = { id: 'u1', name: 'Asha Rao', phone: '9876543210', timezone: 'Asia/Kolkata', preferences: { currency: 'INR', notifications: { inApp: true, push: true, mutedModules: [] } } };

/** routes: { 'GET /path': data | (body, params) => data }. Unknown calls fail the test loudly. */
export function mockApi(routes) {
  const calls = [];
  const handle = (method) => async (url, a, b) => {
    const body = method === 'GET' || method === 'DELETE' ? undefined : a;
    const params = (method === 'GET' || method === 'DELETE' ? a : b)?.params;
    const key = `${method} ${url}`;
    if (!(key in routes)) throw new Error(`Unexpected request: ${key}`);
    calls.push({ key, body, params });
    return typeof routes[key] === 'function' ? routes[key](body, params) : routes[key];
  };
  for (const m of ['get', 'post', 'patch', 'put', 'delete']) vi.spyOn(api, m).mockImplementation(handle(m.toUpperCase()));
  return calls;
}
export const renderApp = (ui, { route = '/' } = {}) => render(
  <QueryClientProvider client={createQueryClient()}>
    <AuthContext.Provider value={{ user: testUser, setUser: () => {} }}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
);
