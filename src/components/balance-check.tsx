'use client';

import { Check } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { balanceGap, balanceSuspects, confirmBalance, forgetBalanceCheck, jeevFigure, type Suspect } from '@/core/balance-check';
import { parseMoney } from '@/core/money';
import type { AccountRow } from '@/core/types';
import { useConfirm } from './confirm-dialog';
import { useFinance } from './finance-provider';
import { Hint, inputClass, Label, SheetHeader } from './form-parts';
import { useSwipeToClose } from './swipe-to-close';
import { useGoBack } from './tab-history';
import { startNextWith } from './transaction-start';
import { Card, Money, Screen, SectionTitle, TransactionItem } from './ui';
import { usePageId } from './use-page-id';

export const checkBalanceHref = (accountId: string) => `/accounts/${accountId}/check`;

/** When an account was last compared with the bank, like "Checked 25 Dec". */
export function checkedOn(account: AccountRow): string {
  if (account.last_reported_balance_minor == null || !account.balance_as_of) return 'Not checked yet';
  const day = new Date(account.balance_as_of);
  const year = day.getFullYear() === new Date().getFullYear() ? undefined : 'numeric';
  return `Checked ${day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year })}`;
}

const REASONS: Record<Suspect['reason'], string> = {
  waiting: 'Not counted until you review it',
  double: 'Looks like it was logged twice',
  'no-account': 'Has no account, and is exactly this amount',
  'wrong-way': 'Could be money in logged as money out, or the other way round',
  exact: 'Exactly this amount. Did it go through, and on this account?',
};

/** What to ask for, in the words of the account: a bank's app, a card's bill or the cash in a wallet. */
function wording(account: AccountRow) {
  if (account.type === 'cash') return { title: 'Count your cash', label: 'Cash you have now', hint: 'Count what is in your wallet and anywhere else you keep it.', theirs: 'You have', use: 'Use what I counted' };
  if (account.type === 'credit') return { title: 'Check with the bank', label: 'What the bank says you owe now', hint: 'Use everything you owe today, not the amount on the last statement.', theirs: 'Bank says you owe', use: 'Use the bank’s figure' };
  return { title: 'Check with the bank', label: 'What the bank says you have now', hint: 'Use the available balance. It already takes off card payments still being processed.', theirs: 'Bank says', use: 'Use the bank’s figure' };
}

function gapText(account: AccountRow, gap: number): string {
  const spent = gap < 0;
  if (account.type === 'cash') return spent ? 'You have less than Jeev expects. Something you paid in cash is probably missing.' : 'You have more than Jeev expects. Money you were given is missing, or something was logged twice.';
  if (account.type === 'credit') return spent ? 'You owe more than Jeev expects. A purchase or a bank charge is probably missing.' : 'You owe less than Jeev expects. A payment or refund is missing, or a purchase was logged twice.';
  return spent ? 'The bank has less than Jeev. Something you spent or a bank charge is probably missing.' : 'The bank has more than Jeev. Money you received is missing, or something was logged twice.';
}

function CheckForm({ account }: { account: AccountRow }) {
  const router = useRouter();
  const goBack = useGoBack();
  const { transactions, accounts, categories, updateAccount } = useFinance();
  const { confirm, dialog } = useConfirm();
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | null>(null);
  useSwipeToClose(goBack);

  const words = wording(account);
  const jeev = jeevFigure(account, transactions);
  const bank = parseMoney(typed);
  const gap = bank != null && jeev != null ? balanceGap(account, bank, jeev) : null;
  const suspects = gap ? balanceSuspects(account, transactions, gap) : [];
  const name = (id: string | null) => accounts.find(a => a.id === id)?.name;

  function finish() {
    if (bank == null) return setError('Enter the amount as a number, like 25000.00');
    updateAccount(confirmBalance(account, transactions, bank, new Date()));
    goBack();
  }

  function addMissing(missing: number) {
    startNextWith({ amountMinor: Math.abs(missing), accountId: account.id, mode: missing < 0 ? 'expense' : account.type === 'credit' ? 'card_payment' : 'income' });
    router.push('/transaction/new');
  }

  function forget() {
    confirm({
      title: 'Forget this check?', body: 'The balance goes back to your starting balance plus every transaction in Jeev.', confirmLabel: 'Forget it', destructive: true,
      onConfirm: () => goBack(() => updateAccount(forgetBalanceCheck(account, new Date()))),
    });
  }

  return (
    <Screen>
      {dialog}
      <SheetHeader title={words.title} onClose={goBack} />
      <Label htmlFor="bank-balance">{words.label} ({account.currency})</Label>
      <input id="bank-balance" inputMode="decimal" autoComplete="off" value={typed} onChange={e => { setTyped(e.target.value); setError(null); }} placeholder="0.00" className={`${inputClass} text-xl font-medium tabular-nums`} />
      <Hint>{words.hint}</Hint>

      <Card>
        <dl className="space-y-2.5 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted">{words.theirs}</dt><dd>{bank != null ? <Money minor={bank} currency={account.currency} /> : <span className="text-subtle">Enter it above</span>}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted">{account.name} in Jeev</dt><dd>{jeev != null ? <Money minor={jeev} currency={account.currency} /> : <span className="text-subtle">Not set</span>}</dd></div>
          {gap ? <div className="flex justify-between gap-3 border-t border-line pt-2.5 font-medium"><dt>Difference</dt><dd><Money minor={Math.abs(gap)} currency={account.currency} /></dd></div> : null}
        </dl>
        {/* Always in the page, so a screen reader hears the result when it changes. */}
        <div role="status">
          {gap === 0 ? (
            <p className="mt-4 flex animate-[fade-in_.25s_ease-out] items-center gap-2.5 border-t border-line pt-4 text-sm font-medium">
              <span className="flex size-6 items-center justify-center rounded-full bg-income text-background"><Check size={14} strokeWidth={3} aria-hidden /></span>They match
            </p>
          ) : gap ? <p className="mt-3 text-pretty text-sm text-muted">{gapText(account, gap)}</p> : null}
        </div>
      </Card>

      {gap ? (
        <div className="animate-[fade-in_.25s_ease-out]">
          {suspects.length ? (
            <>
              <SectionTitle title="Worth a look" />
              <Card className="py-1">
                {suspects.map(({ transaction: t, reason }) => (
                  <div key={t.id} className="border-b border-line py-2 last:border-0">
                    <TransactionItem item={t} category={categories.find(c => c.id === t.category_id)} account={name(t.account_id)} transferAccount={name(t.transfer_account_id)} />
                    <p className="pb-1 text-xs text-muted">{REASONS[reason]}</p>
                  </div>
                ))}
              </Card>
            </>
          ) : null}
          <button type="button" onClick={() => addMissing(gap)} className="mt-5 h-11 w-full rounded-xl bg-surface-alt text-sm font-medium text-ink transition-transform active:scale-[.98]">
            {gap < 0 ? 'Add what I spent' : account.type === 'credit' ? 'Add the payment' : 'Add what I received'}
          </button>
        </div>
      ) : null}

      {error ? <p role="alert" className="mt-4 text-sm text-expense">{error}</p> : null}
      <button type="button" onClick={finish} className={`${gap ? 'mt-2' : 'mt-5'} h-11 w-full rounded-xl bg-ink text-sm font-medium text-background transition-transform active:scale-[.98]`}>{gap === 0 ? 'Mark as checked' : words.use}</button>
      <p className="mt-3 text-pretty px-0.5 text-xs leading-relaxed text-muted">
        {gap === 0 ? 'Next time, Jeev only looks at what came after today.' : 'Your balance changes to this amount. Nothing is added to Activity, so your spending stays the same.'}
      </p>
      {account.last_reported_balance_minor != null ? <button type="button" onClick={forget} className="mt-4 h-11 w-full text-sm font-medium text-muted">Forget the last check</button> : null}
    </Screen>
  );
}

export function CheckBalance() {
  const id = usePageId();
  const { accounts } = useFinance();
  const account = accounts.find(a => a.id === id);
  if (!account) {
    return (
      <Screen>
        <h1 className="mb-2 text-base font-medium">Account not found</h1>
        <p className="mb-6 text-muted">It may have been deleted.</p>
        <Link href="/accounts" className="font-medium text-accent">Back to the Wallet</Link>
      </Screen>
    );
  }
  return <CheckForm account={account} />;
}
