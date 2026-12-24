'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useFinance } from '@/components/finance-provider';
import { authClient } from '@/lib/auth/client';
import { rememberUser } from '@/lib/profile';
import { OUTBOX_EVENT } from '@/local/store';
import { claimOwner, runSync, type SyncOutcome } from './engine';

export type SyncStatus = 'signed-out' | 'syncing' | 'synced' | 'offline' | 'error';

interface SyncState {
  status: SyncStatus;
  email: string | null;
  lastSyncedAt: string | null;
  syncNow: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SyncContext = createContext<SyncState | null>(null);
/** Wait this long after the last change before syncing, so a burst of edits goes in one request. */
const CHANGE_DELAY_MS = 1500;
/** After a failed sync, try again this often while the app is on screen, so a change isn't left waiting for the next edit. */
const RETRY_MS = 60_000;
/** Set once someone has signed in on this phone, so being offline later doesn't send them to a sign-in they can't complete. */
const SIGNED_IN_BEFORE = 'jeev.signedIn';

/**
 * Keeps this phone's IndexedDB and the server in step while someone is signed in: on sign-in, when the phone comes back
 * online, when the app returns to the foreground, and shortly after each local change. Signed out, the app just works locally.
 */
/**
 * Sends signed-out visitors to the sign-in screen, and signed-in ones away from it. The exception is a phone that has signed
 * in before and can't reach the server right now: it stays in the app, which works offline. Renders nothing. It is its own
 * component, rendered inside `<Suspense>`, because reading the path blocks prerendering of pages whose URL isn't known at build.
 */
export function AuthRedirect() {
  const { data: session, isPending, error: sessionError } = authClient.useSession();
  const userId = session?.user?.id ?? null;
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (isPending) return;
    if (userId) {
      localStorage.setItem(SIGNED_IN_BEFORE, '1');
      if (pathname === '/sign-in') router.replace('/');
      return;
    }
    const signedInBefore = localStorage.getItem(SIGNED_IN_BEFORE) === '1';
    const unreachable = !navigator.onLine || !!sessionError;
    if (signedInBefore && unreachable) return;
    if (pathname !== '/sign-in') router.replace('/sign-in');
  }, [isPending, userId, sessionError, pathname, router]);

  return null;
}

export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id ?? null;
  const email = session?.user?.email ?? null;
  const name = session?.user?.name ?? null;
  useEffect(() => { if (email) rememberUser({ name, email }); }, [name, email]);
  const { reloadFromStorage } = useFinance();

  const [syncing, setSyncing] = useState(false);
  const [outcome, setOutcome] = useState<SyncOutcome>('synced');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  // The user whose data this phone has been checked against. Nothing syncs until it matches the signed-in user.
  const claimed = useRef<string | null>(null);

  const syncNow = useCallback(async () => {
    if (!userId || claimed.current !== userId) return;
    setSyncing(true);
    try {
      const result = await runSync();
      if (result.pulled > 0) await reloadFromStorage();
      setOutcome(result.outcome);
      if (result.outcome === 'synced') setLastSyncedAt(new Date().toISOString());
    } catch {
      // Without this a failed read of the phone's storage would leave the app saying "Syncing…" for good.
      setOutcome('error');
    } finally {
      setSyncing(false);
    }
  }, [userId, reloadFromStorage]);

  useEffect(() => {
    if (!userId) { claimed.current = null; return; }
    let cancelled = false;
    claimOwner(userId).then(async cleared => {
      if (cancelled) return;
      claimed.current = userId;
      if (cleared) await reloadFromStorage();
      await syncNow();
    }).catch(() => { if (!cancelled) setOutcome('error'); });
    return () => { cancelled = true; };
  }, [userId, reloadFromStorage, syncNow]);

  useEffect(() => {
    if (!userId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const soon = () => { clearTimeout(timer); timer = setTimeout(() => void syncNow(), CHANGE_DELAY_MS); };
    const now = () => void syncNow();
    const visible = () => { if (document.visibilityState === 'visible') now(); };
    window.addEventListener(OUTBOX_EVENT, soon);
    window.addEventListener('online', now);
    document.addEventListener('visibilitychange', visible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(OUTBOX_EVENT, soon);
      window.removeEventListener('online', now);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [userId, syncNow]);

  useEffect(() => {
    if (!userId || syncing || outcome === 'synced') return;
    // Off screen it can wait: coming back to the app syncs anyway.
    const timer = setInterval(() => { if (document.visibilityState === 'visible') void syncNow(); }, RETRY_MS);
    return () => clearInterval(timer);
  }, [userId, syncing, outcome, syncNow]);

  const signOut = useCallback(async () => {
    localStorage.removeItem(SIGNED_IN_BEFORE);
    await authClient.signOut();
    // The pages saved for opening at once (public/sw.js) would otherwise show for a moment before the sign-in screen.
    if ('caches' in window) await Promise.all((await caches.keys()).filter(name => name.startsWith('jeev-pages-')).map(name => caches.delete(name)));
  }, []);

  const value = useMemo<SyncState>(() => ({
    status: !userId ? 'signed-out' : syncing ? 'syncing' : outcome === 'signed-out' ? 'error' : outcome,
    email, lastSyncedAt, syncNow, signOut,
  }), [userId, syncing, outcome, email, lastSyncedAt, syncNow, signOut]);

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncState {
  const value = useContext(SyncContext);
  if (!value) throw new Error('useSync must be used inside SyncProvider');
  return value;
}
