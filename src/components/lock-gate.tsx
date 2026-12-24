'use client';

import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { authClient } from '@/lib/auth/client';
import { openLock, setLockEmail, unlock, useLock, useLockState } from '@/lib/app-lock';
import { useIsApple } from '@/lib/install-help';
import { inputClass } from './form-parts';

/** Covers the app while it is locked. The pages stay as they were underneath, so a half finished form is still there afterwards. */
export function LockGate() {
  const state = useLockState();
  const email = authClient.useSession().data?.user?.email ?? null;
  useEffect(() => { if (email && state === 'open') setLockEmail(email); }, [email, state]);
  return state === 'locked' ? <LockScreen /> : null;
}

function LockScreen() {
  const root = useRef<HTMLDivElement>(null);
  const email = useLock()?.email ?? '';
  const faceId = useIsApple();
  const [withPassword, setWithPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = useCallback(async (tapped: boolean) => {
    if (tapped) setError(null);
    try {
      if (!(await unlock()) && tapped) setError('Your phone could not confirm it was you.');
    } catch (reason) {
      // Asked without a tap, Safari may refuse. The button is there for that. An abort means a newer question replaced this one.
      if (tapped && (reason as Error).name !== 'AbortError') setError('That did not work. Try again, or use your password.');
    }
  }, []);

  useEffect(() => {
    const askWhenSeen = () => { if (document.visibilityState === 'visible') void ask(false); };
    askWhenSeen();
    document.addEventListener('visibilitychange', askWhenSeen);
    return () => document.removeEventListener('visibilitychange', askWhenSeen);
  }, [ask]);

  // The pages underneath listen for swipes on the document, so touches here must not reach them.
  useEffect(() => {
    const element = root.current;
    if (!element) return;
    const stop = (event: Event) => event.stopPropagation();
    const kinds = ['touchstart', 'touchmove', 'touchend', 'touchcancel'];
    for (const kind of kinds) element.addEventListener(kind, stop, { passive: true });
    return () => { for (const kind of kinds) element.removeEventListener(kind, stop); };
  }, []);

  return (
    <div ref={root} data-lock-screen role="dialog" aria-modal="true" aria-label="Jeev is locked"
      className="fixed inset-0 z-[100] flex touch-none flex-col items-center bg-background px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[env(safe-area-inset-top)]">
      <div className="flex flex-1 flex-col items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small local vector, already cached for offline use */}
        <img src="/icon.svg" alt="" width={72} height={72} className="rounded-2xl" />
        <h1 className="mt-5 text-xl font-medium">Jeev is locked</h1>
      </div>
      <div className="w-full max-w-sm">
        {error ? <p role="alert" className="mb-4 text-center text-sm text-expense">{error}</p> : null}
        {withPassword ? <PasswordForm email={email} onError={setError} /> : (
          <button type="button" onClick={() => void ask(true)} className="h-12 w-full rounded-xl bg-ink text-sm font-medium text-background transition-transform active:scale-[.98]">{faceId ? 'Unlock with Face ID' : 'Unlock'}</button>
        )}
        <button type="button" onClick={() => { setError(null); setWithPassword(on => !on); }} className="mt-2 h-11 w-full text-sm font-medium text-muted">
          {withPassword ? (faceId ? 'Use Face ID' : 'Use this device’s lock') : 'Use your password'}
        </button>
      </div>
    </div>
  );
}

/** For when the phone can't check the person, or its passkey was deleted. The server checks the password, so it needs a connection. */
function PasswordForm({ email, onError }: { email: string; onError: (error: string | null) => void }) {
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!password) return onError('Enter your password');
    setBusy(true); onError(null);
    try {
      const { error } = await authClient.signIn.email({ email, password });
      if (!error) return openLock();
      onError(error.status === 401 ? 'That password is not right.' : error.message ?? 'Something went wrong. Try again.');
    } catch { onError('Could not reach the server. Your password needs a connection.'); }
    setBusy(false);
  }

  return (
    <form onSubmit={submit} noValidate>
      <p className="mb-3 truncate text-center text-sm text-muted">Password for {email}</p>
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <input type="password" name="password" autoComplete="current-password" autoFocus aria-label={`Password for ${email}`} value={password} onChange={e => setPassword(e.target.value)} placeholder="Password" className={`${inputClass} mb-3 h-12`} />
      <button type="submit" disabled={busy} className="flex h-12 w-full items-center justify-center rounded-xl bg-ink text-sm font-medium text-background transition-transform active:scale-[.98] disabled:opacity-60">
        {busy ? <Loader2 size={18} className="animate-spin" aria-label="Checking" /> : 'Unlock'}
      </button>
    </form>
  );
}
