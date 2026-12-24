'use client';

import { Check, CloudOff, Loader2, RefreshCw, Smartphone } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useFinance } from '@/components/finance-provider';
import { MenuRow, MessageDemo, SettingsSection, Switch, TidyDemo } from '@/components/settings-parts';
import { ProfileHeading } from '@/components/profile';
import { CloseButton } from '@/components/tab-history';
import { Card, Header, Money, Screen } from '@/components/ui';
import { billStatus } from '@/core/bills';
import { outstandingByCurrency } from '@/core/ious';
import { useLock } from '@/lib/app-lock';
import { useInstallHelp, useIsApple } from '@/lib/install-help';
import { useSync, type SyncStatus } from '@/sync/sync-provider';

const SYNC: Record<SyncStatus, { title: string; icon: typeof Check; tone: string }> = {
  'signed-out': { title: 'Only on this phone', icon: Smartphone, tone: 'bg-surface-alt text-ink' },
  syncing: { title: 'Saving your changes', icon: RefreshCw, tone: 'bg-surface-alt text-ink' },
  synced: { title: 'Everything is saved', icon: Check, tone: 'bg-income text-background' },
  offline: { title: 'You are offline', icon: CloudOff, tone: 'bg-surface-alt text-warning' },
  error: { title: 'Could not sync', icon: CloudOff, tone: 'bg-surface-alt text-expense' },
};

const plural = (n: number, one: string) => `${n.toLocaleString('en-GB')} ${one}${n === 1 ? '' : 's'}`;

/** How long ago something happened, for a time that is nearly always recent. */
function ago(iso: string): string {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  return new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

/** Whether your records are safe, said first and in words, with who you are signed in as and what is being kept. */
function SyncPanel() {
  const { status, lastSyncedAt, syncNow, signOut } = useSync();
  const { transactions, accounts } = useFinance();
  const { title, icon: Icon, tone } = SYNC[status];
  const kept = `${plural(transactions.length, 'transaction')} in ${plural(accounts.length, 'account')}`;
  const note = status === 'signed-out' ? `${kept}. Sign in to back them up and use them on other devices.`
    : status === 'offline' ? `${kept}. Your changes will sync when you are back online.`
    : status === 'synced' && lastSyncedAt ? `${kept}, synced ${ago(lastSyncedAt)}`
    : kept;
  const button = 'flex h-11 flex-1 items-center justify-center rounded-xl text-sm font-medium transition-transform active:scale-[.98]';
  return (
    <Card>
      <div className="flex items-start gap-4">
        <div className="min-w-0 flex-1" role="status">
          <p className="text-base font-medium">{title}</p>
          <p className="mt-0.5 text-pretty text-sm text-muted">{note}</p>
        </div>
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-full transition-colors duration-300 ${tone}`} aria-hidden>
          <Icon key={status} size={18} strokeWidth={2.25} className={status === 'syncing' ? 'animate-spin' : 'animate-[icon-pop_.35s_ease-out]'} />
        </span>
      </div>
      {status === 'signed-out' ? <Link href="/sign-in" className={`${button} mt-5 bg-ink text-background`}>Sign in</Link> : (
        <>
          <div className="mt-5 flex gap-2">
            <button type="button" onClick={() => void syncNow()} disabled={status === 'syncing'} className={`${button} bg-surface-alt text-ink disabled:opacity-50`}>{status === 'error' ? 'Try again' : 'Sync now'}</button>
            <button type="button" onClick={() => void signOut()} className={`${button} bg-surface-alt text-ink`}>Sign out</button>
          </div>
          <p className="mt-4 text-xs text-subtle">Signing out keeps your data on this phone</p>
        </>
      )}
    </Card>
  );
}

/** Tidying merchants with Gemini. It needs a key first, so without one the button is off and the line under it says why. */
function Tidy() {
  const { status: signIn } = useSync();
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (signIn === 'signed-out') return;
    void fetch('/api/settings/gemini').then(r => (r.ok ? r.json() : null)).then(b => setHasKey(b ? !!b.configured : null)).catch(() => setHasKey(null));
    void fetch('/api/merchants/tidy').then(r => (r.ok ? r.json() : null)).then(b => setLast(b?.lastTidiedAt ?? null)).catch(() => undefined);
  }, [signIn]);

  const enabled = hasKey === true && signIn !== 'signed-out';

  async function run() {
    setRunning(true); setResult(null);
    try {
      const res = await fetch('/api/merchants/tidy', { method: 'POST' });
      const body = await res.json().catch(() => ({})) as { changed?: number; checked?: number; failed?: number; error?: string; tidiedAt?: string | null };
      if (!res.ok) {
        const reason = body.error === 'no_key' ? 'No key is saved.' : body.error === 'signed_out' ? 'You are signed out.' : `The server answered ${res.status}.`;
        setResult({ tone: 'error', text: `Could not tidy the names. ${reason}` });
      } else if (body.failed) {
        setResult({ tone: 'error', text: `${body.failed} names could not be read${body.error ? ` (${body.error})` : ''}. ${body.changed ?? 0} transactions were updated. Run it again to finish the rest.` });
      } else {
        setLast(body.tidiedAt ?? null);
        setResult({ tone: 'ok', text: body.checked ? `Done. ${body.changed ?? 0} of ${body.checked} transactions updated. They appear after the next sync.` : 'Nothing new since the last time.' });
      }
    } catch { setResult({ tone: 'error', text: 'Could not reach the server. Check your connection.' }); }
    setRunning(false);
  }

  const lastText = last ? `Last run ${new Date(last).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. Only newer transactions are checked.` : 'The first run checks every transaction.';
  return (
    <>
      <div className="border-b border-line pb-5 pt-4">
        <TidyDemo />
        <button type="button" disabled={!enabled || running} onClick={() => void run()} className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-surface-alt text-sm font-medium text-ink transition-transform active:scale-[.98] disabled:opacity-50">
          {running ? <><Loader2 size={16} className="animate-spin" />Tidying your merchants</> : 'Tidy my merchants'}
        </button>
        <p role={result?.tone === 'error' ? 'alert' : 'status'} className={`mt-3 text-xs ${result?.tone === 'error' ? 'text-expense' : 'text-muted'}`}>
          {running ? 'This can take a few minutes. Keep this page open.'
            : result ? result.text
            : signIn === 'signed-out' ? 'Sign in to use this.'
            : hasKey === false ? 'Add your Gemini key below first.'
            : lastText}
        </p>
      </div>
      <MenuRow title="Gemini key" value={hasKey === null ? undefined : hasKey ? 'Added' : 'Not added'} href="/settings/ai" />
      <MenuRow title="Edit merchants yourself" href="/settings/merchants" />
    </>
  );
}

/** Whether other people may create an account. On by default; the owner turns it off once their own account exists. */
function Signups() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch('/api/settings/signups', { cache: 'no-store' }).then(r => (r.ok ? r.json() : null)).then(b => setAllowed(b ? !!b.allowed : null)).catch(() => undefined);
  }, []);

  async function toggle() {
    if (allowed == null || busy) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch('/api/settings/signups', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ allowed: !allowed }) });
      if (res.ok) setAllowed(!allowed);
      else setError(res.status === 503 ? 'The database needs its latest migration first.' : `Could not save. The server answered ${res.status}.`);
    } catch { setError('Could not reach the server. Check your connection.'); }
    setBusy(false);
  }

  return (
    <div className="border-b border-line py-3.5 last:border-0">
      <button type="button" role="switch" aria-checked={allowed ?? false} disabled={allowed == null || busy} onClick={() => void toggle()} className="flex w-full items-center gap-4 text-left disabled:opacity-50">
        <span className="min-w-0 flex-1">
          <span className="block text-sm">Allow new sign-ups</span>
          <span className="block text-xs text-muted">{allowed === false ? 'No one else can create an account' : 'Anyone with the link can create an account'}</span>
        </span>
        <Switch on={allowed ?? false} />
      </button>
      {error ? <p role="alert" className="mt-2 text-xs text-expense">{error}</p> : null}
    </div>
  );
}

export default function Settings() {
  const { status } = useSync();
  const { accounts, categories, ious, bills, costTemplates } = useFinance();
  // Only in a phone's browser, and gone once Jeev is installed (or marked as added), so it is not a permanent button.
  const { show: showInstall } = useInstallHelp();
  const lock = useLock();
  const apple = useIsApple();
  const owed = outstandingByCurrency(ious, 'lent').LKR ?? 0;
  const owe = outstandingByCurrency(ious, 'borrowed').LKR ?? 0;
  const active = bills.filter(b => billStatus(b) === 'active').length;
  return (
    <Screen>
      <Header title="Settings" right={<CloseButton label="Close settings" />} />
      <ProfileHeading />
      <SyncPanel />

      {showInstall ? (
        <Link href="/settings/install" className="mt-3 flex h-12 items-center justify-between rounded-xl bg-ink px-4 text-sm font-medium text-background transition-transform active:scale-[.98]">
          Add Jeev to your Home Screen<span className="opacity-60">Show me how</span>
        </Link>
      ) : null}

      <SettingsSection title="Your money">
        <MenuRow title="Accounts" value={accounts.length || 'None'} href="/accounts" />
        <MenuRow title="To receive" value={owed ? <Money minor={owed} className="text-income" /> : 'Nothing'} href="/owed" />
        <MenuRow title="To pay back" value={owe ? <Money minor={owe} className="text-expense" /> : 'Nothing'} href="/to-pay" />
        <MenuRow title="Recurring" value={active ? `${active} active` : 'None'} href="/recurring" />
        <MenuRow title="Templates" value={costTemplates.length || 'None'} href="/templates" />
      </SettingsSection>

      <SettingsSection title="Bank messages" body="Texts from your bank become transactions on their own">
        <MessageDemo category={categories.find(c => c.id === 'system.groceries')} />
        <MenuRow title="Set up automatic tracking" href="/settings/automatic-tracking" />
        <MenuRow title="Teach Jeev a message" href="/settings/teach" />
      </SettingsSection>

      <SettingsSection title="Merchant names" body="Gemini turns the codes banks send into names you know">
        <Tidy />
      </SettingsSection>

      <SettingsSection title="Your data">
        <MenuRow title={apple ? 'Face ID lock' : 'App lock'} value={lock ? 'On' : 'Off'} href="/settings/lock" />
        <MenuRow title="Backup and export" href="/settings/backup" />
        {status === 'signed-out' ? null : <Signups />}
      </SettingsSection>
    </Screen>
  );
}
