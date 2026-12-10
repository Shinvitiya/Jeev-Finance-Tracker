'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { use, useState } from 'react';
import { formatMoney, parseMoney } from '@/core/money';
import type { Direction, TransactionRow } from '@/core/types';
import { CategoryIcon } from './category-icon';
import { useFinance } from './finance-provider';
import { useSwipeToClose } from './swipe-to-close';
import { TabLink } from './tab-history';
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
      className={`flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[13px] transition-colors ${selected ? 'border-accent/70 bg-surface-alt text-ink' : 'border-line bg-surface text-muted hover:text-ink'}`}>
      {children}
    </button>
  );
}

const inputClass = 'mb-5 w-full rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px] text-ink outline-none placeholder:text-subtle focus:border-accent';

export function TransactionForm({ existing }: { existing?: TransactionRow }) {
  const router = useRouter();
  const { accounts, categories, saveTransaction, deleteTransaction } = useFinance();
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
  const [error, setError] = useState<string | null>(null);

  const direction: Direction = mode === 'card_payment' ? 'transfer' : mode;
  const [nameLabel, namePlaceholder] = mode === 'card_payment' ? ['Payment description', 'Credit card payment'] : NAME_LABEL[direction];
  const creditCards = accounts.filter(a => a.type === 'credit');
  const payingAccounts = mode === 'card_payment' ? accounts.filter(a => a.type !== 'credit') : accounts;
  const pickable = categories.filter(c => c.type === (direction === 'income' ? 'income' : 'expense'));

  // A sheet over the page it was opened from: swipe down to close it, as with the X.
  useSwipeToClose(() => router.back());

  function save(event: React.FormEvent) {
    event.preventDefault();
    const minor = parseMoney(amount);
    if (minor == null || minor <= 0) return setError('Enter an amount greater than zero');
    if (mode !== 'card_payment' && !merchant.trim()) return setError(`Enter a ${nameLabel.toLowerCase()}`);
    if (mode === 'card_payment' && (!accountId || !cardId)) return setError('Choose the account you paid from and the card you paid');
    saveTransaction({
      id: existing?.id, amountMinor: minor, direction, merchant: merchant.trim() || 'Credit card payment',
      accountId, transferAccountId: mode === 'card_payment' ? cardId : null, currency: foreign ? 'LKR' : undefined,
      categoryId: mode === 'card_payment' ? null : categoryId, notes: notes.trim() || null,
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
        <h1 className="text-[17px] font-semibold tracking-tight">{existing ? 'Edit transaction' : 'New transaction'}</h1>
        <button type="button" onClick={() => router.back()} aria-label="Close" className="flex size-8 items-center justify-center rounded-full bg-surface-alt hover:bg-line"><X size={16} /></button>
      </header>
      {existing?.review_status === 'needs_review' ? <p className="mb-5 flex gap-2.5 rounded-xl border border-line bg-surface p-3 text-[13px] text-muted"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden /><span><span className="text-ink">Needs review.</span> Check the details and pick a category, then save to confirm it.</span></p> : null}
      <form onSubmit={save} noValidate>
        <Label>Type</Label>
        <div className="mb-5 flex flex-wrap gap-2">{MODES.map(m => <Chip key={m.value} selected={mode === m.value} onClick={() => setMode(m.value)}>{m.label}</Chip>)}</div>

        <Label>Amount (LKR)</Label>
        {foreign ? <p className="-mt-1 mb-2 px-0.5 text-[12px] text-muted">Charged {formatMoney(foreign.amount_minor, foreign.currency)}. Enter what your bank took in rupees.</p> : null}
        <input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" autoFocus={!existing} className={`${inputClass} font-mono text-[22px] font-medium tabular-nums`} />

        <Label>{nameLabel}</Label>
        <input value={merchant} onChange={e => setMerchant(e.target.value)} placeholder={namePlaceholder} className={inputClass} />

        <Label>{mode === 'card_payment' ? 'Paid from' : 'Account'}</Label>
        <div className="mb-5 flex flex-wrap gap-2">
          <Chip selected={accountId == null} onClick={() => setAccountId(null)}>No account</Chip>
          {payingAccounts.map(a => <Chip key={a.id} selected={accountId === a.id} onClick={() => setAccountId(a.id)}>{a.name}</Chip>)}
        </div>

        {mode === 'card_payment' ? (
          <>
            <Label>Credit card paid</Label>
            <div className="mb-2 flex flex-wrap gap-2">{creditCards.map(a => <Chip key={a.id} selected={cardId === a.id} onClick={() => setCardId(a.id)}>{a.name}</Chip>)}</div>
            <p className="mb-5 text-[12px] leading-relaxed text-muted">This lowers your card debt and the paying account balance. Purchases stay the only spending counted in Insights.</p>
          </>
        ) : (
          <>
            <Label>Category</Label>
            <div className="mb-5 flex flex-wrap gap-2">
              <Chip selected={categoryId == null} onClick={() => setCategoryId(null)}>No category</Chip>
              {pickable.map(c => <Chip key={c.id} selected={categoryId === c.id} onClick={() => setCategoryId(c.id)}><CategoryIcon category={c} size={20} />{c.name}</Chip>)}
            </div>
          </>
        )}

        <Label>Note (optional)</Label>
        <textarea value={notes} onChange={e => setNotes(e.target.value)} placeholder="Anything to remember" rows={2} className={inputClass} />

        {error ? <p role="alert" className="mb-4 text-[13px] text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-lg bg-ink text-[14px] font-medium text-background transition-transform active:scale-[.98]">Save</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-[14px] font-medium text-expense">Delete transaction</button> : null}
      </form>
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
        <h1 className="mb-2 text-[17px] font-semibold">Transaction not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <TabLink href="/activity" className="font-medium text-accent">Back to activity</TabLink>
      </Screen>
    );
  }
  return <TransactionForm key={existing.id} existing={existing} />;
}
