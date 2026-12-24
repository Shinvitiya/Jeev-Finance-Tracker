'use client';

import { useRouter } from 'next/navigation';
import { use, useState } from 'react';
import { BILL_UNITS, billProblem, billStatus, dueDateOf, dueLabel, formatDay, monthlyMinor, nextDueDate, remainingMinor, scheduleLabel, type BillInput } from '@/core/bills';
import { todayLocal } from '@/core/local-date';
import { suggestVendors } from '@/core/vendors';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import type { BillRow, BillUnit } from '@/core/types';
import { CategoryPicker } from './category-picker';
import { useConfirm } from './confirm-dialog';
import { DoneButton } from './done-button';
import { MerchantLogo } from './logos';
import { DateField } from './date-picker';
import { useFinance } from './finance-provider';
import { AccountChips, Chip, inputClass, Label, SheetHeader, SwitchRow } from './form-parts';
import { useSwipeToClose } from './swipe-to-close';
import { TabLink } from './tab-history';
import { Card, Money, Screen } from './ui';

/** Where a bill stands, and the button that records its next payment. */
function Status({ bill }: { bill: BillRow }) {
  const { accounts, payBill, undoBillPayment, setBillEnded } = useFinance();
  const { confirm, dialog } = useConfirm();
  const status = billStatus(bill);
  const due = nextDueDate(bill);
  const today = todayLocal();
  const fixed = bill.total_payments != null;
  const left = remainingMinor(bill);
  const [accountId, setAccountId] = useState<string | null>(bill.account_id);
  const [addToActivity, setAddToActivity] = useState(true);
  const label = due ? dueLabel(due, today) : null;
  // The payment just recorded here, to say so and offer to take it back. `count` ties it to the bill as it was then: once the
  // bill has moved on (another device, an edit), undoing would take back a different payment.
  const [recorded, setRecorded] = useState<{ dueDate: string; transactionId: string | null; count: number } | null>(null);

  function pay() {
    if (!due) return false;
    setRecorded({ dueDate: due, transactionId: payBill(bill.id, { accountId, addToActivity }), count: bill.paid_count + 1 });
    return true;
  }

  const receipt = recorded && recorded.count === bill.paid_count ? (
    <div role="status" className="mt-3 flex animate-[fade-up_.25s_ease-out] items-start gap-3 rounded-lg bg-surface-alt px-3 py-2.5 text-[13px]">
      <span className="min-w-0 flex-1">
        <span className="block text-ink">{formatDay(recorded.dueDate, today)} payment marked paid</span>
        <span className="block text-[12px] text-muted">{recorded.transactionId ? 'Added to Activity' : 'Not added to Activity'}{due ? ` · next due ${formatDay(due, today)}` : ' · that was the last one'}</span>
      </span>
      <button type="button" onClick={() => { undoBillPayment(bill.id, recorded.transactionId); setRecorded(null); }} className="-my-1 h-8 shrink-0 px-1 font-medium text-ink">Undo</button>
    </div>
  ) : null;

  function end() {
    confirm({
      title: fixed ? 'Stop this plan?' : 'Mark as cancelled?', body: 'It moves to Finished. Payments already in Activity stay there, and you can start tracking it again.',
      confirmLabel: fixed ? 'Stop plan' : 'Mark cancelled', destructive: true, onConfirm: () => setBillEnded(bill.id, true),
    });
  }

  return (
    <>
      {dialog}
      <Card className="mb-5">
        <p className="text-[12px] text-muted">{status === 'active' ? 'Next payment' : status === 'completed' ? 'All paid' : 'Ended'}</p>
        {due && label ? (
          <p className="mt-1 flex items-baseline justify-between gap-3">
            <Money minor={bill.amount_minor} currency={bill.currency} className="text-[32px] font-normal leading-none" />
            <span className={`text-[13px] ${label.tone === 'overdue' ? 'text-expense' : label.tone === 'soon' ? 'text-warning' : 'text-muted'}`}>{label.text}</span>
          </p>
        ) : null}
        <p className="mt-2 text-[12px] leading-relaxed text-muted">
          {scheduleLabel(bill)}
          {due ? ` · due ${formatDay(due, today)}` : ''}
          {fixed ? ` · ${Math.min(bill.paid_count, bill.total_payments!)} of ${bill.total_payments} paid` : ` · about ${formatMoney(monthlyMinor(bill), bill.currency)} a month`}
          {fixed && left ? ` · ${formatMoney(left, bill.currency)} left` : ''}
        </p>
      </Card>

      {status === 'active' ? (
        <section className="mb-7 rounded-xl border border-line bg-surface p-4">
          <h2 className="mb-3 text-[14px] font-medium">Mark this payment as paid</h2>
          <Label>Paid from</Label>
          <div className="mb-5"><AccountChips accounts={accounts.filter(a => !a.is_archived)} value={accountId} onChange={setAccountId} /></div>
          <SwitchRow checked={addToActivity} onChange={setAddToActivity} title="Add to Activity"
            body={addToActivity ? 'Records it as an expense, so it counts in your spending and the account balance.' : 'Just ticks it off. Use this if your bank’s SMS already added it.'} />
          <DoneButton done="Paid" onPress={pay}>Mark paid · {formatMoney(bill.amount_minor, bill.currency)}</DoneButton>
          {receipt}
          <button type="button" onClick={end} className="mt-1 h-10 w-full text-[13px] font-medium text-muted hover:text-ink">{fixed ? 'Stop this plan' : 'I cancelled this'}</button>
        </section>
      ) : status === 'ended' ? (
        <button type="button" onClick={() => setBillEnded(bill.id, false)} className="mb-7 h-11 w-full rounded-xl border border-transparent bg-surface text-[14px] font-medium text-ink">Start tracking again</button>
      ) : receipt ? <div className="mb-7">{receipt}</div> : null}
    </>
  );
}

export function BillForm({ existing }: { existing?: BillRow }) {
  const router = useRouter();
  const { accounts, categories, transactions, saveBill, deleteBill } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing ? formatMoneyInput(existing.amount_minor) : '');
  const [fixed, setFixed] = useState(existing ? existing.total_payments != null : false);
  const [payments, setPayments] = useState(existing?.total_payments != null ? String(existing.total_payments) : '3');
  const [everyN, setEveryN] = useState(String(existing?.every_n ?? 1));
  const [unit, setUnit] = useState<BillUnit>(existing?.unit ?? 'month');
  const [startDate, setStartDate] = useState(existing?.start_date ?? todayLocal());
  const [accountId, setAccountId] = useState<string | null>(existing ? existing.account_id : accounts.find(a => a.is_default)?.id ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(existing?.category_id ?? null);
  const [note, setNote] = useState(existing?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const expenseCategories = categories.filter(c => c.type === 'expense' && !c.is_archived);

  useSwipeToClose(() => router.back());

  const vendors = suggestVendors(transactions, name);
  function pickVendor(vendor: (typeof vendors)[number]) {
    setName(vendor.name);
    if (!categoryId && vendor.categoryId && expenseCategories.some(c => c.id === vendor.categoryId)) setCategoryId(vendor.categoryId);
  }

  const minor = parseMoney(amount);
  const count = Number(payments);
  const every = Number(everyN);
  const input: BillInput = {
    name, amountMinor: minor ?? 0, currency: accounts.find(a => a.id === accountId)?.currency ?? existing?.currency ?? 'LKR',
    accountId, categoryId, everyN: every, unit, startDate, totalPayments: fixed ? count : null, note: note.trim() || null,
  };
  // What a fixed run adds up to and when it ends, shown as soon as the details are valid.
  const summary = fixed && minor != null && !billProblem(input)
    ? { total: minor * count, last: dueDateOf({ start_date: startDate, unit, every_n: every }, count - 1) }
    : null;

  function save(event: React.FormEvent) {
    event.preventDefault();
    if (minor == null) return setError('Enter an amount greater than zero');
    const problem = billProblem(input, existing?.paid_count ?? 0);
    if (problem) return setError(problem);
    saveBill(input, existing?.id);
    router.back();
  }

  function remove() {
    if (!existing) return;
    confirm({
      title: `Delete ${existing.name}?`, body: 'This removes it from Recurring. Payments already in Activity stay there.',
      confirmLabel: 'Delete', destructive: true,
      onConfirm: () => { deleteBill(existing.id); router.back(); },
    });
  }

  return (
    <Screen>
      {dialog}
      <SheetHeader title={existing ? existing.name : 'New recurring payment'} onClose={() => router.back()} />
      {existing ? <Status bill={existing} /> : null}

      <form onSubmit={save} noValidate>
        {existing ? <h2 className="mb-4 text-[14px] font-medium">Details</h2> : null}
        <Label htmlFor="bill-name">Name</Label>
        <input id="bill-name" value={name} onChange={e => setName(e.target.value)} placeholder="Spotify, gym, a phone on instalments" autoFocus={!existing} className={inputClass} />
        {vendors.length ? (
          <div className="-mt-3 mb-5">
            <p className="mb-2 px-0.5 text-[12px] text-subtle">{name.trim() ? 'Matching vendors' : 'Pick a vendor, or type your own'}</p>
            <div className="flex flex-wrap gap-2">
              {vendors.map(vendor => (
                <Chip key={vendor.name} selected={false} onClick={() => pickVendor(vendor)}>
                  <MerchantLogo merchant={vendor.name} category={categories.find(c => c.id === vendor.categoryId)} size={18} />{vendor.name}
                </Chip>
              ))}
            </div>
          </div>
        ) : null}

        <Label htmlFor="bill-amount">Amount each time (LKR)</Label>
        <input id="bill-amount" inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} placeholder="0.00" className={`${inputClass} font-mono text-[22px] font-medium tabular-nums`} />

        <Label>How long</Label>
        <div className="mb-2 flex gap-2">
          <Chip selected={!fixed} onClick={() => setFixed(false)}>Carries on</Chip>
          <Chip selected={fixed} onClick={() => setFixed(true)}>Fixed number of payments</Chip>
        </div>
        <p className="mb-5 px-0.5 text-[12px] leading-relaxed text-muted">
          {fixed ? 'For buy now, pay later and other plans that finish. The amount above is what you pay each time.' : 'For subscriptions like Spotify, iCloud+ or a gym. It repeats until you end it.'}
        </p>

        {fixed ? (
          <>
            <Label htmlFor="bill-count">Number of payments</Label>
            <input id="bill-count" inputMode="numeric" value={payments} onChange={e => setPayments(e.target.value.replace(/\D/g, ''))} className={inputClass} />
          </>
        ) : null}

        <Label htmlFor="bill-every">Repeats every</Label>
        <div className="mb-5 flex items-center gap-2">
          <input id="bill-every" inputMode="numeric" value={everyN} onChange={e => setEveryN(e.target.value.replace(/\D/g, ''))} aria-label="Repeat every how many" className="w-16 rounded-xl border border-transparent bg-surface px-3 py-2 text-center text-[14px] text-ink outline-none focus:border-ink/30" />
          {BILL_UNITS.map(u => <Chip key={u} selected={unit === u} onClick={() => setUnit(u)}>{every === 1 ? u : `${u}s`}</Chip>)}
        </div>

        <Label htmlFor="bill-start">{existing ? 'First payment was due' : 'First payment due'}</Label>
        <DateField id="bill-start" value={startDate} onChange={setStartDate} />

        {summary ? (
          <p className="-mt-2 mb-5 rounded-lg bg-surface-alt px-3 py-2 text-[12px] leading-relaxed text-muted">
            {count} payments of {formatMoney(minor!, input.currency)}, {formatMoney(summary.total, input.currency)} in all. The last one is on {formatDay(summary.last, todayLocal())}.
          </p>
        ) : null}

        <Label>Usually paid from</Label>
        <div className="mb-5"><AccountChips accounts={accounts.filter(a => !a.is_archived)} value={accountId} onChange={setAccountId} /></div>

        <div className="mb-5">
          <CategoryPicker label="Category (optional)" none="No category" categories={expenseCategories} selected={categoryId ? [categoryId] : []}
            onToggle={id => setCategoryId(id === categoryId ? null : id)} onClear={() => setCategoryId(null)} />
        </div>

        <Label htmlFor="bill-note">Note (optional)</Label>
        <textarea id="bill-note" value={note} onChange={e => setNote(e.target.value)} placeholder="Anything to remember" rows={2} className={inputClass} />

        {error ? <p role="alert" className="mb-4 text-[13px] text-expense">{error}</p> : null}
        <button type="submit" className="h-11 w-full rounded-lg bg-ink text-[14px] font-medium text-background transition-transform active:scale-[.98]">{existing ? 'Save changes' : 'Save'}</button>
        {existing ? <button type="button" onClick={remove} className="mt-2 h-11 w-full text-[14px] font-medium text-expense">Delete</button> : null}
      </form>
    </Screen>
  );
}

export function EditBill({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { bills } = useFinance();
  const existing = bills.find(b => b.id === id);
  if (!existing) {
    return (
      <Screen>
        <h1 className="mb-2 text-[17px] font-medium">Not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <TabLink href="/recurring" className="font-medium text-accent">Back to recurring</TabLink>
      </Screen>
    );
  }
  return <BillForm key={existing.id} existing={existing} />;
}
