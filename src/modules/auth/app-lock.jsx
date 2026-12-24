import { useCallback, useEffect, useRef, useState } from 'react';
import { Fingerprint } from 'lucide-react';
import { Button } from '../../shared/components/ui/index.jsx';
import { biometricLogin } from './passkeys.js';

/** Asks for a fingerprint or face when the app opens on this device, or returns after some time away. */
const LOCK = 'app-lock';
const SEEN = 'app-lock-seen';
const AWAY_MS = 5 * 60_000;
const read = (store, k) => { try { return window[store].getItem(k); } catch { return null; } };
const write = (store, k, v) => { try { if (v === null) window[store].removeItem(k); else window[store].setItem(k, v); } catch { /* private mode */ } };

export const lockEnabled = () => read('localStorage', LOCK) === '1';
export const setLockEnabled = (on) => { write('localStorage', LOCK, on ? '1' : null); markSeen(); };
export const markSeen = () => write('sessionStorage', SEEN, String(Date.now()));
export const forgetSeen = () => write('sessionStorage', SEEN, null);
const mustLock = () => lockEnabled() && Date.now() - Number(read('sessionStorage', SEEN) ?? 0) > AWAY_MS;

export function AppLock({ user, onSignedIn, onSignOut, children }) {
  const [locked, setLocked] = useState(mustLock);
  const [opened, setOpened] = useState(!locked); // nothing private loads before the first unlock
  useEffect(() => {
    const onChange = () => { if (document.visibilityState === 'hidden') { if (!locked) markSeen(); } else if (mustLock()) setLocked(true); };
    document.addEventListener('visibilitychange', onChange);
    return () => document.removeEventListener('visibilitychange', onChange);
  }, [locked]);
  const unlock = (who) => { markSeen(); if (who.id !== user.id) onSignedIn(who); setOpened(true); setLocked(false); };
  // After time away the page stays underneath, so nothing half typed is lost.
  return <>{opened && children}{locked && <LockScreen onUnlock={unlock} onSignOut={onSignOut} />}</>;
}

function LockScreen({ onUnlock, onSignOut }) {
  const dialog = useRef(null);
  const asked = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const attempt = useCallback(async (quiet) => {
    setBusy(true); setError(null);
    try { onUnlock(await biometricLogin()); }
    catch (err) { if (!quiet) setError(err.message); setBusy(false); }
  }, [onUnlock]);
  useEffect(() => {
    // A modal dialog covers open menus and dialogs too, and makes everything behind it unreachable.
    if (!dialog.current.open) dialog.current.showModal();
    if (!asked.current) { asked.current = true; attempt(true); } // some browsers insist on a tap first
  }, [attempt]);
  useEffect(() => {
    // An open form behind the lock would treat Escape or a tap here as "close me", and lose what was typed.
    const shield = (e) => { if (e.type === 'pointerdown') e.stopPropagation(); else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); } };
    const events = ['pointerdown', 'keydown'];
    events.forEach((t) => window.addEventListener(t, shield, true));
    return () => events.forEach((t) => window.removeEventListener(t, shield, true));
  }, []);
  const signOut = async () => { try { await onSignOut(); } catch (err) { setError(err.message); } };
  return (
    <dialog ref={dialog} aria-labelledby="lock-title" onCancel={(e) => e.preventDefault()} onClose={(e) => { if (e.currentTarget.isConnected) e.currentTarget.showModal(); }}
      className="pointer-events-auto m-0 h-dvh max-h-none w-screen max-w-none place-items-center bg-paper p-6 text-ink open:grid">
      <div className="w-full max-w-xs text-center">
        <img src="/icon.svg" alt="" className="mx-auto mb-5 size-14" />
        <h1 id="lock-title" className="text-2xl font-semibold tracking-tight">Locked</h1>
        <p className="mt-1 mb-6 text-muted">Use your fingerprint or face to open your organizer.</p>
        {error && <p role="alert" className="mb-4 rounded-lg bg-rose-soft p-3 text-sm text-rose">{error}</p>}
        <div className="grid gap-2">
          <Button icon={Fingerprint} loading={busy} onClick={() => attempt(false)}>Unlock</Button>
          <Button variant="secondary" onClick={signOut}>Log in with password</Button>
        </div>
      </div>
    </dialog>
  );
}
