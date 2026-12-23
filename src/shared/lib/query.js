import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from './api.js';

export const createQueryClient = () => new QueryClient({
  defaultOptions: {
    queries: { staleTime: 15_000, retry: (n, err) => n < 2 && !(err.status >= 400 && err.status < 500), networkMode: 'always' },
    // Offline changes fail at once with a clear message. They are never queued silently.
    mutations: { networkMode: 'always' },
  },
});

/** GET a resource. Pass null as path to wait. */
export const useGet = (path, params, options) => useQuery({
  queryKey: [path, params ?? {}], queryFn: ({ signal }) => api.get(path, { params, signal }), enabled: !!path, ...options,
});

/**
 * Runs a write, then refreshes what is on screen. Modules feed the shared calendar, dashboard and reports,
 * so every active query is refreshed instead of tracking which ones a change could touch.
 */
export function useAction(fn, { success, silent, ...options } = {}) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: fn, ...options,
    onSuccess: async (data, ...rest) => {
      if (success) toast.success(typeof success === 'function' ? success(data) : success);
      client.invalidateQueries();
      await options.onSuccess?.(data, ...rest);
    },
    onError: (err, ...rest) => { if (!silent) toast.error(err.message); options.onError?.(err, ...rest); },
  });
}
export const useRemove = (path, success = 'Deleted') => useAction((id) => api.delete(`${path}/${id}`), { success });
