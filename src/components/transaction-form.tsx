'use client';

import { Pencil, X } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { formatLocalDate, todayLocal } from '@/core/local-date';
import { isArrival } from '@/core/ious';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import { splitInput, splitProblem, unpaidShares } from '@/core/split';
import { suggestTransactions, type PastTransaction } from '@/core/suggestions';
import { tripOf } from '@/core/trips';
import type { Direction, TransactionRow } from '@/core/types';
import { CategoryPicker } from './category-picker';
import { editTemplateHref } from './cost-template-form';
import { CostTemplateLog } from './cost-template-log';
import { DateField } from './date-picker';
import { useFinance } from './finance-provider';
import { Chip, inputClass, Label } from './form-parts';
import { MerchantLogo } from './logos';
import { readSplit, splitDraft, SplitFields } from './split-fields';
import { useSwipeToClose } from './swipe-to-close';
import { TabLink, useGoBack } from './tab-history';
import { TemplateLine, TemplatePicker } from './template-picker';
import { startTaken, waitingStart } from './transaction-start';
import { TripPicker } from './trip-picker';
import { useConfirm } from './confirm-dialog';
import { Screen } from './ui';
import { usePageId } from './use-page-id';

type Mode = Direction | 'card_payment';
const MODES: { value: Mode; label: string }[] = [
  { value: 'expense', label: 'Expense' }, { value: 'income', label: 'Income' }, { value: 'card_payment', label: 'Card payment' },
  { value: 'transfer', label: 'Transfer' }, { value: 'refund', label: 'Refund' }, { value: 'adjustment', label: 'Adjust' },
];
const NAME_LABEL: Record<Direction, [label: string, placeholder: string]> = {
  expense: ['Merchant', 'Where did you spend?'], income: ['Payer', 'Who paid you?'], transfer: ['Transfer destination', 'Where did you transfer it?'],
  refund: ['Refund source', 'Who refunded you?'], adjustment: ['Adjustment reason', 'What is this adjustment for?'],
};

export function TransactionForm({ existing }: { existing?: TransactionRow }) {
  const goBack = useGoBack();
  const [start] = useState(() => (existing ? null : waitingStart()));
  useEffect(startTaken, []);
  const { accounts, categories, transactions, ious, costTemplates, saveTransaction, deleteTransaction } = useFinance();
  const { confirm, dialog } = useConfirm();
  // Money lent that came back: one account, which it went into rather than out of.
  const arrival = existing !== undefined && isArrival(existing);
  const [mode, setMode] = useState<Mode>(existing ? (existing.direction === 'transfer' && existing.transfer_account_id && !arrival ? 'card_payment' : existing.direction) : start?.mode ?? 'expense');
  // A charge in another currency (like USD) is shown without an amount: the person enters what the bank took in rupees.
  const foreign = existing && existing.currency !== 'LKR' ? existing : null;
  const [amount, setAmount] = useState(existing && !foreign ? (existing.amount_minor / 100).toFixed(2) : start ? formatMoneyInput(start.amountMinor) : '');
  const [merchant, setMerchant] = useState(existing?.merchant ?? '');
  const [accountId, setAccountId] = useState<string | null>(existing ? (arrival ? existing.transfer_account_id : existing.account_id) : start && start.mode !== 'card_payment' ? start.accountId : accounts.find(a => a.is_default)?.id ?? null);
  const [cardId, setCardId] = useState<string | null>(arrival ? null : existing?.transfer_account_id ?? (start?.mode === 'card_payment' ? start.accountId : null));
  const [categoryId, setCategoryId] = useState<string | null>(existing?.category_id ?? null);
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [trip, setTrip] = useState<string | null>(existing ? tripOf(existing) : null);
  const [split, setSplit] = useState(() => splitDraft(existing ? splitInput(existing, ious) : null));
  const originalDate = existing ? formatLocalDate(new Date(existing.occurred_at)) : todayLocal();
  const [date, setDate] = useState(originalDate);
  const [error, setError] = useState<string | null>(null);
  // The template being logged instead of a single transaction. What was typed in the form stays for going back to it.
  const [templateId, setTemplateId] = useState<string | null>(null);
  const template = costTemplates.find(t => t.id === templateId);
  // Choosing a template takes the form's place, so the list has the whole sheet.
  const [picking, setPicking] = useState(false);
  const show = (list: boolean) => { setPicking(list); window.scrollTo(0, 0); };
  // Fields the person has set themselves, which picking a suggestion must not change.
  const [own, setOwn] = useState({ account: start != null, category: false, note: false });

  const direction: Direction = mode === 'card_payment' ? 'transfer' : mode;
  // Only spending counts toward a trip.
  const hasTrip = mode === 'expense' || mode === 'refund';
  const [nameLabel, namePlaceholder] = arrival && mode === 'transfer' ? ['Paid back by', 'Who paid you back?'] : mode === 'card_payment' ? ['Payment description', 'Credit card payment'] : NAME_LABEL[direction];
  const into = arrival && mode === 'transfer';
  const creditCards = accounts.filter(a => a.type === 'credit');
  const payingAccounts = mode === 'card_payment' || into ? accounts.filter(a => a.type !== 'credit') : accounts;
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
  useSwipeToClose(goBack);

  const chooseAccount = (id: string | null) => { setAccountId(id); setOwn({ ...own, account: true }); };
  const chooseCategory = (id: string | null) => { setCategoryId(id); setOwn({ ...own, category: true }); };

  function save(event: React.FormEvent) {
    event.preventDefault();
    const minor = parseMoney(amount);
    if (minor == null || minor <= 0) return setError('Enter an amount greater than zero');
    if (mode !== 'card_payment' && !merchant.trim()) return setError(`Enter a ${nameLabel.toLowerCase()}`);
    if (mode === 'card_payment' && (!accountId || !cardId)) return setError('Choose the account you paid from and the card you paid');
    if (date !== originalDate && date > todayLocal()) return setError('Choose today or an earlier date');
    const shares = mode === 'expense' ? readSplit(split, minor) : null;
    const problem = splitProblem(minor, shares, existing, ious);
    if (problem) return setError(problem);
    saveTransaction({
      id: existing?.id, amountMinor: minor, direction, merchant: merchant.trim() || 'Credit card payment',
      accountId: into ? null : accountId, transferAccountId: into ? accountId : mode === 'card_payment' ? cardId : null, currency: foreign ? 'LKR' : undefined,
      categoryId: mode === 'card_payment' ? null : categoryId, notes: notes.trim() || null, date: date === originalDate ? undefined : date, trip: hasTrip ? trip : null, split: shares,
    });
    goBack();
  }

  function remove() {
    if (!existing) return;
    const owing = unpaidShares(existing, ious).map(i => i.person);
    confirm({
      title: 'Delete this transaction?', body: owing.length ? `What ${new Intl.ListFormat('en').format(owing)} ${owing.length === 1 ? 'owes' : 'owe'} you for it is deleted too. This cannot be undone.` : 'This cannot be undone.', confirmLabel: 'Delete', destructive: true,
      onConfirm: () => goBack(() => deleteTransaction(existing.id)),
    });
  }

  return (
    <Screen>
      {dialog}
      {/* Grab handle, as on iOS sheets: says the sheet can be swiped down. */}
      <div aria-hidden className="mx-auto -mt-1 mb-2 h-[5px] w-9 rounded-full bg-subtle/50" />
      <header className="mb-5 flex h-11 items-center justify-between">
        <h1 className="text-base font-medium">{existing ? 'Edit transaction' : picking ? 'Choose a template' : 'New transaction'}</h1>
        <button type="button" onClick={goBack} aria-label="Close" className="flex size-9 items-center justify-center rounded-full bg-surface-alt hover:bg-line"><X size={18} /></button>
      </header>
      {existing?.review_status === 'needs_review' ? <p className="mb-5 flex gap-2.5 rounded-xl border border-line bg-surface p-3 text-sm text-muted"><span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden /><span><span className="text-ink">Needs review.</span> Check the details and pick a category, then save to confirm it.</span></p> : null}
      {existing || start || picking ? null : <TemplateLine picked={template} onOpen={() => show(true)} onClear={() => setTemplateId(null)} />}
      {picking ? <TemplatePicker onPick={id => { setTemplateId(id); show(false); }} onBack={() => { setTemplateId(null); show(false); }} /> : template ? (
        <>
          <div className="mb-1.5 flex items-center justify-between gap-3 px-0.5">
            <p className="min-w-0 truncate text-xs font-medium text-subtle">Expenses in {template.name}</p>
            <Link href={editTemplateHref(template.id)} className="-my-2 flex shrink-0 items-center gap-1.5 py-2 text-sm font-medium text-ink"><Pencil size={13} />Edit template</Link>
          </div>
          {/* The key starts it again after the template has been edited. */}
          <CostTemplateLog key={`${template.id}|${template.updated_at}`} template={template} onLogged={goBack} />
        </>
      ) : (
      <form onSubmit={save} noValidate>
        <Label>Type</Label>
        <div className="mb-5 flex flex-wrap gap-2">{MODES.map(m => <Chip key={m.value} selected={mode === m.value} onClick={() => setMode(m.value)}>{m.label}</Chip>)}</div>

        <Label>Amount (LKR)</Label>
        {foreign ? <p className="-mt-1 mb-2 px-0.5 text-xs text-muted">Charged {formatMoney(foreign.amount_minor, foreign.currency)}. Enter what your bank took in rupees.</p> : null}
        <input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" autoFocus={!existing && !amount} className={`${inputClass} text-xl font-medium tabular-nums`} />

        <Label>{nameLabel}</Label>
        <input value={merchant} onChange={e => setMerchant(e.target.value)} placeholder={namePlaceholder} className={inputClass} />
        <Label>Note (optional)</Label>
        <textarea value={notes} onChange={e => { setNotes(e.target.value); setOwn({ ...own, note: !!e.target.value.trim() }); }} placeholder="Anything to remember" rows={2} className={inputClass} />

        {suggestions.length ? (
          <div className="-mt-3 mb-5">
            <p className="mb-2 px-0.5 text-xs text-subtle">From your past transactions</p>
            <ul className="divide-y divide-line rounded-xl bg-surface px-3">
              {suggestions.map(past => {
                const category = categories.find(c => c.id === past.categoryId);
                return (
                  <li key={`${past.merchant}|${past.note}`}>
                    <button type="button" onClick={() => pickSuggestion(past)} className="flex w-full items-center gap-3 py-2 text-left">
                      <MerchantLogo merchant={past.merchant} category={category} size={24} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm text-ink">{past.merchant}</span>
                        <span className="block truncate text-xs text-muted">{past.note ?? category?.name ?? 'No category'}</span>
                      </span>
                      <span className="text-xs tabular-nums text-subtle">{formatMoney(past.amountMinor)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        <Label>Date</Label>
        <DateField value={date} onChange={value => { setDate(value); setError(null); }} />

        <Label>{into ? 'Received into' : mode === 'card_payment' ? 'Paid from' : 'Account'}</Label>
        <div className="mb-5 flex flex-wrap gap-2">
          <Chip selected={accountId == null} onClick={() => chooseAccount(null)}>No account</Chip>
          {payingAccounts.map(a => <Chip key={a.id} selected={accountId === a.id} onClick={() => chooseAccount(a.id)}>{a.name}</Chip>)}
        </div>

        {mode === 'card_payment' ? (
          <>
            <Label>Credit card paid</Label>
            <div className="mb-2 flex flex-wrap gap-2">{creditCards.map(a => <Chip key={a.id} selected={cardId === a.id} onClick={() => setCardId(a.id)}>{a.name}</Chip>)}</div>
            <p className="mb-5 text-xs leading-relaxed text-muted">This lowers your card debt and the paying account balance. Purchases stay the only spending counted in Insights.</p>
          </>
        ) : (
          <div className="mb-5">
            <CategoryPicker label="Category" none="No category" categories={pickable} selected={categoryId ? [categoryId] : []}
              onToggle={id => chooseCategory(id === categoryId ? null : id)} onClear={() => chooseCategory(null)} />
          </div>
        )}

        {mode === 'expense' ? <SplitFields value={split} onChange={value => { setSplit(value); setError(null); }} totalMinor={parseMoney(amount) ?? 0} /> : null}

        {hasTrip ? <TripPicker value={trip} onChange={setTrip} /> : null}

        {error ? <p role="alert" className="mb-4 text-sm text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-xl bg-ink text-sm font-medium text-background transition-transform active:scale-[.98]">Save</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-sm font-medium text-expense">Delete transaction</button> : null}
      </form>
      )}
    </Screen>
  );
}

export function EditTransaction() {
  const id = usePageId();
  const { transactions } = useFinance();
  const existing = transactions.find(t => t.id === id);
  if (!existing) {
    return (
      <Screen>
        <h1 className="mb-2 text-base font-medium">Transaction not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <TabLink href="/activity" className="font-medium text-accent">Back to activity</TabLink>
      </Screen>
    );
  }
  return <TransactionForm key={existing.id} existing={existing} />;
}
