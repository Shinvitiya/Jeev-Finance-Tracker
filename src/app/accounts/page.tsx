'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useFinance } from '@/components/finance-provider';
import { bankCardTheme, BankWordmark, CardNetworkMark } from '@/components/logos';
import { Pencil, Plus, X } from 'lucide-react';
import { Card, EmptyState, Header, Money, Screen, TransactionItem } from '@/components/ui';
import { moveItem } from '@/core/reorder';
import type { AccountRow } from '@/core/types';
import { accountDisplays, type AccountDisplay } from '@/lib/balances';
import { useSwipeDownDismiss } from '@/components/swipe-down-dismiss';
import { shiftedSlot, useCardReorder } from '@/components/use-card-reorder';

const TYPE_LABEL: Record<string, string> = { savings: 'Savings', current: 'Current', debit: 'Debit', credit: 'Credit', cash: 'Cash', other: 'Account' };

const CARD_RATIO = 1.586; // ISO/IEC 7810 ID-1, the shape of every bank card
/** How much of each stacked card peeks out, as a fraction of the card's height. */
const PEEK = 0.24;

function BankCard({ display }: { display: AccountDisplay }) {
  const { account, amountMinor } = display;
  const ending = account.card_last_four ?? account.last_four;
  const theme = bankCardTheme(account.bank_name);
  const ink = theme.dark ? 'text-white' : 'text-[#111]';
  const soft = theme.dark ? 'text-white/60' : 'text-black/50';
  return (
    <div
      className={`relative size-full overflow-hidden rounded-[14px] px-4 pb-4 pt-3.5 shadow-[0_-1px_0_rgba(255,255,255,.12)_inset,0_10px_30px_rgba(0,0,0,.5)] ${ink}`}
      style={{ backgroundColor: theme.background }}
    >
      <div className={`pointer-events-none absolute inset-0 ${theme.dark ? 'bg-[linear-gradient(160deg,rgba(255,255,255,.10),transparent_40%)]' : 'bg-[linear-gradient(160deg,rgba(255,255,255,.7),transparent_45%)]'}`} aria-hidden />
      <div className="relative flex h-full flex-col justify-between">
        <div className="flex h-9 items-center justify-between gap-3">
          <BankWordmark bankName={account.bank_name} dark={theme.dark} />
          <span className="text-right">
            <span className="block font-mono text-[14px] tabular-nums">{amountMinor == null ? '—' : <Money minor={amountMinor} />}</span>
            <span className={`block text-[11px] ${soft}`}>{display.label}</span>
          </span>
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            {/* Cash cards already say "Cash" at the top, so skip the repeated name and type. */}
            {account.type !== 'cash' ? (
              <>
                <p className="text-[14px] font-medium">{account.name}</p>
                <p className={`mt-0.5 text-[12px] ${soft}`}>{TYPE_LABEL[account.type]}{ending ? <span className="ml-2 font-mono tracking-[.14em]">•••• {ending}</span> : null}</p>
              </>
            ) : <p className={`text-[12px] ${soft}`}>Cash on hand</p>}
          </div>
          <CardNetworkMark network={account.card_network} dark={theme.dark} />
        </div>
      </div>
    </div>
  );
}

function AccountDetails({ display }: { display: AccountDisplay }) {
  const { account, amountMinor, label, owedMinor, availableMinor } = display;
  const { transactions, categories, accounts } = useFinance();
  const credit = account.type === 'credit';
  const recent = transactions.filter(t => t.account_id === account.id || t.transfer_account_id === account.id).slice(0, 6);
  const accountName = (id: string | null) => accounts.find((a: AccountRow) => a.id === id)?.name;
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const spentThisMonth = transactions
    .filter(t => t.account_id === account.id && t.review_status === 'confirmed' && t.occurred_at >= monthStart)
    .reduce((sum, t) => sum + (t.direction === 'expense' ? t.amount_minor : t.direction === 'refund' ? -t.amount_minor : 0), 0);
  return (
    <div className="animate-[fade-up_.25s_ease-out]">
      <div className="mt-5 grid grid-cols-2 gap-3">
        <Card>
          <p className="text-[12px] text-muted">{credit ? 'Card balance' : label}</p>
          <Money minor={(credit ? owedMinor : amountMinor) ?? 0} className="mt-1 block text-[15px] font-medium" />
          {credit && availableMinor != null ? <p className="mt-1 text-[12px] text-muted"><Money minor={availableMinor} /> available</p> : null}
          {!credit ? <p className="mt-1 text-[12px] text-muted">{account.bank_name ?? 'Cash on hand'}</p> : null}
        </Card>
        {credit ? (
          <Card className="flex flex-col">
            <p className="text-[12px] text-muted">Credit limit</p>
            <Money minor={account.credit_limit_minor ?? 0} className="mt-1 block text-[15px] font-medium" />
            <div className="mt-2 h-1 rounded-full bg-surface-alt"><div className="h-1 rounded-full bg-expense" style={{ width: `${Math.min(100, ((owedMinor ?? 0) / Math.max(account.credit_limit_minor ?? 1, 1)) * 100)}%` }} /></div>
            <Link href="/transaction/new" className="mt-auto flex h-9 items-center justify-center rounded-full bg-surface-alt pt-0 text-[13px] font-medium text-ink hover:bg-line">Pay card</Link>
          </Card>
        ) : (
          <Card>
            <p className="text-[12px] text-muted">Spent this month</p>
            <Money minor={spentThisMonth} className="mt-1 block text-[15px] font-medium" />
            <p className="mt-1 text-[12px] text-muted">From this account</p>
          </Card>
        )}
      </div>
      <Link href={`/accounts/${account.id}/edit`} className="mt-3 flex h-10 items-center justify-center gap-2 rounded-xl border border-line bg-surface text-[13px] font-medium text-ink hover:bg-surface-alt"><Pencil size={14} />Edit account</Link>
      <h2 className="mb-2 mt-8 px-1 text-[15px] font-semibold">Latest transactions</h2>
      <Card className="px-2 py-1">
        {recent.length ? recent.map(item => (
          <TransactionItem key={item.id} item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} transferAccount={accountName(item.transfer_account_id)} />
        )) : <EmptyState title="No transactions yet" body="Spending on this account shows up here" />}
      </Card>
    </div>
  );
}

/**
 * Wallet-style stack: cards overlap so only their top edge shows. Tapping one lifts it to the top
 * and shows its details; the rest drop away until you tap Done.
 */
export default function Accounts() {
  const { accounts, transactions, ious, reorderAccounts } = useFinance();
  const displays = accountDisplays(accounts, transactions, ious);
  // Home's account rows link here with ?account=<id> to open that card's details. The provider renders pages only in the browser, so window exists.
  const [selectedId, setSelectedId] = useState<string | null>(() => new URLSearchParams(window.location.search).get('account'));
  const selected = displays.find(d => d.account.id === selectedId) ?? null;
  const count = displays.length;
  // Container height in card heights: one full card plus a peek per extra card, or one card when expanded.
  const stackHeight = selected ? 1 : 1 + Math.max(0, count - 1) * PEEK;

  // Swipe down on a card's details to put it back in the stack, as with the + sheet.
  useSwipeDownDismiss(selected != null, () => setSelectedId(null));
  // Hold a card in the stack, then drag it up or down to change the order.
  const { drag, bind, takeClick } = useCardReorder({
    count,
    enabled: selected == null,
    slotPx: card => card.offsetHeight * PEEK,
    onDrop: (from, to) => reorderAccounts(moveItem(accounts, from, to).map(a => a.id)),
  });

  return (
    <Screen>
      {selected ? (
        <header className="mb-5 flex h-11 items-center">
          <button type="button" onClick={() => setSelectedId(null)} aria-label="Close card" className="flex size-10 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><X size={18} /></button>
        </header>
      ) : <Header title="Wallet" right={
        <Link href="/accounts/new" aria-label="Add account" className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={16} /></Link>
      } />}
      <div className="relative transition-[aspect-ratio] duration-300" style={{ aspectRatio: CARD_RATIO / stackHeight }}>
        {displays.map((display, index) => {
          const isSelected = display.account.id === selectedId;
          const hidden = selected && !isSelected;
          const lifted = drag?.id === display.account.id;
          const offset = selected ? (isSelected ? 0 : 1.2 + index * 0.06) : shiftedSlot(index, drag) * PEEK;
          return (
            <button
              key={display.account.id}
              type="button"
              {...bind(display.account.id, index)}
              onClick={() => { if (!takeClick()) setSelectedId(isSelected ? null : display.account.id); }}
              aria-expanded={isSelected}
              aria-label={`${display.account.name}, ${display.account.bank_name ?? 'cash'}`}
              className={`absolute inset-x-0 top-0 block w-full select-none text-left [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${lifted ? '' : 'transition-[transform,opacity] duration-300 ease-out'}`}
              style={{
                aspectRatio: CARD_RATIO,
                transform: lifted ? `translateY(calc(${drag.from * PEEK * 100}% + ${drag.dy}px)) scale(1.03)` : `translateY(${offset * 100}%)`,
                opacity: hidden ? 0 : 1,
                pointerEvents: hidden ? 'none' : undefined,
                zIndex: lifted ? count + 2 : isSelected ? count + 1 : index,
                filter: lifted ? 'drop-shadow(0 14px 24px rgba(0,0,0,.6))' : undefined,
              }}
            >
              <BankCard display={display} />
            </button>
          );
        })}
      </div>

      {selected ? <AccountDetails key={selected.account.id} display={selected} /> : (
        <p className="mt-5 text-center text-[12px] text-subtle">{count > 1 ? 'Tap a card for details, or hold and drag to reorder' : 'Tap a card to see its details'}</p>
      )}
    </Screen>
  );
}
