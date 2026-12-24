import { accountBalanceNow } from './account-balances';
import { creditCardStatus, debtChange } from './credit-card';
import { accountChanges } from './summary';
import type { AccountRow, TransactionRow } from './types';

/**
 * Comparing an account with what the bank shows. Differences are always from the person's side: below zero means the bank has less
 * money than Jeev (or, on a credit card, more debt), so something that was spent is missing here.
 */

/** What Jeev has for an account now: the money in it, or the debt on a credit card. Null when it has no balance to start from. */
export function jeevFigure(account: AccountRow, transactions: TransactionRow[]): number | null {
  return account.type === 'credit' ? creditCardStatus(account, transactions).outstandingMinor : accountBalanceNow(account, transactions).amountMinor;
}

/** How far the bank's figure is from Jeev's. */
export function balanceGap(account: AccountRow, bankMinor: number, jeevMinor: number): number {
  const gap = account.type === 'credit' ? jeevMinor - bankMinor : bankMinor - jeevMinor;
  return gap === 0 ? 0 : gap;
}

/** What a transaction does to the person's money in this account once it is confirmed. A purchase is below zero on any account. */
function effectOn(account: AccountRow, t: TransactionRow): number {
  return account.type === 'credit' ? -debtChange(account, t) : accountChanges([{ ...t, review_status: 'confirmed' }])[account.id] ?? 0;
}

export type SuspectReason = 'waiting' | 'double' | 'no-account' | 'wrong-way' | 'exact';
export interface Suspect { transaction: TransactionRow; reason: SuspectReason; /** Whether fixing this one closes the whole difference. */ explains: boolean }

const DOUBLE_WITHIN_MS = 48 * 60 * 60 * 1000;
const MAX_SUSPECTS = 5;

/** Whether two entries look like one payment logged twice: by hand and from the bank's message, or twice under the same name. */
function looksDouble(a: TransactionRow, b: TransactionRow): boolean {
  return a.amount_minor === b.amount_minor && a.direction === b.direction && a.account_id === b.account_id && a.transfer_account_id === b.transfer_account_id
    && Math.abs(Date.parse(a.occurred_at) - Date.parse(b.occurred_at)) <= DOUBLE_WITHIN_MS
    && (a.source !== b.source || a.merchant.trim().toLowerCase() === b.merchant.trim().toLowerCase());
}

/**
 * The entries most likely to explain a difference, those that explain all of it first. Only entries counted since the last check
 * are looked at, because the balance confirmed then already covers everything before it.
 */
export function balanceSuspects(account: AccountRow, transactions: TransactionRow[], gapMinor: number): Suspect[] {
  if (gapMinor === 0) return [];
  const since = account.last_reported_balance_minor != null ? account.balance_as_of ?? '' : '';
  const recent = transactions.filter(t => t.currency === account.currency && t.occurred_at > since);
  const helps = (change: number) => change !== 0 && Math.sign(change) === Math.sign(gapMinor) && Math.abs(change) <= Math.abs(gapMinor);
  const counted = recent.filter(t => t.review_status === 'confirmed' && effectOn(account, t) !== 0);
  const found = new Map<string, Suspect>();
  const add = (transaction: TransactionRow, reason: SuspectReason, change: number) => {
    if (!found.has(transaction.id)) found.set(transaction.id, { transaction, reason, explains: change === gapMinor });
  };

  // Not counted until it is reviewed.
  for (const t of recent) if (t.review_status === 'needs_review' && helps(effectOn(account, t))) add(t, 'waiting', effectOn(account, t));
  // Of a pair, the one typed in by hand is the one to look at, or else the later one.
  const paired = new Set<string>();
  counted.forEach((a, i) => counted.slice(i + 1).forEach(b => {
    if (!helps(-effectOn(account, a)) || !looksDouble(a, b)) return;
    const extra = a.source !== b.source ? (a.source === 'manual' ? a : b) : a.occurred_at >= b.occurred_at ? a : b;
    add(extra, 'double', -effectOn(account, extra));
    paired.add(a.id).add(b.id);
  }));
  // The rest are only worth mentioning when the amount is exactly right.
  for (const t of recent) {
    if (t.review_status === 'confirmed' && !t.account_id && !t.transfer_account_id && effectOn(account, { ...t, account_id: account.id }) === gapMinor) add(t, 'no-account', gapMinor);
  }
  for (const t of counted) {
    if (paired.has(t.id)) continue;
    if (-2 * effectOn(account, t) === gapMinor && t.direction !== 'transfer') add(t, 'wrong-way', gapMinor);
    else if (-effectOn(account, t) === gapMinor) add(t, 'exact', gapMinor);
  }
  return [...found.values()]
    .sort((a, b) => Number(b.explains) - Number(a.explains) || b.transaction.occurred_at.localeCompare(a.transaction.occurred_at))
    .slice(0, MAX_SUSPECTS);
}

/** Takes the bank's figure as right from this moment. Only transactions after it change the balance; Activity stays as it is. */
export function confirmBalance(account: AccountRow, transactions: TransactionRow[], bankMinor: number, now: Date): AccountRow {
  if (!Number.isSafeInteger(bankMinor)) throw new Error('A balance must be an integer number of minor units');
  const stamp = now.toISOString();
  const checked: AccountRow = { ...account, last_reported_balance_minor: bankMinor, balance_as_of: stamp, balance_source: 'checked', updated_at: stamp };
  // An entry can be dated later than now, like one from last night moved to today. The bank's figure already covers it, so it is
  // taken out here rather than counted a second time.
  const ahead = (jeevFigure(checked, transactions) ?? bankMinor) - bankMinor;
  return ahead === 0 ? checked : { ...checked, last_reported_balance_minor: bankMinor - ahead };
}

/** Forgets the confirmed balance, going back to the starting balance plus every transaction. */
export function forgetBalanceCheck(account: AccountRow, now: Date): AccountRow {
  return { ...account, last_reported_balance_minor: null, balance_as_of: null, balance_source: null, updated_at: now.toISOString() };
}
