'use client';

import { Pencil, Plus, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useState } from 'react';
import { formatLocalDate, todayLocal } from '@/core/local-date';
import { formatMoney, parseMoney } from '@/core/money';
import { suggestTransactions, type PastTransaction } from '@/core/suggestions';
import { tripOf } from '@/core/trips';
import type { Direction, TransactionRow } from '@/core/types';
import { CategoryPicker } from './category-picker';
import { editTemplateHref } from './cost-template-form';
import { CostTemplateLog } from './cost-template-log';
import { DateField } from './date-picker';
import { useFinance } from './finance-provider';
import { MerchantLogo } from './logos';
import { useSwipeToClose } from './swipe-to-close';
import { TabLink } from './tab-history';
import { TripPicker } from './trip-picker';
import { useConfirm } from './confirm-dialog';
import { Screen } from './ui';

type Mode = Direction | 'card_payment';
const MODES: { value: Mode; label: string }[] = [
  { value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'card_payment', label: 'Card payment' },
  { value: 'transfer', label: 'Transfer' }, { value: 'refund', label: 'Refund' }, { value: 'adjustment', label: 'Adjust' },
];
const NAME_LABEL: Record<Direction, [label: string, placeholder: string]> = {
  expense: ['Merchant', 'Where did you spend?'], income: ['Payer', 'Who paid you?'], transfer: ['Transfer destination', 'Where did you transfer it?'],
  refund: ['Refund source', 'Who refunded you?'], adjustment: ['Adjustment reason', 'What is this adjustment for?'],
};

function Label({ children }: { children: React.ReactNode }) {
  return <p className="mb-1.5 px-0.5 text-[12px] font-medium text-subtle">{children}</p>;
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-[13px] transition-colors ${selected ? 'border-transparent bg-ink text-background' : 'border-line bg-surface text-muted hover:text-ink'}`}>
      {children}
    </button>
  );
}

const inputClass = 'mb-5 w-full rounded-xl border border-transparent bg-surface px-3 py-2.5 text-[14px] text-ink outline-none placeholder:text-subtle focus:border-ink/30';

export function TransactionForm({ existing }: { existing?: TransactionRow }) {
  const router = useRouter();
  const { accounts, categories, transactions, costTemplates, saveTransaction, deleteTransaction } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [mode, setMode] = useState<Mode>(existing ? (existing.direction === 'transfer' && existing.transfer_account_id ? 'card_payment' : existing.direction) : 'expense');
  // A charge in another currency (like USD) is shown without an amount: the person enters what the bank took in rupees.
  const foreign = existing && existing.currency !== 'LKR' ? existing : null;
  const [amount, setAmount] = useState(existing && !foreign ? (existing.amount_minor / 100).toFixed(2) : '');
  const [merchant, setMerchant] = useState(existing?.merchant ?? '');
  const [accountId, setAccountId] = useState<string | null>(existing ? existing.account_id : accounts.find(a => a.is_default)?.id ?? null);
  const [cardId, setCardId] = useState<string | null>(existing?.transfer_account_id ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(existing?.category_id ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [trip, setTrip] = useState<string | null>(existing ? tripOf(existing) : null);
  const originalDate = existing ? formatLocalDate(new Date(existing.occurred_at)) : todayLocal();
  const [date, setDate] = useState(originalDate);
  const [error, setError] = useState<string | null>(null);
  // The template being logged instead of a single transaction. What was typed in the form stays for going back to it.
  const [templateId, setTemplateId] = useState<string | null>(null);
  const template = costTemplates.find(t => t.id === templateId);
  // Fields the person has set themselves, which picking a suggestion must not change.
  const [own, setOwn] = useState({ account: false, category: false, note: false });

  const direction: Direction = mode === 'card_payment' ? 'transfer' : mode;
  // Only spending counts toward a trip.
  const hasTrip = mode === 'expense' || mode === 'refund';
  const [nameLabel, namePlaceholder] = mode === 'card_payment' ? ['Payment description', 'Credit card payment'] : NAME_LABEL[direction];
  const creditCards = accounts.filter(a => a.type === 'credit');
  const payingAccounts = mode === 'card_payment' ? accounts.filter(a => a.type !== 'credit') : accounts;
  const pickable = categories.filter(c => c.type === (direction === 'income' ? 'income' : 'expense'));

  const suggestions = existing || mode === 'card_payment' ? [] : suggestTransactions(transactions, { direction, amountMinor: parseMoney(amount), merchant, note: notes });
  function pickSuggestion(past: PastTransaction) {
    setMerchant(past.merchant);
    if (!amount.trim()) setAmount((past.amountMinor / 100).toFixed(2));
    if (!own.note) setNotes(past.note ?? '');
    if (!own.category) setCategoryId(pickable.some(c => c.id === past.categoryId) ? past.categoryId : null);
    if (!own.account && accounts.some(a => a.id === past.accountId && !a.is_archived)) setAccountId(past.accountId);
    setError(null);
  }

  // A sheet over the page it was opened from: swipe down to close it, as with the X.
  useSwipeToClose(() => router.back());

  const chooseAccount = (id: string | null) => { setAccountId(id); setOwn({ ...own, account: true }); };
  const chooseCategory = (id: string | null) => { setCategoryId(id); setOwn({ ...own, category: true }); };

  function save(event: React.FormEvent) {
    event.preventDefault();
    const minor = parseMoney(amount);
    if (minor == null || minor <= 0) return setError('Enter an amount greater than zero');
    if (mode !== 'card_payment' && !merchant.trim()) return setError(`Enter a ${nameLabel.toLowerCase()}`);
    if (mode === 'card_payment' && (!accountId || !cardId)) return setError('Choose the account you paid from and the card you paid');
    if (date !== originalDate && date > todayLocal()) return setError('Choose today or an earlier date');
    saveTransaction({
      id: existing?.id, amountMinor: minor, direction, merchant: merchant.trim() || 'Credit card payment',
      accountId, transferAccountId: mode === 'card_payment' ? cardId : null, currency: foreign ? 'LKR' : undefined,
      categoryId: mode === 'card_payment' ? null : categoryId, notes: notes.trim() || null, date: date === originalDate ? undefined : date, trip: hasTrip ? trip : null,
    });
    router.back();
  }

  function remove() {
    if (!existing) return;
    confirm({
      title: 'Delete this transaction?', body: 'This cannot be undone.', confirmLabel: 'Delete', destructive: true,
      onConfirm: () => { deleteTransaction(existing.id); router.back(); },
    });
  }

  return (
    <Screen>
      {dialog}
      {/* Grab handle, as on iOS sheets: says the sheet can be swiped down. */}
      <div aria-hidden className="mx-auto -mt-1 mb-2 h-[5px] w-9 rounded-full bg-subtle/50" />
      <header className="mb-5 flex h-11 items-center justify-between">
        <h1 className="text-[17px] font-medium">{existing ? 'Edit transaction' : 'New transaction'}</h1>
        <button type="button" onClick={() => router.back()} aria-label="Close" className="flex size-8 items-center justify-center rounded-full bg-surface-alt hover:bg-line"><X size={16} /></button>
      </header>
      {existing?.review_status === 'needs_review' ? <p className="mb-5 flex gap-2.5 rounded-xl border border-line bg-surface p-3 text-[13px] text-muted"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden /><span><span className="text-ink">Needs review.</span> Check the details and pick a category, then save to confirm it.</span></p> : null}
      {existing ? null : (
        <div className="mb-5">
          <Label>Templates</Label>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
            {costTemplates.map(t => <Chip key={t.id} selected={templateId === t.id} onClick={() => setTemplateId(templateId === t.id ? null : t.id)}>{t.name}</Chip>)}
            <Link href="/templates/new" className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line px-2.5 text-[13px] text-muted hover:text-ink"><Plus size={14} />New template</Link>
          </div>
        </div>
      )}
      {template ? (
        <>
          <div className="mb-1.5 flex items-center justify-between gap-3 px-0.5">
            <p className="min-w-0 truncate text-[12px] font-medium text-subtle">Expenses in {template.name}</p>
            <Link href={editTemplateHref(template.id)} className="-my-2 flex shrink-0 items-center gap-1.5 py-2 text-[13px] font-medium text-ink"><Pencil size={13} />Edit template</Link>
          </div>
          {/* The key starts it again after the template has been edited. */}
          <CostTemplateLog key={`${template.id}|${template.updated_at}`} template={template} onLogged={() => router.back()} />
        </>
      ) : (
      <form onSubmit={save} noValidate>
        <Label>Type</Label>
        <div className="mb-5 flex flex-wrap gap-2">{MODES.map(m => <Chip key={m.value} selected={mode === m.value} onClick={() => setMode(m.value)}>{m.label}</Chip>)}</div>

        <Label>Amount (LKR)</Label>
        {foreign ? <p className="-mt-1 mb-2 px-0.5 text-[12px] text-muted">Charged {formatMoney(foreign.amount_minor, foreign.currency)}. Enter what your bank took in rupees.</p> : null}
        <input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" autoFocus={!existing} className={`${inputClass} font-mono text-[22px] font-medium tabular-nums`} />

        <Label>{nameLabel}</Label>
        <input value={merchant} onChange={e => setMerchant(e.target.value)} placeholder={namePlaceholder} className={inputClass} />
        <Label>Note (optional)</Label>
        <textarea value={notes} onChange={e => { setNotes(e.target.value); setOwn({ ...own, note: !!e.target.value.trim() }); }} placeholder="Anything to remember" rows={2} className={inputClass} />

        {suggestions.length ? (
          <div className="-mt-3 mb-5">
            <p className="mb-2 px-0.5 text-[12px] text-subtle">From your past transactions</p>
            <ul className="divide-y divide-line rounded-xl bg-surface px-3">
              {suggestions.map(past => {
                const category = categories.find(c => c.id === past.categoryId);
                return (
                  <li key={`${past.merchant}|${past.note}`}>
                    <button type="button" onClick={() => pickSuggestion(past)} className="flex w-full items-center gap-3 py-2 text-left">
                      <MerchantLogo merchant={past.merchant} category={category} size={24} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] text-ink">{past.merchant}</span>
                        <span className="block truncate text-[12px] text-muted">{past.note ?? category?.name ?? 'No category'}</span>
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-subtle">{formatMoney(past.amountMinor)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <Label>Date</Label>
        <DateField value={date} onChange={value => { setDate(value); setError(null); }} />

        <Label>{mode === 'card_payment' ? 'Paid from' : 'Account'}</Label>
        <div className="mb-5 flex flex-wrap gap-2">
          <Chip selected={accountId == null} onClick={() => chooseAccount(null)}>No account</Chip>
          {payingAccounts.map(a => <Chip key={a.id} selected={accountId === a.id} onClick={() => chooseAccount(a.id)}>{a.name}</Chip>)}
        </div>

        {mode === 'card_payment' ? (
          <>
            <Label>Credit card paid</Label>
            <div className="mb-2 flex flex-wrap gap-2">{creditCards.map(a => <Chip key={a.id} selected={cardId === a.id} onClick={() => setCardId(a.id)}>{a.name}</Chip>)}</div>
            <p className="mb-5 text-[12px] leading-relaxed text-muted">This lowers your card debt and the paying account balance. Purchases stay the only spending counted in Insights.</p>
          </>
        ) : (
          <div className="mb-5">
            <CategoryPicker label="Category" none="No category" categories={pickable} selected={categoryId ? [categoryId] : []}
              onToggle={id => chooseCategory(id === categoryId ? null : id)} onClear={() => chooseCategory(null)} />
          </div>
        )}

        {hasTrip ? <TripPicker value={trip} onChange={setTrip} /> : null}

        {error ? <p role="alert" className="mb-4 text-[13px] text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-lg bg-ink text-[14px] font-medium text-background transition-transform active:scale-[.98]">Save</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-[14px] font-medium text-expense">Delete transaction</button> : null}
      </form>
      )}
    </Screen>
  );
}

export function EditTransaction({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { transactions } = useFinance();
  const existing = transactions.find(t => t.id === id);
  if (!existing) {
    return (
      <Screen>
        <h1 className="mb-2 text-[17px] font-medium">Transaction not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <TabLink href="/activity" className="font-medium text-accent">Back to activity</TabLink>
      </Screen>
    );
  }
  return <TransactionForm key={existing.id} existing={existing} />;
}
