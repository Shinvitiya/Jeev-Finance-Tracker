'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { newId } from '@/core/ids';
import { removeAccount } from '@/core/new-account';
import { withBudget, withoutBudget } from '@/core/new-budget';
import { orderByIds } from '@/core/reorder';
import { confirmTransaction } from '@/core/review';
import { pageTransactions, type TransactionPage, type TransactionQuery } from '@/core/transaction-pages';
import type { AccountRow, BudgetCategoryRow, BudgetRow, CategoryRow, Direction, TransactionRow } from '@/core/types';
import { DEFAULT_CATEGORIES } from '@/lib/categories';
import { emptyFinanceData, type FinanceData } from '@/lib/finance-data';
import { fromStored, loadData, readStored, saveChanges, toStored, type StoredData } from '@/local/store';

export interface TransactionInput {
  id?: string;
  amountMinor: number;
  direction: Direction;
  merchant: string;
  accountId: string | null;
  transferAccountId: string | null;
  categoryId: string | null;
  notes: string | null;
  /** Set when the amount is now in a different currency from the stored one, like an LKR figure for a USD charge. */
  currency?: string;
}

interface FinanceState extends FinanceData {
  categories: CategoryRow[];
  month: Date;
  setMonth: (month: Date) => void;
  saveTransaction: (input: TransactionInput) => void;
  deleteTransaction: (id: string) => void;
  /** Marks a transaction waiting for review as confirmed, as it is. */
  confirmTransaction: (id: string) => void;
  /** Adds an account. If it's the new default, no other account stays the default. */
  addAccount: (account: AccountRow) => void;
  /** Replaces the account with the same id. If it's now the default, no other account stays the default. */
  updateAccount: (account: AccountRow) => void;
  /** Removes an account; its transactions stay in the history without an account. */
  deleteAccount: (id: string) => void;
  /** Puts the accounts in the given order: the first is at the back of the Wallet stack, the last in front. */
  reorderAccounts: (ids: string[]) => void;
  /** Adds a budget, or replaces the one with the same id. Its category links are swapped for the given ones. */
  saveBudget: (budget: BudgetRow, links: BudgetCategoryRow[]) => void;
  /** Removes a budget and its category links. */
  deleteBudget: (id: string) => void;
  /** Re-reads everything from IndexedDB, after the sync has changed it underneath the screens. */
  reloadFromStorage: () => Promise<void>;
  /**
   * One page of the activity list. Async and cursor-based so it can be swapped for a database query without
   * changing callers. A new function identity means the data changed, so lists should reload from the top.
   */
  loadTransactions: (query: TransactionQuery) => Promise<TransactionPage>;
}

const FinanceContext = createContext<FinanceState | null>(null);

/**
 * The app's data, held in memory and written through to IndexedDB (see `src/local`) on every change, with each changed row
 * queued in the outbox for the sync to Neon. Children render only after the data has loaded on the client, so dates and
 * amounts never differ between server and client renders.
 */
export function FinanceProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<FinanceData | null>(null);
  // Set on mount, not during render, so the prerender never bakes in a build-time date.
  const [month, setMonth] = useState<Date | null>(null);

  // The last copy written to IndexedDB, to work out what a change touched. Saves run one after another so they can't overlap.
  const persisted = useRef<StoredData | null>(null);
  const saving = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    let cancelled = false;
    loadData(emptyFinanceData).then(stored => {
      if (cancelled) return;
      persisted.current = stored;
      setData(fromStored(stored));
      setMonth(new Date());
    }).catch(() => {
      // IndexedDB can be unavailable (some private modes). Run from memory rather than not at all.
      if (cancelled) return;
      persisted.current = toStored({ accounts: [], transactions: [], budgets: [], budgetCategories: [] });
      setData(emptyFinanceData());
      setMonth(new Date());
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!data) return;
    saving.current = saving.current.then(async () => {
      if (!persisted.current) return;
      try { persisted.current = await saveChanges(persisted.current, data); } catch { /* keep running from memory */ }
    });
  }, [data]);

  const saveTransaction = useCallback((input: TransactionInput) => {
    setData(current => {
      if (!current) return current;
      const stamp = new Date().toISOString();
      const existing = input.id ? current.transactions.find(t => t.id === input.id) : undefined;
      const accountBank = current.accounts.find(a => a.id === input.accountId)?.bank_name ?? null;
      const row: TransactionRow = {
        id: existing?.id ?? newId(),
        account_id: input.accountId, amount_minor: input.amountMinor, currency: input.currency ?? existing?.currency ?? 'LKR', direction: input.direction,
        merchant: input.merchant, description: existing?.description ?? null,
        category_id: input.transferAccountId ? null : input.categoryId,
        occurred_at: existing?.occurred_at ?? stamp, created_at: existing?.created_at ?? stamp, updated_at: stamp,
        source: existing?.source ?? 'manual', fingerprint: existing?.fingerprint ?? null, external_reference: existing?.external_reference ?? null,
        review_status: 'confirmed', notes: input.notes, tags_json: existing?.tags_json ?? '[]', linked_transfer_id: null,
        transfer_account_id: input.direction === 'transfer' ? input.transferAccountId : null, recurring_id: null, bank_name: existing?.bank_name ?? accountBank,
      };
      const transactions = existing ? current.transactions.map(t => (t.id === row.id ? row : t)) : [row, ...current.transactions];
      return { ...current, transactions };
    });
  }, []);

  const deleteTransaction = useCallback((id: string) => {
    setData(current => current && { ...current, transactions: current.transactions.filter(t => t.id !== id) });
  }, []);

  const confirm = useCallback((id: string) => {
    setData(current => current && { ...current, transactions: confirmTransaction(current.transactions, id, new Date().toISOString()) });
  }, []);

  const addAccount = useCallback((account: AccountRow) => {
    setData(current => current && {
      ...current,
      accounts: [...(account.is_default ? current.accounts.map(a => (a.is_default ? { ...a, is_default: 0 } : a)) : current.accounts), account],
    });
  }, []);

  const updateAccount = useCallback((account: AccountRow) => {
    setData(current => current && {
      ...current,
      accounts: current.accounts.map(a => (a.id === account.id ? account : account.is_default && a.is_default ? { ...a, is_default: 0 } : a)),
    });
  }, []);

  const deleteAccount = useCallback((id: string) => {
    setData(current => {
      if (!current) return current;
      const { accounts, transactions } = removeAccount(current.accounts, current.transactions, id);
      return { ...current, accounts, transactions };
    });
  }, []);

  const reorderAccounts = useCallback((ids: string[]) => {
    setData(current => current && { ...current, accounts: orderByIds(current.accounts, ids) });
  }, []);

  const saveBudget = useCallback((budget: BudgetRow, links: BudgetCategoryRow[]) => {
    setData(current => current && withBudget(current, budget, links));
  }, []);

  const deleteBudget = useCallback((id: string) => {
    setData(current => current && withoutBudget(current, id));
  }, []);

  const reloadFromStorage = useCallback(async () => {
    // Let any save in flight finish first, so the read includes the user's latest edit.
    await saving.current;
    const stored = await readStored();
    persisted.current = stored;
    setData(fromStored(stored));
  }, []);

  const storedTransactions = data?.transactions;
  const loadTransactions = useCallback(
    async (query: TransactionQuery) => pageTransactions(storedTransactions ?? [], query),
    [storedTransactions],
  );

  const value = useMemo<FinanceState | null>(() => data && month && {
    ...data,
    transactions: [...data.transactions].sort((a, b) => b.occurred_at.localeCompare(a.occurred_at)),
    categories: DEFAULT_CATEGORIES, month, setMonth, saveTransaction, deleteTransaction, confirmTransaction: confirm, addAccount, updateAccount, deleteAccount, reorderAccounts, saveBudget, deleteBudget, reloadFromStorage, loadTransactions,
  }, [data, month, saveTransaction, deleteTransaction, confirm, addAccount, updateAccount, deleteAccount, reorderAccounts, saveBudget, deleteBudget, reloadFromStorage, loadTransactions]);

  // The refs are only read inside callbacks and effects, never during render; the rule can't see that through `value`.
  // eslint-disable-next-line react-hooks/refs
  if (!value) return <div className="flex flex-1 items-center justify-center text-sm text-muted">Loading…</div>;
  return <FinanceContext.Provider value={value}>{children}</FinanceContext.Provider>;
}

export function useFinance(): FinanceState {
  const value = useContext(FinanceContext);
  if (!value) throw new Error('useFinance must be used inside FinanceProvider');
  return value;
}
