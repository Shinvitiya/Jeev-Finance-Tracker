'use client';

import Link from 'next/link';
import { useState } from 'react';
import { checkBalanceHref, checkedOn } from '@/components/balance-check';
import { BankCard } from '@/components/bank-card';
import { useFinance } from '@/components/finance-provider';
import { LinkedPage } from '@/components/linked-page';
import { Pencil, Plus, Wallet, X } from 'lucide-react';
import { Card, EmptyState, Header, Money, Screen, SectionTitle, StatPair, TransactionItem } from '@/components/ui';
import { MenuRow } from '@/components/settings-parts';
import { moveItem } from '@/core/reorder';
import type { AccountRow } from '@/core/types';
import { accountDisplays, type AccountDisplay } from '@/lib/balances';
import { useSwipeDownDismiss } from '@/components/swipe-down-dismiss';
import { shiftedSlot, useCardReorder } from '@/components/use-card-reorder';

const CARD_RATIO = 1.586; // ISO/IEC 7810 ID-1, the shape of every bank card
/** How much of each stacked card peeks out, as a fraction of the card's height. */
const PEEK = 0.24;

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
      <div className="mt-5">
        <StatPair stats={credit ? [
          {
            label: 'Card balance', minor: owedMinor ?? 0, currency: account.currency,
            note: availableMinor != null ? <p className="mt-1 text-xs text-muted"><Money minor={availableMinor} currency={account.currency} /> available</p> : null,
          },
          {
            label: 'Credit limit', minor: account.credit_limit_minor ?? 0, currency: account.currency,
            note: (
              <>
                <div className="mb-3 mt-2 h-1 rounded-full bg-surface-alt"><div className="h-1 rounded-full bg-expense" style={{ width: `${Math.min(100, ((owedMinor ?? 0) / Math.max(account.credit_limit_minor ?? 1, 1)) * 100)}%` }} /></div>
                <Link href="/transaction/new" className="mt-auto flex h-9 items-center justify-center rounded-full bg-surface-alt text-sm font-medium text-ink hover:bg-line">Pay card</Link>
              </>
            ),
          },
        ] : [
          { label, minor: amountMinor ?? 0, currency: account.currency, note: <p className="mt-1 text-xs text-muted">{account.bank_name ?? 'Cash on hand'}</p> },
          { label: 'Spent this month', minor: spentThisMonth, currency: account.currency, note: <p className="mt-1 text-xs text-muted">From this account</p> },
        ]} />
      </div>
      <Card className="mt-3 py-0">
        <MenuRow title={account.type === 'cash' ? 'Count your cash' : 'Check with the bank'} value={checkedOn(account)} href={checkBalanceHref(account.id)} />
      </Card>
      <SectionTitle title="Latest transactions" />
      <Card className="px-2 py-1">
        {recent.length ? recent.map(item => (
          <TransactionItem key={item.id} item={item} category={categories.find(c => c.id === item.category_id)} account={accountName(item.account_id)} transferAccount={accountName(item.transfer_account_id)} />
        )) : <EmptyState title="No transactions yet" body="Spending on this account shows up here" />}
      </Card>
    </div>
  );
}

/** Home's account rows link here with ?account=<id> to open that card's details. */
export default function AccountsPage() {
  return <LinkedPage param="account" page={Accounts} />;
}

/**
 * Wallet-style stack: cards overlap so only their top edge shows. Tapping one lifts it to the top
 * and shows its details; the rest drop away until you tap Done.
 */
function Accounts({ linked }: { linked: string | null }) {
  const { accounts, transactions, reorderAccounts } = useFinance();
  const displays = accountDisplays(accounts, transactions);
  const [selectedId, setSelectedId] = useState<string | null>(linked);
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
        <header className="mb-5 flex h-11 items-center gap-3">
          <button type="button" onClick={() => setSelectedId(null)} aria-label="Close card" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><X size={18} /></button>
          <h1 className="min-w-0 flex-1 truncate text-xl font-medium">{selected.account.name}</h1>
          <Link href={`/accounts/${selected.account.id}/edit`} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-surface-alt px-3 text-sm font-medium text-ink hover:bg-line"><Pencil size={14} />Edit</Link>
        </header>
      ) : <Header title="Wallet" right={
        <Link href="/accounts/new" aria-label="Add account" className="flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink hover:bg-line"><Plus size={18} /></Link>
      } />}
      <div hidden={count === 0} className="relative transition-[aspect-ratio] duration-[420ms] ease-[cubic-bezier(.32,.72,0,1)]" style={{ aspectRatio: CARD_RATIO / stackHeight }}>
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
              className={`absolute inset-x-0 top-0 block w-full select-none text-left [-webkit-touch-callout:none] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${lifted ? '' : 'transition-[transform,opacity] duration-[420ms] ease-[cubic-bezier(.32,.72,0,1)]'}`}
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

      {selected ? <AccountDetails key={selected.account.id} display={selected} /> : count === 0 ? (
        <Card><EmptyState icon={Wallet} title="No accounts yet" body="Add your banks, cards and cash to see what you have in each" action={{ label: 'Add an account', href: '/accounts/new' }} /></Card>
      ) : (
        <p className="mt-5 text-center text-xs text-subtle">{count > 1 ? 'Tap a card for details, or hold and drag to reorder' : 'Tap a card to see its details'}</p>
      )}
    </Screen>
  );
}
