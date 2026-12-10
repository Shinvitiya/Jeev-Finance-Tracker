import { isLocalDate } from './local-date';
import { newTransactionRow } from './new-transaction';
import type { IouKind, IouPayment, IouRow, TransactionRow } from './types';

/** The repayments stored in an IOU row. Anything malformed is dropped rather than breaking the screen. */
export function parsePayments(json: string): IouPayment[] {
  try {
    const list: unknown = JSON.parse(json);
    if (!Array.isArray(list)) return [];
    return list.filter((p): p is IouPayment => !!p && typeof p === 'object' && Number.isSafeInteger((p as IouPayment).amount_minor) && typeof (p as IouPayment).at === 'string')
      .map(p => ({ amount_minor: p.amount_minor, at: p.at, account_id: p.account_id ?? null, transaction_id: p.transaction_id ?? null }));
  } catch { return []; }
}

export function paidMinor(iou: IouRow): number {
  return parsePayments(iou.payments_json).reduce((total, p) => total + p.amount_minor, 0);
}

export function outstandingMinor(iou: IouRow): number {
  return Math.max(0, iou.amount_minor - paidMinor(iou));
}

export function isSettled(iou: IouRow): boolean {
  return outstandingMinor(iou) === 0;
}

export interface PaymentInput {
  amountMinor: number;
  accountId: string | null;
  /** Add the money to income. Only a "to receive" IOU can be income; paying back what you borrowed never is. */
  countAsIncome: boolean;
  at: string;
}

/**
 * Records a full or part payment. When it counts as income this also makes the income transaction, and the payment points at
 * it; otherwise the payment's own account carries the balance effect (see `iouAccountEvents`), never both.
 */
export function recordPayment(iou: IouRow, input: PaymentInput, transactionId: string): { iou: IouRow; transaction: TransactionRow | null } {
  const left = outstandingMinor(iou);
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0 || input.amountMinor > left) throw new RangeError('Payment must be more than zero and no more than what is outstanding');
  const income = iou.kind === 'lent' && input.countAsIncome;
  const transaction = income
    ? newTransactionRow({ id: transactionId, direction: 'income', amountMinor: input.amountMinor, currency: iou.currency, merchant: iou.person, accountId: input.accountId, notes: iou.note, at: input.at })
    : null;
  const payment: IouPayment = { amount_minor: input.amountMinor, at: input.at, account_id: input.accountId, transaction_id: transaction?.id ?? null };
  return { iou: { ...iou, payments_json: JSON.stringify([...parsePayments(iou.payments_json), payment]), updated_at: input.at }, transaction };
}

/** Takes a payment back off, for one entered by mistake. Returns the transaction it made, if any, so the caller can remove that too. */
export function removePayment(iou: IouRow, index: number, now: string): { iou: IouRow; transactionId: string | null } {
  const payments = parsePayments(iou.payments_json);
  if (index < 0 || index >= payments.length) return { iou, transactionId: null };
  const [removed] = payments.splice(index, 1);
  return { iou: { ...iou, payments_json: JSON.stringify(payments), updated_at: now }, transactionId: removed.transaction_id };
}

/** A change to an account's balance caused by an IOU, with when it happened (so a bank-reported balance can ignore older ones). */
export interface BalanceEvent { accountId: string; currency: string; deltaMinor: number; at: string }

/**
 * The balance effect of every IOU: lending takes money out of the account it was lent from, borrowing puts it into the one it
 * arrived in, and each payment moves it back the other way. A payment that was counted as income is left out, because its
 * income transaction already moves the balance.
 */
export function iouAccountEvents(ious: readonly IouRow[]): BalanceEvent[] {
  const events: BalanceEvent[] = [];
  for (const iou of ious) {
    const out = iou.kind === 'lent' ? -1 : 1;
    if (iou.account_id) events.push({ accountId: iou.account_id, currency: iou.currency, deltaMinor: out * iou.amount_minor, at: iou.opened_at });
    for (const payment of parsePayments(iou.payments_json)) {
      if (payment.account_id && payment.transaction_id == null) events.push({ accountId: payment.account_id, currency: iou.currency, deltaMinor: -out * payment.amount_minor, at: payment.at });
    }
  }
  return events;
}

/** What is still outstanding for one kind of IOU, added up per currency. */
export function outstandingByCurrency(ious: readonly IouRow[], kind: IouKind): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const iou of ious) {
    if (iou.kind !== kind) continue;
    const left = outstandingMinor(iou);
    if (left > 0) totals[iou.currency] = (totals[iou.currency] ?? 0) + left;
  }
  return totals;
}

export interface IouInput {
  kind: IouKind;
  person: string;
  amountMinor: number;
  currency: string;
  accountId: string | null;
  note: string | null;
  dueDate: string | null;
}

/** An IOU row from what the form collected. Editing keeps its payments and when it was opened. */
export function buildIou(input: IouInput, id: string, now: string, existing?: IouRow): IouRow {
  return {
    id, kind: input.kind, person: input.person.trim(), amount_minor: input.amountMinor, currency: input.currency,
    account_id: input.accountId, note: input.note?.trim() || null, opened_at: existing?.opened_at ?? now,
    due_date: input.dueDate, payments_json: existing?.payments_json ?? '[]', created_at: existing?.created_at ?? now, updated_at: now,
  };
}

/** The first problem with an IOU's details, or null when they are fine. `paidSoFar` stops the amount dropping under what's been paid. */
export function iouProblem(input: IouInput, paidSoFar = 0): string | null {
  if (!input.person.trim()) return 'Enter who this is with';
  if (!Number.isSafeInteger(input.amountMinor) || input.amountMinor <= 0) return 'Enter an amount greater than zero';
  if (input.amountMinor < paidSoFar) return 'The amount can’t be less than what has already been paid';
  if (input.dueDate != null && !isLocalDate(input.dueDate)) return 'Pick a valid due date';
  return null;
}
