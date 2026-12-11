'use client';

import { Check, ChevronLeft, ClipboardPaste, ExternalLink, Eye, EyeOff, KeyRound, Loader2, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import { Card, Header, Screen, SectionTitle } from '@/components/ui';
import { useSync } from '@/sync/sync-provider';

interface Status { configured: boolean; hint: string | null }

const MESSAGES: Record<string, string> = {
  bad_key: 'That does not look like a Gemini key. Copy it again from Google AI Studio.',
  rejected: 'Google did not accept that key. Check it is correct and that the Gemini API is enabled for it.',
  server_not_ready: 'Jeev’s server is not set up to store keys yet. Ask whoever runs it to set JEEV_SECRET.',
};

const USES = [
  'Read bank messages Jeev does not know yet',
  'Shorten merchant names, pick a category and find a logo',
  'Everything Gemini reads is left for you to review',
];

export default function AiSettings() {
  const { status: signIn } = useSync();
  const { confirm, dialog } = useConfirm();
  const [status, setStatus] = useState<Status | null>(null);
  const [key, setKey] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (signIn === 'signed-out') return;
    void fetch('/api/settings/gemini').then(r => (r.ok ? r.json() : null)).then(b => { if (b) setStatus(b); }).catch(() => undefined);
  }, [signIn]);

  async function save() {
    setBusy(true); setNote(null);
    try {
      const res = await fetch('/api/settings/gemini', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) });
      if (res.ok) { setStatus(await res.json()); setKey(''); setVisible(false); setNote({ tone: 'ok', text: 'Key saved.' }); }
      else {
        const body = await res.json().catch(() => ({})) as { error?: string; detail?: string };
        setNote({ tone: 'error', text: `${MESSAGES[body.error ?? ''] ?? 'Could not save the key.'}${body.detail ? ` Google said: ${body.detail}` : ''}` });
      }
    } catch { setNote({ tone: 'error', text: 'Could not reach the server. Check your connection.' }); }
    setBusy(false);
  }

  function askRemove() {
    confirm({ title: 'Remove the saved key?', body: 'Jeev will stop using Gemini until you add one again.', confirmLabel: 'Remove', destructive: true, onConfirm: () => void remove() });
  }

  async function remove() {
    setBusy(true); setNote(null);
    try { await fetch('/api/settings/gemini', { method: 'DELETE' }); setStatus({ configured: false, hint: null }); setNote({ tone: 'ok', text: 'Key removed.' }); }
    catch { setNote({ tone: 'error', text: 'Could not remove it. Check your connection.' }); }
    setBusy(false);
  }

  async function paste() {
    try { setKey((await navigator.clipboard.readText()).trim()); } catch { setNote({ tone: 'error', text: 'Could not read the clipboard. Paste into the box instead.' }); }
  }

  const connected = status?.configured === true;
  return (
    <Screen>
      {dialog}
      <Link href="/settings" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Settings</Link>
      <Header title="AI help" />

      {signIn === 'signed-out' ? (
        <Card><p className="text-[13px] text-muted">Sign in to add a Gemini key.</p></Card>
      ) : (
        <>
          <Card className="mb-4">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-surface-alt"><KeyRound size={20} className="text-muted" /></span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium">Gemini</p>
                <p className="text-[12px] text-muted">{status === null ? 'Checking…' : connected ? 'Your own key from Google AI Studio' : 'Not connected'}</p>
              </div>
              {connected ? (
                <span className="flex items-center gap-1 rounded-full bg-surface-alt px-2.5 py-1 text-[12px] font-medium text-income"><Check size={12} />Connected</span>
              ) : null}
            </div>
            {connected ? (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-transparent bg-surface px-3 py-2.5">
                <span className="font-mono text-[13px] text-muted">•••• •••• •••• {status?.hint}</span>
                <button type="button" disabled={busy} onClick={askRemove} className="text-[13px] font-medium text-expense disabled:opacity-50">Remove</button>
              </div>
            ) : null}
          </Card>

          <SectionTitle title={connected ? 'Replace key' : 'Add your key'} />
          <Card>
            <label htmlFor="gemini-key" className="mb-1.5 block text-[12px] font-medium text-muted">API key</label>
            <div className="mb-3 flex items-center rounded-xl border border-transparent bg-surface focus-within:border-ink/30">
              <input id="gemini-key" type={visible ? 'text' : 'password'} autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                value={key} onChange={e => setKey(e.target.value)} placeholder="AIza…"
                className="h-11 min-w-0 flex-1 bg-transparent px-3 font-mono text-[13px] text-ink outline-none" />
              <button type="button" onClick={() => setVisible(v => !v)} aria-label={visible ? 'Hide key' : 'Show key'} className="flex size-11 items-center justify-center text-muted">
                {visible ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button type="button" onClick={() => void paste()} aria-label="Paste from clipboard" className="flex size-11 items-center justify-center border-l border-line text-muted">
                <ClipboardPaste size={16} />
              </button>
            </div>
            <button type="button" disabled={busy || key.trim().length < 20} onClick={() => void save()}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-accent text-[14px] font-medium text-accent-ink disabled:opacity-50">
              {busy ? <><Loader2 size={16} className="animate-spin" />Checking with Google…</> : connected ? 'Check and replace' : 'Check and save'}
            </button>
            {note ? <p role={note.tone === 'error' ? 'alert' : 'status'} className={`mt-3 text-[12px] leading-relaxed ${note.tone === 'error' ? 'text-expense' : 'text-muted'}`}>{note.text}</p> : null}
            <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="mt-3 flex w-fit items-center gap-1 text-[13px] text-accent">
              Get a free key from Google AI Studio<ExternalLink size={12} />
            </a>
          </Card>

          <SectionTitle title="What it does" />
          <Card>
            <ul className="space-y-2.5">
              {USES.map(text => (
                <li key={text} className="flex items-start gap-2.5 text-[13px]"><Check size={15} className="mt-0.5 shrink-0 text-income" />{text}</li>
              ))}
            </ul>
            <p className="mt-4 flex items-start gap-2 border-t border-line pt-3 text-[12px] leading-relaxed text-muted">
              <ShieldCheck size={15} className="mt-0.5 shrink-0" />
              Your key is stored encrypted on Jeev’s server and never shown again. Only messages that contain an amount of money are sent to Google, never passwords or codes.
            </p>
          </Card>
        </>
      )}
    </Screen>
  );
}
