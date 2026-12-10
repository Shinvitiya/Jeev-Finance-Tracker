'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authClient } from '@/lib/auth/client';

const field = 'h-11 w-full rounded-lg border border-line bg-surface px-4 text-[16px] text-ink outline-none transition-colors placeholder:text-subtle focus:border-muted';

/**
 * Two versions of the same text (sign-in and sign-up) stacked in one spot, cross-fading as `show` changes. Both stay in the
 * page, so the space is always the taller of the two and nothing jumps; the hidden one is out of reach for taps and screen readers.
 */
function Swap({ show, children, other }: { show: boolean; children: React.ReactNode; other: React.ReactNode }) {
  const layer = 'col-start-1 row-start-1 transition-opacity duration-300 motion-reduce:transition-none';
  return (
    <div className="grid">
      <div inert={!show} aria-hidden={!show} className={`${layer} ${show ? 'opacity-100' : 'opacity-0'}`}>{children}</div>
      <div inert={show} aria-hidden={show} className={`${layer} ${show ? 'opacity-0' : 'opacity-100'}`}>{other}</div>
    </div>
  );
}

export default function SignIn() {
  const router = useRouter();
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Sign-up is open unless the owner turned it off. Assumed open until the server says otherwise, since a fresh install needs it.
  const [signUpOpen, setSignUpOpen] = useState(true);
  const signingIn = mode === 'sign-in' || !signUpOpen;

  useEffect(() => {
    let live = true;
    fetch('/api/settings/signups', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .then((body: { allowed?: boolean } | null) => { if (live && body?.allowed === false) setSignUpOpen(false); })
      .catch(() => undefined);
    return () => { live = false; };
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { error: failure } = signingIn
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ email, password, name: name.trim() || email.split('@')[0] });
      if (failure) setError(failure.message ?? 'Something went wrong. Try again.');
      else router.replace('/');
    } catch {
      setError('Could not reach the server. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  const switchButton = (label: string) => (
    <button type="button" className="font-medium text-ink underline decoration-accent decoration-2 underline-offset-4"
      onClick={() => { setMode(signingIn ? 'sign-up' : 'sign-in'); setError(null); }}>
      {label}
    </button>
  );

  return (
    // Full screen height (the large viewport, as the layout uses). The content is anchored from the top rather than centred, so
    // the logo and heading stay put when the sign-up form grows by a field.
    <main className="mx-auto flex min-h-[100lvh] w-full max-w-sm flex-1 flex-col justify-start px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(4rem,calc(env(safe-area-inset-top)+14lvh))]">
      <Image src="/icon.png" alt="Jeev" width={96} height={96} priority className="mx-auto mb-8 size-24 rounded-[26px]" />
      <Swap show={signingIn} other={
        <>
          <h1 className="mb-2 text-center text-[30px] font-semibold tracking-tight text-ink">Create account</h1>
          <p className="mb-8 text-center text-[14px] leading-snug text-muted">Keep your money in one place, on every device.</p>
        </>
      }>
        <h1 className="mb-2 text-center text-[30px] font-semibold tracking-tight text-ink">Sign in</h1>
        <p className="mb-8 text-center text-[14px] leading-snug text-muted">Welcome back to Jeev.</p>
      </Swap>

      <form onSubmit={submit} className="space-y-3">
        {/* The name field opens and closes in place rather than appearing, so the fields below slide instead of jumping. */}
        <div inert={signingIn} aria-hidden={signingIn}
          className={`grid transition-[grid-template-rows,opacity,margin] duration-300 ease-out motion-reduce:transition-none ${signingIn ? '-mb-3 grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}>
          <div className="overflow-hidden">
            <input className={field} placeholder="Name" autoComplete="name" value={name} onChange={e => setName(e.target.value)} />
          </div>
        </div>
        <input className={field} type="email" placeholder="Email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} />
        <input className={field} type="password" placeholder="Password" required minLength={8}
          autoComplete={signingIn ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} />
        {error ? <p role="alert" className="px-1 text-[13px] text-expense">{error}</p> : null}
        <button type="submit" disabled={busy}
          className="mt-2 h-11 w-full rounded-lg bg-accent text-[16px] font-semibold text-accent-ink transition-transform active:scale-[0.98] disabled:opacity-50">
          <Swap show={signingIn} other={busy ? 'Please wait…' : 'Create account'}>{busy ? 'Please wait…' : 'Sign in'}</Swap>
        </button>
      </form>

      {signUpOpen ? (
        <div className="mt-8 text-[14px] text-muted">
          <Swap show={signingIn} other={<p className="text-center">Already have an account?{' '}{switchButton('Sign in')}</p>}>
            <p className="text-center">New user?{' '}{switchButton('Sign up')}</p>
          </Swap>
        </div>
      ) : null}
    </main>
  );
}
