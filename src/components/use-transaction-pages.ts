'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DateRange } from '@/core/period';
import type { TransactionFilter, TransactionPage, TransactionQuery } from '@/core/transaction-pages';
import type { TransactionRow } from '@/core/types';
import { useFinance } from './finance-provider';

type Loader = (query: TransactionQuery) => Promise<TransactionPage>;

interface ListState {
  /** The query and data source these rows came from. When either changes, the list is stale. */
  query: string;
  source: Loader | null;
  items: TransactionRow[];
  nextCursor: string | null;
  loadingMore: boolean;
  error: boolean;
}

const EMPTY: ListState = { query: '', source: null, items: [], nextCursor: null, loadingMore: false, error: false };

/**
 * Cursor-paged transactions for the activity list. Loads the first page whenever the filter, dates, search or
 * underlying data changes, and appends the next page on `loadMore()`. Responses for an outdated query are dropped.
 */
export function useTransactionPages({ filter, search, range = null, pageSize = 25 }: { filter: TransactionFilter; search: string; range?: DateRange | null; pageSize?: number }) {
  const { loadTransactions } = useFinance();
  const [state, setState] = useState<ListState>(EMPTY);
  // How much of the list is on screen. After a change to the data the same length is loaded again, or a list scrolled far down
  // would shrink to its first page and jump.
  const shown = useRef({ query: '', count: 0 });
  useEffect(() => { shown.current = { query: state.query, count: state.items.length }; }, [state.query, state.items.length]);
  const query = `${filter}|${range?.start ?? ''}|${range?.end ?? ''}|${search.trim().toLowerCase()}`;

  useEffect(() => {
    let cancelled = false;
    const limit = shown.current.query === query ? Math.max(pageSize, shown.current.count) : pageSize;
    loadTransactions({ filter, search, range, cursor: null, limit }).then(
      page => { if (!cancelled) setState({ query, source: loadTransactions, items: page.items, nextCursor: page.nextCursor, loadingMore: false, error: false }); },
      () => { if (!cancelled) setState({ ...EMPTY, query, source: loadTransactions, error: true }); },
    );
    return () => { cancelled = true; };
    // `query` already encodes the filter, dates and search.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadTransactions, query, pageSize]);

  const current = state.query === query && state.source === loadTransactions;

  const loadMore = useCallback(() => {
    if (!current || state.loadingMore || !state.nextCursor) return;
    const isSameList = (s: ListState) => s.query === query && s.source === loadTransactions;
    setState(s => ({ ...s, loadingMore: true }));
    loadTransactions({ filter, search, range, cursor: state.nextCursor, limit: pageSize }).then(
      page => setState(s => (isSameList(s) ? { ...s, items: [...s.items, ...page.items], nextCursor: page.nextCursor, loadingMore: false } : s)),
      () => setState(s => (isSameList(s) ? { ...s, loadingMore: false, error: true } : s)),
    );
  }, [current, state.loadingMore, state.nextCursor, loadTransactions, query, filter, search, range, pageSize]);

  return {
    /** Rows of the current query; the previous query's rows stay visible while the first page loads. */
    items: state.items,
    /** True until the first page of the current query arrives. */
    loading: !current,
    loadingMore: current && state.loadingMore,
    hasMore: current && state.nextCursor != null,
    error: current && state.error,
    loadMore,
  };
}
