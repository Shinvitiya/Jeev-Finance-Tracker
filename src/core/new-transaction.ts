import type { Direction, TransactionRow } from './types';

export interface NewTransaction {
  id: string;
  direction: Direction;
  amountMinor: number;
  currency: string;
  merchant: string;
  accountId: string | null;
  categoryId?: string | null;
  notes?: string | null;
  /** The bill this payment belongs to. */
  recurringId?: string | null;
  at: string;
  bankName?: string | null;
}

/** A confirmed, manually entered transaction with every other column at its resting value. */
export function newTransactionRow(input: NewTransaction): TransactionRow {
  return {
    id: input.id, account_id: input.accountId, amount_minor: input.amountMinor, currency: input.currency, direction: input.direction,
    merchant: input.merchant, description: null, category_id: input.categoryId ?? null,
    occurred_at: input.at, created_at: input.at, updated_at: input.at,
    source: 'manual', fingerprint: null, external_reference: null, review_status: 'confirmed',
    notes: input.notes ?? null, tags_json: '[]', linked_transfer_id: null, transfer_account_id: null,
    recurring_id: input.recurringId ?? null, bank_name: input.bankName ?? null,
  };
}
