'use client';

import { Check, ChevronLeft, CirclePlay, ChevronRight, Copy, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import { Card, Header, Screen } from '@/components/ui';
import { formatMoney } from '@/core/money';
import { smsOccurredAt } from '@/core/sms-ingest';
import { parsePreviewBankMessage } from '@/core/sms-preview';
import { useSync } from '@/sync/sync-provider';

interface TokenInfo { id: string; label: string | null; created_at: string; last_used_at: string | null }

/** A numbered heading, so the page reads as one setup in order rather than separate settings. */
function StepHeading({ n, title, hint }: { n: number; title: string; hint?: string }) {
  return (
    <div className="mb-2 mt-7 flex items-start gap-2.5 px-1">
      <span className="mt-px flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-alt font-mono text-[11px] text-muted">{n}</span>
      <div>
        <h2 className="text-[14px] font-medium text-ink">{title}</h2>
        {hint ? <p className="text-[12px] text-muted">{hint}</p> : null}
      </div>
    </div>
  );
}

/** Copies text, trying the modern clipboard first and an old-style selection copy where it isn't allowed. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.append(box);
    box.select();
    try { return document.execCommand('copy'); } catch { return false; } finally { box.remove(); }
  }
}

/** A value with a copy button. The button turns into a green tick with "Copied" for a moment, so it is clear it worked. */
function CopyField({ value }: { value: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function onCopy() {
    clearTimeout(timer.current);
    setState((await copyText(value)) ? 'copied' : 'failed');
    timer.current = setTimeout(() => setState('idle'), 1800);
  }

  const copied = state === 'copied';
  return (
    <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 transition-colors duration-300 ${copied ? 'border-income/60 bg-income/10' : state === 'failed' ? 'border-expense/60 bg-expense/10' : 'border-line bg-surface-alt'}`}>
      <code className="min-w-0 flex-1 break-all text-[12px] text-ink">{value}</code>
      <button type="button" aria-label={copied ? 'Copied' : 'Copy'} onClick={() => void onCopy()}
        className={`relative flex h-7 shrink-0 items-center gap-1 overflow-hidden rounded-md px-2 text-[12px] font-medium transition-[background-color,color,transform] duration-300 active:scale-95 ${copied ? 'bg-income/20 text-income' : state === 'failed' ? 'text-expense' : 'text-muted'}`}>
        <span className="relative size-4">
          <Copy size={16} className={`absolute inset-0 transition-all duration-200 ${copied ? 'scale-50 opacity-0' : 'scale-100 opacity-100'}`} />
          <Check size={16} strokeWidth={2.5} className={`absolute inset-0 transition-all duration-300 ease-[cubic-bezier(.34,1.56,.64,1)] ${copied ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}`} />
        </span>
        <span aria-live="polite" className={`grid transition-all duration-300 ${copied || state === 'failed' ? 'grid-cols-[1fr] opacity-100' : 'grid-cols-[0fr] opacity-0'}`}>
          <span className="overflow-hidden whitespace-nowrap">{copied ? 'Copied' : state === 'failed' ? 'Failed' : ''}</span>
        </span>
      </button>
    </div>
  );
}

function Tester() {
  const [sender, setSender] = useState('COMBANK');
  const [text, setText] = useState('');
  const parsed = text.trim() ? parsePreviewBankMessage(text, sender) : null;
  const field = 'w-full rounded-xl border border-transparent bg-surface px-3 text-[14px] text-ink outline-none';
  return (
    <Card>
      <input value={sender} onChange={e => setSender(e.target.value)} placeholder="Sender, e.g. COMBANK" className={`${field} mb-2 h-11`} />
      <textarea value={text} onChange={e => setText(e.target.value)} rows={4} placeholder="Paste a bank SMS here to see how Jeev reads it"
        className={`${field} py-2`} />
      {text.trim() ? (
        <p className="mt-3 text-[13px] text-muted">
          {parsed ? (
            <>
              {parsed.bank}: {parsed.direction} of {formatMoney(parsed.amountMinor, parsed.currency)} at {parsed.merchant}
              {parsed.lastFour ? `, ${parsed.identifierKind === 'card' ? 'card' : 'account'} ending ${parsed.lastFour}` : ''}.{' '}
              Time: {smsOccurredAt(text, new Date()).toLocaleString()}.{' '}
              {parsed.autoConfirmEligible ? 'Added automatically once it matches one of your accounts.' : 'Would be added for you to review.'}
            </>
          ) : 'Jeev cannot read this one. From a bank sender it is saved so support for it can be added.'}
        </p>
      ) : null}
    </Card>
  );
}

export default function AutomaticTracking() {
  const { status } = useSync();
  const { confirm, dialog } = useConfirm();
  const [tokens, setTokens] = useState<TokenInfo[]>([]);
  const [fresh, setFresh] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The site's address, known only in the browser; empty while rendering on the server.
  const origin = useSyncExternalStore(() => () => {}, () => window.location.origin, () => '');

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/sms/tokens');
      if (res.ok) setTokens((await res.json()).tokens);
      else setError(res.status === 401 ? 'Sign in first.' : 'Could not load your tokens.');
    } catch { setError('You are offline. Connect to manage tokens.'); }
  }, []);

  useEffect(() => {
    // Fetching the list from the server on arrival; its state is only set after the response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (status !== 'signed-out') void load();
  }, [status, load]);

  async function create() {
    setError(null);
    try {
      const res = await fetch('/api/sms/tokens', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ label: 'iPhone' }) });
      if (!res.ok) throw new Error();
      setFresh((await res.json()).token);
      await load();
    } catch { setError('Could not create a token. Check your connection.'); }
  }

  function askRevoke(id: string) {
    confirm({ title: 'Revoke this token?', body: 'The Shortcut using it will stop working.', confirmLabel: 'Revoke', destructive: true, onConfirm: () => void revoke(id) });
  }

  async function revoke(id: string) {
    try { await fetch(`/api/sms/tokens?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); await load(); }
    catch { setError('Could not revoke. Check your connection.'); }
  }

  return (
    <Screen>
      {dialog}
      <Link href="/settings" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Settings</Link>
      <Header title="Set up automatic tracking" />
      <p className="px-1 text-[13px] leading-relaxed text-muted">
        Your iPhone sends each bank SMS to Jeev, which turns it into a transaction. Only messages from your banks are kept. Setting it up takes four steps, once.
      </p>

      <StepHeading n={1} title="Create a token" hint="Like a password that lets your iPhone send messages to Jeev." />
      <Card>
        {status === 'signed-out' ? <p className="text-[13px] text-muted">Sign in to make a token.</p> : (
          <>
            {fresh ? (
              <div className="mb-3">
                <p className="mb-1.5 text-[12px] text-muted">Copy this now. It is shown only once.</p>
                <CopyField value={fresh} />
              </div>
            ) : null}
            <ul className="divide-y divide-line">
              {tokens.map(token => (
                <li key={token.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 text-[13px]">
                    {token.label ?? 'Token'}
                    <span className="block text-[12px] text-muted">
                      {token.last_used_at ? `Last used ${new Date(token.last_used_at).toLocaleString()}` : 'Not used yet'}
                    </span>
                  </span>
                  <button type="button" aria-label="Revoke token" onClick={() => askRevoke(token.id)} className="text-muted"><Trash2 size={16} /></button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => void create()}
              className="mt-3 h-11 w-full rounded-xl bg-accent text-[14px] font-medium text-accent-ink">Create a token</button>
          </>
        )}
        {error ? <p className="mt-2 text-[12px] text-expense">{error}</p> : null}
      </Card>

      <StepHeading n={2} title="Copy the address" hint="Where your iPhone sends the messages." />
      <CopyField value={`${origin}/api/sms/ingest`} />

      <StepHeading n={3} title="Build the automations" hint="In the Shortcuts app, using the token and address above." />
      <Link href="/settings/shortcut-guide" className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-surface-alt"><CirclePlay size={18} className="text-muted" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[14px] text-ink">Watch the walkthrough</span>
          <span className="block text-[12px] text-muted">Seven short steps, shown on a phone</span>
        </span>
        <ChevronRight size={16} className="text-subtle" />
      </Link>

      <StepHeading n={4} title="Check it works" hint="Paste a bank SMS to see how Jeev reads it. Optional." />
      <Tester />
    </Screen>
  );
}
