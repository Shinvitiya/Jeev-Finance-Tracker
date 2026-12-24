'use client';

import { ChevronLeft } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Chip, SwitchRow } from '@/components/form-parts';
import { Card, Header, Screen, SectionTitle } from '@/components/ui';
import { LOCK_DELAYS } from '@/core/app-lock';
import { canLock, setLockDelay, turnOffLock, turnOnLock, useLock } from '@/lib/app-lock';
import { useIsApple } from '@/lib/install-help';
import { useSync } from '@/sync/sync-provider';

export default function LockSettings() {
  const lock = useLock();
  const { email } = useSync();
  const faceId = useIsApple();
  const [able, setAble] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void canLock().then(setAble); }, []);

  const name = faceId ? 'Face ID' : 'your screen lock';
  const blocked = lock ? null
    : able === false ? 'This device or browser can’t do this. It needs a screen lock, such as Face ID or a passcode, and Jeev opened from its https address.'
    : !email ? 'Sign in first. Your password is the way in if your phone can’t check it’s you.'
    : null;

  async function change(on: boolean) {
    setError(null);
    if (!on) return turnOffLock();
    if (!email || busy) return;
    setBusy(true);
    try { await turnOnLock(email); } catch { setError('The lock was not turned on. Try again and confirm when your phone asks.'); }
    setBusy(false);
  }

  return (
    <Screen>
      <Link href="/settings" className="mb-2 inline-flex items-center text-sm font-medium text-muted hover:text-ink"><ChevronLeft size={18} />Settings</Link>
      <Header title={faceId ? 'Face ID lock' : 'App lock'} />
      <div className={blocked || able === null || busy ? 'pointer-events-none opacity-50' : ''} inert={!!blocked || able === null || busy}>
        <SwitchRow checked={lock !== null} onChange={on => void change(on)} title="Lock Jeev" body={`Asks for ${name} when you open the app, so no one else holding your phone can see your money`} />
      </div>
      {blocked ? <p className="mb-5 px-0.5 text-sm text-muted">{blocked}</p> : null}
      {error ? <p role="alert" className="mb-5 px-0.5 text-sm text-expense">{error}</p> : null}

      {lock ? (
        <section className="animate-[fade-in_.25s_ease-out]">
          <SectionTitle title="Lock when I leave the app" />
          <div className="flex flex-wrap gap-2">
            {LOCK_DELAYS.map(delay => <Chip key={delay.ms} selected={lock.afterMs === delay.ms} onClick={() => setLockDelay(delay.ms)}>{delay.label}</Chip>)}
          </div>
          <p className="mt-3 px-0.5 text-xs text-muted">Closing Jeev fully always locks it.</p>
        </section>
      ) : null}

      <SectionTitle title="Good to know" />
      <Card>
        <ul className="space-y-3 text-pretty text-sm text-muted">
          <li><span className="text-ink">If {faceId ? 'Face ID' : 'it'} fails,</span> use your phone’s passcode, or your Jeev password with a connection.</li>
          <li><span className="text-ink">Only this device is locked.</span> Turn it on again on any other you use.</li>
          <li><span className="text-ink">It hides your screen.</span> It does not encrypt what is stored on the phone, so keep a passcode on the phone itself.</li>
          <li><span className="text-ink">It saves a passkey</span> called “Jeev app lock” with your passwords. If you turn the lock off, you can delete it there.</li>
        </ul>
      </Card>
    </Screen>
  );
}
