'use client';

import { ChevronLeft, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useConfirm } from '@/components/confirm-dialog';
import { Card, Header, Screen, SectionTitle } from '@/components/ui';
import { useSync } from '@/sync/sync-provider';

interface Template { id: string; bank: string; direction: string; currency: string; sample: string }
interface Unreadable { id: string; sender: string | null; body: string | null }
const DIRECTIONS = [['expense', 'Money spent'], ['income', 'Money received'], ['transfer', 'Transfer'], ['refund', 'Refund']] as const;
const input = 'mb-3 h-11 w-full rounded-xl border border-transparent bg-surface px-3 text-[14px] text-ink outline-none';

export default function Teach() {
  const { status } = useSync();
  const { confirm, dialog } = useConfirm();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [unreadable, setUnreadable] = useState<Unreadable[]>([]);
  const [sample, setSample] = useState('');
  const [bank, setBank] = useState('');
  const [direction, setDirection] = useState<string>('expense');
  const [currency, setCurrency] = useState('LKR');
  const [amount, setAmount] = useState('');
  const [merchant, setMerchant] = useState('');
  const [lastFour, setLastFour] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/sms/teach');
      if (res.ok) { const body = await res.json(); setTemplates(body.templates); setUnreadable(body.unreadable); }
    } catch { setNote('You are offline. Connect to teach Jeev a format.'); }
  }, []);

  useEffect(() => {
    // Fetching the lists on arrival; state is only set after the response.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (status !== 'signed-out') void load();
  }, [status, load]);

  async function read() {
    setBusy(true); setNote(null);
    try {
      const res = await fetch('/api/sms/teach', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sample }) });
      const { proposal } = await res.json().catch(() => ({ proposal: null }));
      if (proposal) {
        setBank(proposal.bank); setDirection(proposal.direction); setCurrency(proposal.currency); setMerchant(proposal.merchant);
        setAmount((proposal.amountMinor / 100).toFixed(2)); setLastFour(proposal.lastFour ?? '');
        setNote('Gemini filled this in. Check that each value appears in the message exactly as written, then save.');
      } else setNote('Fill in the details below by copying them from the message exactly as written. Add a Gemini key under AI help to have this done for you.');
    } catch { setNote('Could not reach the server. Check your connection.'); }
    setBusy(false);
  }

  async function save() {
    setBusy(true); setNote(null);
    try {
      const res = await fetch('/api/sms/teach', { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sample, bank, direction, currency, amount, merchant, lastFour }) });
      const body = await res.json().catch(() => ({}));
      if (res.ok) {
        setNote(body.recovered ? `Learned. ${body.recovered} earlier message${body.recovered === 1 ? '' : 's'} could be read now and ${body.recovered === 1 ? 'is' : 'are'} in Activity to review.` : 'Learned. Messages like this one will now appear in Activity to review.');
        setSample(''); setAmount(''); setMerchant(''); setLastFour('');
        await load();
      } else setNote(body.message ?? 'Could not save that format.');
    } catch { setNote('Could not reach the server. Check your connection.'); }
    setBusy(false);
  }

  function askRemove(id: string) {
    confirm({ title: 'Forget this format?', body: 'Messages like it will no longer be read automatically.', confirmLabel: 'Forget', destructive: true, onConfirm: () => void remove(id) });
  }

  async function remove(id: string) {
    try { await fetch(`/api/sms/teach?id=${encodeURIComponent(id)}`, { method: 'DELETE' }); await load(); } catch { setNote('Could not remove it.'); }
  }

  return (
    <Screen>
      {dialog}
      <Link href="/settings" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Settings</Link>
      <Header title="Teach Jeev a message" />
      <p className="mb-2 px-1 text-[13px] leading-relaxed text-muted">
        Paste a bank SMS Jeev cannot read yet, say what each part is, and it will read every message that looks like it. Anything it reads this way is left for you to review.
      </p>

      {unreadable.length ? (
        <>
          <SectionTitle title="Messages Jeev could not read" />
          <Card className="mb-2 divide-y divide-line py-0">
            {unreadable.map(m => (
              <button key={m.id} type="button" onClick={() => { setSample(m.body ?? ''); setBank(''); setNote(null); }} className="block w-full py-3 text-left">
                <span className="block text-[12px] text-subtle">{m.sender}</span>
                <span className="line-clamp-2 text-[13px]">{m.body}</span>
              </button>
            ))}
          </Card>
        </>
      ) : null}

      <SectionTitle title="Example message" />
      <Card>
        {status === 'signed-out' ? <p className="text-[13px] text-muted">Sign in to teach Jeev.</p> : (
          <>
            <textarea value={sample} onChange={e => setSample(e.target.value)} rows={4} placeholder="Paste a bank SMS here" className={`${input} h-auto py-2`} />
            <button type="button" disabled={busy || sample.trim().length < 15} onClick={() => void read()} className="mb-4 h-11 w-full rounded-lg bg-surface-alt text-[14px] font-medium text-ink disabled:opacity-50">Read it</button>
            <p className="mb-1.5 text-[12px] font-medium text-subtle">What it says</p>
            <input value={bank} onChange={e => setBank(e.target.value)} placeholder="Bank, like Sampath Bank" className={input} />
            <div className="mb-3 flex flex-wrap gap-2">
              {DIRECTIONS.map(([value, label]) => (
                <button key={value} type="button" aria-pressed={direction === value} onClick={() => setDirection(value)}
                  className={`h-8 rounded-lg border px-2.5 text-[13px] ${direction === value ? 'border-transparent bg-ink text-background' : 'border-line text-muted'}`}>{label}</button>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={amount} onChange={e => setAmount(e.target.value)} placeholder="Amount, as written" inputMode="decimal" className={`${input} flex-1`} />
              <input value={currency} onChange={e => setCurrency(e.target.value.toUpperCase())} maxLength={3} className={`${input} w-20 text-center font-mono`} />
            </div>
            <input value={merchant} onChange={e => setMerchant(e.target.value)} placeholder="Merchant or payer, as written" className={input} />
            <input value={lastFour} onChange={e => setLastFour(e.target.value.replace(/\D/g, ''))} maxLength={4} inputMode="numeric" placeholder="Card or account last 4 digits (optional)" className={input} />
            <button type="button" disabled={busy || !sample.trim() || !bank.trim() || !amount.trim()} onClick={() => void save()} className="h-11 w-full rounded-xl bg-accent text-[14px] font-medium text-accent-ink disabled:opacity-50">Teach Jeev this format</button>
          </>
        )}
        {note ? <p className="mt-3 text-[12px] leading-relaxed text-muted">{note}</p> : null}
      </Card>

      {templates.length ? (
        <>
          <SectionTitle title="Formats Jeev knows" />
          <Card className="divide-y divide-line py-0">
            {templates.map(t => (
              <div key={t.id} className="flex items-center gap-3 py-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px]">{t.bank} · {t.direction} · {t.currency}</span>
                  <span className="line-clamp-1 text-[12px] text-muted">{t.sample}</span>
                </span>
                <button type="button" aria-label="Forget this format" onClick={() => askRemove(t.id)} className="text-muted"><Trash2 size={16} /></button>
              </div>
            ))}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}
