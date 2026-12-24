import { createContext, useContext, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, setSignedOutHandler } from '../../shared/lib/api.js';
import { setCurrency } from '../../shared/lib/money.js';
import { todayKey } from '../../shared/lib/dates.js';
import { Button, ErrorNote } from '../../shared/components/ui/index.jsx';
import { AppLock, forgetSeen, markSeen } from './app-lock.jsx';
import { AuthPage } from './pages/auth-page.jsx';

export const AuthContext = createContext(null);
export const useUser = () => useContext(AuthContext).user;
export const useToday = () => todayKey(useUser().timezone);

export function AuthGate({ children }) {
  const client = useQueryClient();
  const me = useQuery({
    queryKey: ['me'], staleTime: Infinity,
    queryFn: () => api.get('/auth/me').then((r) => r.user, (err) => { if (err.status === 401) return null; throw err; }),
  });
  // Private data from the previous session is dropped; the live 'me' query must stay attached to update this screen.
  const signIn = (user) => { if (user) markSeen(); else forgetSeen(); client.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' }); client.setQueryData(['me'], user); };
  useEffect(() => { setSignedOutHandler(() => signIn(null)); }, [client]); // eslint-disable-line react-hooks/exhaustive-deps

  if (me.isPending) return <div className="grid min-h-dvh place-items-center text-muted" role="status">Loading…</div>;
  if (me.isError) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-sm place-content-center gap-4 p-6">
        <h1 className="text-xl font-semibold">Can't open your organizer</h1>
        <ErrorNote error={me.error} />
        <Button onClick={() => me.refetch()} loading={me.isFetching}>Try again</Button>
      </main>
    );
  }
  if (!me.data) return <AuthPage onSignedIn={signIn} />;
  setCurrency(me.data.preferences.currency);
  const signOut = async () => { await api.post('/auth/logout'); signIn(null); };
  return <AuthContext.Provider value={{ user: me.data, setUser: (u) => client.setQueryData(['me'], u), signIn, signOut }}><AppLock user={me.data} onSignedIn={signIn} onSignOut={signOut}>{children}</AppLock></AuthContext.Provider>;
}
