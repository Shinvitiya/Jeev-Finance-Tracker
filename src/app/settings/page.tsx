'use client';

import { ArrowUpRight, ChevronRight, Cloud, DatabaseBackup, GraduationCap, HandCoins, LayoutList, Loader2, LogOut, MessageSquareText, Repeat, Sparkles, SquarePlus, Tags, UserPlus, Wallet, WandSparkles, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Card, Header, Screen, SectionTitle } from '@/components/ui';
import { useInstallHelp } from '@/lib/install-help';
import { useSync, type SyncStatus } from '@/sync/sync-provider';

function Row({ icon: Icon, title, body, href, onClick, badge }: { icon: LucideIcon; title: string; body: string; href?: string; onClick?: () => void; badge?: string }) {
  const content = (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-alt"><Icon size={16} className="text-muted" /></span>
      <span className="min-w-0 flex-1 text-left">
        <span className="flex items-center gap-2 text-[14px]">{title}{badge ? <span className="text-[12px] text-subtle">{badge}</span> : null}</span>
        <span className="block text-[12px] text-muted">{body}</span>
      </span>
      {href || onClick ? <ChevronRight size={16} className="text-subtle" /> : null}
    </>
  );
  const className = 'flex w-full items-center gap-3 py-3 text-left';
  if (href) return <Link href={href} className={className}>{content}</Link>;
  if (onClick) return <button type="button" onClick={onClick} className={className}>{content}</button>;
  return <div className={`${className} opacity-60`}>{content}</div>;
}

const SYNC_BODY: Record<SyncStatus, string> = {
  'signed-out': 'Sign in to back up your data and use it on other devices',
  syncing: 'Syncing…',
  synced: 'Up to date',
  offline: 'Offline. Changes will sync when you are back online',
  error: 'Could not sync. Tap to try again',
};

/** Gemini needs a key before it can tidy anything, so without one this is greyed out and says why. */
function TidyRow() {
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

  const lastText = last ? `Last tidied ${new Date(last).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}. Only newer transactions are checked.` : 'Never tidied. The first run checks everything.';
  return (
    <div className="py-3">
      <button type="button" disabled={!enabled || running} onClick={() => void run()} className={`flex w-full items-center gap-3 text-left ${enabled ? '' : 'opacity-50'}`}>
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-alt">
          {running ? <Loader2 size={16} className="animate-spin text-muted" /> : <WandSparkles size={16} className="text-muted" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px]">{running ? 'Tidying with Gemini…' : 'Tidy merchants'}</span>
          <span className="block text-[12px] text-muted">{enabled ? (running ? 'This can take a few minutes. Keep this page open.' : `Shorter names, categories and logos. ${lastText}`) : 'Shorter names, categories and logos for your transactions'}</span>
        </span>
      </button>
      {!enabled && signIn !== 'signed-out' && hasKey === false ? (
        <p className="mt-2 rounded-lg bg-surface-alt px-3 py-2 text-[12px] text-muted">
          Add your Gemini key first. <Link href="/settings/ai" className="text-accent underline">Go to AI help</Link>
        </p>
      ) : null}
      {signIn === 'signed-out' ? <p className="mt-2 rounded-lg bg-surface-alt px-3 py-2 text-[12px] text-muted">Sign in to use this.</p> : null}
      {result ? <p role={result.tone === 'error' ? 'alert' : 'status'} className={`mt-2 text-[12px] ${result.tone === 'error' ? 'text-expense' : 'text-muted'}`}>{result.text}</p> : null}
    </div>
  );
}

/** Whether other people may create an account. On by default; the owner turns it off once their own account exists. */
function SignupsRow() {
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
    <div className="py-3">
      <button type="button" role="switch" aria-checked={allowed ?? false} disabled={allowed == null || busy} onClick={() => void toggle()} className="flex w-full items-center gap-3 text-left disabled:opacity-50">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-surface-alt"><UserPlus size={16} className="text-muted" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px]">Allow new sign-ups</span>
          <span className="block text-[12px] text-muted">{allowed === false ? 'Off. The sign-up option is hidden and no one else can create an account' : 'Turn this off once you have your account, to keep Jeev just for you'}</span>
        </span>
        <span aria-hidden className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${allowed ? 'bg-income' : 'bg-surface-alt'}`}>
          <span className={`size-5 rounded-full bg-white transition-transform ${allowed ? 'translate-x-4' : ''}`} />
        </span>
      </button>
      {error ? <p role="alert" className="mt-2 text-[12px] text-expense">{error}</p> : null}
    </div>
  );
}

export default function Settings() {
  const { status, email, syncNow, signOut } = useSync();
  // Only in a phone's browser, and gone once Jeev is installed (or marked as added), so it is not a permanent button.
  const { show: showInstall } = useInstallHelp();
  return (
    <Screen>
      <Header title="Settings" />

      <SectionTitle title="Account" />
      <Card className="mb-4 divide-y divide-line py-0">
        {status === 'signed-out'
          ? <Row icon={Cloud} title="Sign in" body={SYNC_BODY[status]} href="/sign-in" />
          : <Row icon={Cloud} title={email ?? 'Signed in'} body={SYNC_BODY[status]} onClick={syncNow} />}
        {status === 'signed-out' ? null : <SignupsRow />}
        {status === 'signed-out' ? null
          : <Row icon={LogOut} title="Sign out" body="Your data stays on this device" onClick={() => void signOut()} />}
      </Card>

      {showInstall ? (
        <>
          <SectionTitle title="Install" />
          <Card className="mb-4 py-0">
            <Row icon={SquarePlus} title="Add Jeev to your Home Screen" body="Opens full screen and works offline" href="/settings/install" />
          </Card>
        </>
      ) : null}

      <SectionTitle title="Money" />
      <Card className="mb-4 divide-y divide-line py-0">
        <Row icon={Wallet} title="Accounts" body="Banks, cards and cash" href="/accounts" />
        <Row icon={HandCoins} title="To receive" body="Money you lent or are waiting to be paid" href="/owed" />
        <Row icon={ArrowUpRight} title="To pay back" body="Money you borrowed and still owe" href="/to-pay" />
        <Row icon={Repeat} title="Recurring" body="Subscriptions and instalment plans" href="/recurring" />
        <Row icon={LayoutList} title="Templates" body="Costs you often log together" href="/templates" />
        <Row icon={Tags} title="Merchants" body="Fix a merchant's name, category or logo" href="/settings/merchants" />
        <Row icon={DatabaseBackup} title="Backup and export" body="Save a copy, or bring one back" href="/settings/backup" />
      </Card>

      <SectionTitle title="Bank messages" />
      <Card className="mb-4 divide-y divide-line py-0">
        <Row icon={MessageSquareText} title="Set up automatic tracking" body="Connect your iPhone so bank SMS become transactions" href="/settings/automatic-tracking" />
        <Row icon={GraduationCap} title="Teach Jeev a message" body="Show it one SMS so it can read every one like it" href="/settings/teach" />
      </Card>

      <SectionTitle title="AI" />
      <Card className="divide-y divide-line py-0">
        <Row icon={Sparkles} title="AI help" body="Your Gemini key, for reading new banks" href="/settings/ai" />
        <TidyRow />
      </Card>

      <p className="mt-6 text-center text-[12px] text-subtle">
        {status === 'signed-out' ? 'Stored only on this device' : 'Stored on this device and synced to your account'}
      </p>
    </Screen>
  );
}
