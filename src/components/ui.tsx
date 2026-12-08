import { ChevronLeft, ChevronRight, CreditCard } from 'lucide-react';
import Link from 'next/link';
import { formatMoney } from '@/core/money';
import type { AccountRow, CategoryRow, TransactionRow } from '@/core/types';
import { isTabRoot, pathOf } from '@/core/tabs';
import { MerchantLogo } from './logos';
import { TabLink } from './tab-history';

export function Screen({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-md flex-1 px-4 pb-32 pt-[max(1rem,calc(env(safe-area-inset-top)+0.75rem))]">{children}</main>;
}

/** Compact top bar: a small bold title on the left, round icon buttons on the right. */
export function Header({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <header className="mb-5 flex h-11 items-center justify-between gap-3">
      <h1 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h1>
      <div className="flex items-center gap-2">{right}</div>
    </header>
  );
}

export function IconButton({ label, onClick, children, disabled }: { label: string; onClick?: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled}
      className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink transition-colors hover:bg-line disabled:opacity-30">
      {children}
    </button>
  );
}

/** A flat panel. Kept subtle: Linear groups content with spacing and labels, not heavy boxes. */
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-xl border border-line bg-surface p-4 ${className}`}>{children}</section>;
}

/** Small grey group label, like Linear's "Favorites" / "Teams". */
export function SectionTitle({ title, action, href }: { title: string; action?: string; href?: string }) {
  return (
    <div className="mb-1.5 mt-6 flex items-center justify-between px-1">
      <h2 className="text-[12px] font-medium text-subtle">{title}</h2>
      {action && href ? (() => {
        const Anchor = isTabRoot(pathOf(href)) ? TabLink : Link;
        return <Anchor href={href} className="flex items-center text-[12px] font-medium text-muted hover:text-ink">{action}<ChevronRight size={13} /></Anchor>;
      })() : null}
    </div>
  );
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return (
    <div className="px-1 py-6">
      <p className="font-medium text-ink">{title}</p>
      <p className="mt-0.5 text-[13px] text-muted">{body}</p>
    </div>
  );
}

export function Money({ minor, currency = 'LKR', className = '' }: { minor: number; currency?: string; className?: string }) {
  return <span className={`font-mono tabular-nums ${className}`}>{formatMoney(minor, currency)}</span>;
}

export { BankLogo } from './logos';

export function accountSubtitle(account: AccountRow): string {
  const ending = account.card_last_four ?? account.last_four;
  return `${account.bank_name ?? 'Cash'}${ending ? ` · ${ending}` : ''}`;
}

/** Dense list row: icon, title over a muted subtitle, amount on the right. */
export function TransactionItem({ item, category, account, transferAccount }: { item: TransactionRow; category?: CategoryRow; account?: string; transferAccount?: string }) {
  const cardPayment = item.direction === 'transfer' && item.transfer_account_id;
  const positive = item.direction === 'income' || item.direction === 'refund';
  const subtitle = cardPayment ? `Card payment · ${account ?? 'Account'} → ${transferAccount ?? 'Card'}` : `${category?.name ?? 'Uncategorized'}${account ? ` · ${account}` : ''}`;
  return (
    <Link href={`/transaction/${item.id}`} className="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-alt active:bg-surface-alt">
      {cardPayment ? (
        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-expense/15"><CreditCard size={15} className="text-expense" /></span>
      ) : <MerchantLogo merchant={item.merchant} category={category} size={28} />}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-[14px] font-medium text-ink">
          {item.review_status === 'needs_review' ? <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-label="Needs review" /> : null}
          {item.merchant}
        </p>
        <p className="truncate text-[12px] text-muted">{subtitle}</p>
      </div>
      <Money minor={item.amount_minor} currency={item.currency} className={`text-[13px] font-medium ${positive ? 'text-income' : 'text-ink'}`} />
    </Link>
  );
}

/** Month title with previous/next arrows. Next is disabled once you reach the current month. */
export function MonthSwitcher({ month, onChange }: { month: Date; onChange: (month: Date) => void }) {
  const today = new Date();
  const canGoNext = month.getFullYear() * 12 + month.getMonth() < today.getFullYear() * 12 + today.getMonth();
  const label = new Intl.DateTimeFormat('en-LK', { month: 'long', year: 'numeric' }).format(month);
  const shift = (delta: number) => onChange(new Date(month.getFullYear(), month.getMonth() + delta, 1));
  return (
    <div className="flex items-center gap-1">
      <IconButton label="Previous month" onClick={() => shift(-1)}><ChevronLeft size={16} /></IconButton>
      <span className="min-w-28 text-center text-[13px] font-medium text-ink">{label}</span>
      <IconButton label="Next month" onClick={() => shift(1)} disabled={!canGoNext}><ChevronRight size={16} /></IconButton>
    </div>
  );
}
