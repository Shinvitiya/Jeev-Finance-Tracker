'use client';

import { ChevronDown, ChevronLeft, Loader2, Search } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Collapse } from '@/components/collapse';
import { useFinance } from '@/components/finance-provider';
import { MerchantLogo, resetLearnedDomains } from '@/components/logos';
import { REFRESH_EVENT } from '@/components/pull-to-refresh';
import { Card, EmptyState, Header, Screen } from '@/components/ui';
import { useSync } from '@/sync/sync-provider';

interface Merchant { name: string; count: number; categoryId: string | null; domain: string | null; edited: boolean }

const ERRORS: Record<string, string> = {
  bad_name: 'Give it a name between 2 and 40 characters.',
  bad_domain: 'That does not look like a website. Try something like keellssuper.com.',
};

function Editor({ merchant, onDone }: { merchant: Merchant; onDone: (changed: boolean) => void }) {
  const { categories } = useFinance();
  const { syncNow } = useSync();
  const expense = categories.filter(c => c.type === 'expense' && !c.is_archived);
  const [name, setName] = useState(merchant.name);
  const [categoryId, setCategoryId] = useState(merchant.categoryId ?? '');
  const [domain, setDomain] = useState(merchant.domain ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true); setError(null);
    try {
      const res = await fetch('/api/merchants', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: merchant.name, newName: name, categoryId: categoryId || null, domain }),
      });
      const body = await res.json().catch(() => ({})) as { error?: string };
      if (!res.ok) { setError(ERRORS[body.error ?? ''] ?? `Could not save. The server answered ${res.status}.`); setBusy(false); return; }
      syncNow();
      onDone(true);
    } catch { setError('Could not reach the server. Check your connection.'); setBusy(false); }
  }

  const field = 'h-11 w-full rounded-xl border border-transparent bg-surface px-3 text-[14px] text-ink outline-none focus:border-ink/30';
  return (
    <div className="space-y-3 pb-3 pt-1">
      <label className="block text-[12px] font-medium text-muted">Name
        <input value={name} onChange={e => setName(e.target.value)} maxLength={40} className={`${field} mt-1`} />
      </label>
      <label className="block text-[12px] font-medium text-muted">Category
        <select value={categoryId} onChange={e => setCategoryId(e.target.value)} className={`${field} mt-1`}>
          <option value="">No category</option>
          {expense.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </label>
      <label className="block text-[12px] font-medium text-muted">Website, for the logo
        <input value={domain} onChange={e => setDomain(e.target.value)} placeholder="keellssuper.com" autoCapitalize="off" autoCorrect="off" spellCheck={false} className={`${field} mt-1`} />
      </label>
      <p className="text-[12px] text-muted">Applies to all {merchant.count} transactions here and to new ones from this merchant.</p>
      {error ? <p role="alert" className="text-[12px] text-expense">{error}</p> : null}
      <div className="flex gap-2">
        <button type="button" disabled={busy} onClick={() => onDone(false)} className="h-11 flex-1 rounded-lg bg-surface-alt text-[14px] font-medium text-ink disabled:opacity-50">Cancel</button>
        <button type="button" disabled={busy || name.trim().length < 2} onClick={() => void save()} className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-accent text-[14px] font-medium text-accent-ink disabled:opacity-50">
          {busy ? <><Loader2 size={16} className="animate-spin" />Saving…</> : 'Save'}
        </button>
      </div>
    </div>
  );
}

export default function MerchantsPage() {
  const { status: signIn } = useSync();
  const { categories } = useFinance();
  const [merchants, setMerchants] = useState<Merchant[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [version, setVersion] = useState(0);

  const load = useCallback(() => {
    fetch('/api/merchants').then(r => (r.ok ? r.json() : Promise.reject(new Error('failed')))).then(b => { setMerchants(b.merchants); setFailed(false); }).catch(() => setFailed(true));
  }, []);
  useEffect(() => { if (signIn !== 'signed-out') load(); }, [signIn, load]);
  // Pulling down to refresh reloads this list too.
  useEffect(() => {
    const again = () => { resetLearnedDomains(); setVersion(v => v + 1); load(); };
    window.addEventListener(REFRESH_EVENT, again);
    return () => window.removeEventListener(REFRESH_EVENT, again);
  }, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (merchants ?? []).filter(m => !q || m.name.toLowerCase().includes(q));
  }, [merchants, search]);
  const categoryName = (id: string | null) => categories.find(c => c.id === id)?.name ?? 'No category';

  return (
    <Screen>
      <Link href="/settings" className="-ml-1 mb-1 flex w-fit items-center gap-0.5 text-[13px] text-muted"><ChevronLeft size={16} />Settings</Link>
      <Header title="Merchants" />
      <p className="mb-3 px-1 text-[13px] leading-relaxed text-muted">Fix a merchant’s name, category or logo once and it applies to every transaction from it, now and later. Your changes are never overwritten by AI.</p>

      {signIn === 'signed-out' ? <Card><p className="text-[13px] text-muted">Sign in to see your merchants.</p></Card> : (
        <>
          <label className="mb-3 flex h-9 items-center gap-2 rounded-xl border border-transparent bg-surface px-3 text-muted focus-within:border-ink/30">
            <Search size={15} />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search merchants" className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-subtle" />
          </label>
          {failed ? <p role="alert" className="py-4 text-center text-[13px] text-expense">Couldn’t load merchants. <button type="button" onClick={load} className="underline">Try again</button></p> : null}
          {merchants === null && !failed ? <div className="flex justify-center py-8 text-muted"><Loader2 className="animate-spin" size={20} /></div> : null}
          {merchants ? (
            <Card className="divide-y divide-line px-3 py-0">
              {shown.length ? shown.map(m => (
                <div key={`${m.name}-${version}`}>
                  <button type="button" onClick={() => setEditing(editing === m.name ? null : m.name)} className="flex w-full items-center gap-3 py-3 text-left">
                    <MerchantLogo merchant={m.name} category={categories.find(c => c.id === m.categoryId)} size={32} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px]">{m.name}</span>
                      <span className="block truncate text-[12px] text-muted">{categoryName(m.categoryId)} · {m.count} {m.count === 1 ? 'transaction' : 'transactions'}{m.edited ? ' · edited by you' : ''}</span>
                    </span>
                    <ChevronDown size={16} className={`text-subtle transition-transform duration-300 ${editing === m.name ? 'rotate-180' : ''}`} />
                  </button>
                  <Collapse open={editing === m.name}>
                    <Editor merchant={m} onDone={changed => { setEditing(null); if (changed) { resetLearnedDomains(); setVersion(v => v + 1); load(); } }} />
                  </Collapse>
                </div>
              )) : <EmptyState title="No merchants" body={search.trim() ? 'No merchants match your search' : 'Merchants appear here once you have transactions'} />}
            </Card>
          ) : null}
        </>
      )}
    </Screen>
  );
}
