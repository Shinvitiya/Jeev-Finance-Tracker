'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { iouProblem, outstandingMinor, paidMinor, parsePayments, type IouInput } from '@/core/ious';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import { splitBill } from '@/core/split';
import type { IouKind, IouPayment, IouRow } from '@/core/types';
import { useConfirm } from './confirm-dialog';
import { DoneButton } from './done-button';
import { DateField } from './date-picker';
import { useFinance } from './finance-provider';
import { AccountChips, Chip, Hint, inputClass, Label, SheetHeader, SwitchRow } from './form-parts';
import { useSwipeToClose } from './swipe-to-close';
import { TabLink, useGoBack } from './tab-history';
import { Card, Money, Screen } from './ui';
import { usePageId } from './use-page-id';

const KINDS: { value: IouKind; label: string }[] = [{ value: 'lent', label: 'To receive' }, { value: 'borrowed', label: 'To pay back' }];

const COPY: Record<IouKind, { who: string; placeholder: string; account: string; accountHint: string }> = {
  lent: {
    who: 'Who owes you', placeholder: 'A friend, or a client',
    account: 'Lent from',
    accountHint: 'Optional. Note which account the money came from. It is only a reminder and never changes a balance. Leave it empty for money you are yet to be paid, like a client’s invoice.',
  },
  borrowed: {
    who: 'Who you owe', placeholder: 'Who lent it to you',
    account: 'Received into',
    accountHint: 'Optional. Note which account the money arrived in. It is only a reminder and never changes a balance. Leave it empty if it never went through an account.',
  },
};

const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Part or full payment of an IOU, and the list of payments so far. `shared` is for someone's part of a bill, which is never income. */
function Payments({ iou, shared }: { iou: IouRow; shared: boolean }) {
  const { accounts, transactions, payIou, undoIouPayment } = useFinance();
  const { confirm, dialog } = useConfirm();
  const left = outstandingMinor(iou);
  const lent = iou.kind === 'lent';
  const payments = parsePayments(iou.payments_json);
  const pickable = accounts.filter(a => a.type !== 'credit' && !a.is_archived);
  const [amount, setAmount] = useState(formatMoneyInput(left));
  // Back to the account it was lent from, or else the usual one, as long as it can still be picked.
  const [accountId, setAccountId] = useState<string | null>(() => (pickable.find(a => a.id === iou.account_id) ?? pickable.find(a => a.is_default))?.id ?? null);
  const [log, setLog] = useState(lent);
  // Money a client owes is income once it arrives. A friend paying you back is not.
  const [income, setIncome] = useState(lent && !shared && iou.account_id == null);
  const [error, setError] = useState<string | null>(null);
  const accountName = (id: string | null) => accounts.find(a => a.id === id)?.name ?? 'No account';

  /** What a payment logged, if that is still in Activity. */
  function describe(payment: IouPayment): string {
    const made = payment.transaction_id ? transactions.find(t => t.id === payment.transaction_id) : undefined;
    if (!made) return '';
    const into = made.transfer_account_id ?? made.account_id;
    return into == null ? ' · logged as income' : ` · ${made.direction === 'income' ? 'income' : 'logged'} in ${accountName(into)}`;
  }

  function submit(): boolean {
    const minor = parseMoney(amount);
    const problem = minor == null || minor <= 0 ? 'Enter an amount greater than zero' : minor > left ? `That is more than the ${formatMoney(left, iou.currency)} outstanding` : null;
    if (problem || minor == null) { setError(problem); return false; }
    const logged = lent && log;
    if (logged && !income && !accountId) { setError('Choose the account it went into'); return false; }
    // The account only matters when a transaction is logged to it.
    payIou(iou.id, { amountMinor: minor, accountId: logged ? accountId : null, log: logged, countAsIncome: logged && income });
    setError(null);
    setAmount(formatMoneyInput(left - minor));
    return true;
  }

  function undo(index: number) {
    confirm({
      title: 'Take this payment back off?', body: 'The transaction it logged in Activity is removed too.',
      confirmLabel: 'Undo payment', destructive: true, onConfirm: () => undoIouPayment(iou.id, index),
    });
  }

  return (
    <>
      {dialog}
      <Card className="mb-5">
        <p className="text-xs text-muted">{left === 0 ? 'All paid' : lent ? 'Still to receive' : 'Still to pay back'}</p>
        <Money minor={left} currency={iou.currency} className="mt-1 block text-figure font-normal leading-none" />
        <p className="mt-2 text-xs text-muted"><Money minor={paidMinor(iou)} currency={iou.currency} /> of <Money minor={iou.amount_minor} currency={iou.currency} /> {lent ? 'received' : 'paid back'}</p>
        {payments.length ? (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {payments.map((p, index) => (
              <li key={`${p.at}-${index}`} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="block"><Money minor={p.amount_minor} currency={iou.currency} /></span>
                  <span className="block truncate text-xs text-muted">{shortDate(p.at)}{describe(p)}</span>
                </span>
                <button type="button" onClick={() => undo(index)} className="text-xs font-medium text-muted hover:text-ink">Undo</button>
              </li>
            ))}
          </ul>
        ) : null}
      </Card>

      {left > 0 ? (
        <section className="mb-7 rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-sm font-medium">{lent ? 'Mark as received' : 'Mark as paid back'}</h2>
          <Label>Amount ({iou.currency})</Label>
          <input inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} className={`${inputClass} text-xl font-medium tabular-nums`} />
          <Hint>Part of it is fine. What is left stays on the list.</Hint>
          {lent ? (
            <SwitchRow checked={log} onChange={value => { setLog(value); setError(null); }} title="Log this transaction"
              body={log ? 'Adds it to Activity and to the account you pick' : 'Only ticks it off the list. No balance changes.'} />
          ) : <Hint>This only ticks it off the list. No balance changes.</Hint>}
          {lent && log ? (
            <>
              <Label>Received into</Label>
              <div className="mb-5"><AccountChips accounts={pickable} value={accountId} onChange={id => { setAccountId(id); setError(null); }} /></div>
              {shared ? null : <SwitchRow checked={income} onChange={value => { setIncome(value); setError(null); }} title="Count as income"
                body={income ? 'Adds to what you earned this month. Right for a client paying you.' : 'Your own money coming back, so what you earned stays the same'} />}
            </>
          ) : null}
          {error ? <p role="alert" className="mb-3 text-sm text-expense">{error}</p> : null}
          <DoneButton done={lent ? 'Received' : 'Paid back'} onPress={submit}>{lent ? 'Mark received' : 'Mark paid back'}</DoneButton>
        </section>
      ) : null}
    </>
  );
}

/**
 * The form for one entry. A new entry opened from the To receive or To pay back page passes that page's `kind`, which fixes the
 * type; with neither, as when editing, the type can still be changed until something has been paid.
 */
export function IouForm({ existing, kind: fixedKind }: { existing?: IouRow; kind?: IouKind }) {
  const goBack = useGoBack();
  const { accounts, transactions, saveIou, deleteIou } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [kind, setKind] = useState<IouKind>(existing?.kind ?? fixedKind ?? 'lent');
  const [person, setPerson] = useState(existing?.person ?? '');
  const [amount, setAmount] = useState(existing ? formatMoneyInput(existing.amount_minor) : '');
  const [accountId, setAccountId] = useState<string | null>(existing ? existing.account_id : null);
  const [dueDate, setDueDate] = useState(existing?.due_date ?? '');
  const [note, setNote] = useState(existing?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const pickable = accounts.filter(a => a.type !== 'credit' && !a.is_archived);
  const copy = COPY[kind];
  // Someone's part of a bill. The bill says how much it is and which account paid.
  const bill = existing ? splitBill(transactions, existing.id) : undefined;

  useSwipeToClose(goBack);

  function save(event: React.FormEvent) {
    event.preventDefault();
    const minor = parseMoney(amount);
    if (minor == null) return setError('Enter an amount greater than zero');
    const input: IouInput = {
      kind, person, amountMinor: minor, accountId, note: note.trim() || null, dueDate: dueDate || null,
      currency: accounts.find(a => a.id === accountId)?.currency ?? existing?.currency ?? 'LKR',
    };
    const problem = iouProblem(input, existing ? paidMinor(existing) : 0);
    if (problem) return setError(problem);
    saveIou(input, existing?.id);
    goBack();
  }

  function remove() {
    if (!existing) return;
    confirm({
      title: `Delete ${existing.person}?`, body: bill && outstandingMinor(existing) > 0 ? `The ${formatMoney(outstandingMinor(existing), existing.currency)} still owed for ${bill.merchant} will count as your own spending.` : 'This removes it from your list. What it already logged in Activity stays there.',
      confirmLabel: 'Delete', destructive: true,
      onConfirm: () => goBack(() => deleteIou(existing.id)),
    });
  }

  return (
    <Screen>
      {dialog}
      <SheetHeader title={existing ? existing.person : 'New IOU'} onClose={goBack} />
      {existing ? <Payments iou={existing} shared={bill !== undefined} /> : null}

      <form onSubmit={save} noValidate>
        {existing ? <h2 className="mb-4 text-sm font-medium">Details</h2> : null}
        {/* The direction can't change once something has been paid: the payments mean the other way round. */}
        {!fixedKind && !bill && (!existing || parsePayments(existing.payments_json).length === 0) ? (
          <>
            <Label>Type</Label>
            <div className="mb-5 flex gap-2">{KINDS.map(k => <Chip key={k.value} selected={kind === k.value} onClick={() => setKind(k.value)}>{k.label}</Chip>)}</div>
          </>
        ) : null}

        <Label htmlFor="iou-person">{copy.who}</Label>
        <input id="iou-person" value={person} onChange={e => setPerson(e.target.value)} placeholder={copy.placeholder} autoFocus={!existing} className={inputClass} />

        {bill ? (
          <Link href={`/transaction/${bill.id}`} className="mb-5 flex items-center gap-3 rounded-xl bg-surface px-3 py-2.5 transition-colors active:bg-surface-alt">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-ink">Share of {bill.merchant}</span>
              <span className="mt-0.5 block text-xs text-muted">{shortDate(bill.occurred_at)} · Change the split there</span>
            </span>
            <ChevronRight size={16} aria-hidden className="shrink-0 text-subtle" />
          </Link>
        ) : <>
        <Label htmlFor="iou-amount">Amount (LKR)</Label>
        <input id="iou-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" className={`${inputClass} text-xl font-medium tabular-nums`} />

        <Label>{copy.account}</Label>
        <div className="mb-2"><AccountChips accounts={pickable} value={accountId} onChange={setAccountId} /></div>
        <p className="mb-5 px-0.5 text-xs leading-relaxed text-muted">{copy.accountHint}</p>
        </>}

        <Label htmlFor="iou-due">Due date (optional)</Label>
        <DateField id="iou-due" value={dueDate} onChange={setDueDate} placeholder="No due date" clearable />

        <Label htmlFor="iou-note">Note (optional)</Label>
        <textarea id="iou-note" value={note} onChange={e => setNote(e.target.value)} placeholder="What it was for" rows={2} className={inputClass} />

        <p className="mb-5 text-xs leading-relaxed text-muted">{bill ? `Only your own share of ${bill.merchant} counts as spending, and getting this back isn’t income.` : 'Money you lend isn’t counted as spending, and getting it back isn’t income unless you say so when you mark it received.'}</p>

        {error ? <p role="alert" className="mb-4 text-sm text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-xl bg-ink text-sm font-medium text-background transition-transform active:scale-[.98]">{existing ? 'Save changes' : 'Save'}</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-sm font-medium text-expense">Delete</button> : null}
      </form>
    </Screen>
  );
}

export function EditIou() {
  const id = usePageId();
  const { ious } = useFinance();
  const existing = ious.find(i => i.id === id);
  if (!existing) {
    return (
      <Screen>
        <h1 className="mb-2 text-base font-medium">Not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <TabLink href="/owed" className="font-medium text-accent">Back to the list</TabLink>
      </Screen>
    );
  }
  return <IouForm key={existing.id} existing={existing} />;
}
