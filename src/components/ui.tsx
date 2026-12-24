import { ChevronRight, CreditCard, X, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { isArrival } from '@/core/ious';
import { ownShare, splitOf } from '@/core/split';
import { moneyParts } from '@/core/money';
import type { CategoryRow, TransactionRow } from '@/core/types';
import { isTabRoot, pathOf } from '@/core/tabs';
import { ProfileButton } from './profile';
import { Figure, figureEms } from './figure';
import { MerchantLogo } from './logos';
import { TabLink } from './tab-history';

export function Screen({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto w-full max-w-md flex-1 px-4 pb-32 pt-[max(1rem,calc(env(safe-area-inset-top)+0.75rem))]">{children}</main>;
}

/** Compact top bar: a small bold title on the left, round icon buttons on the right. The main pages start with the person's picture. */
export function Header({ title, right, profile = false }: { title: string; right?: React.ReactNode; profile?: boolean }) {
  return (
    <header className="mb-5 flex h-11 items-center justify-between gap-3">
      {profile ? <ProfileButton /> : null}
      <h1 className="min-w-0 flex-1 truncate text-xl font-medium text-ink">{title}</h1>
      <div className="flex shrink-0 items-center gap-2">{right}</div>
    </header>
  );
}

export function IconButton({ label, onClick, children, disabled }: { label: string; onClick?: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} disabled={disabled}
      className="flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink transition-colors hover:bg-line disabled:opacity-30">
      {children}
    </button>
  );
}

/** A flat panel. Kept subtle: Linear groups content with spacing and labels, not heavy boxes. */
export function Card({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-surface p-5 ${className}`}>{children}</section>;
}

/** Says what a page is narrowed down to, with the way back to how it normally opens. Shown only while it is. */
export function FilterNote({ showing, onClear, label = 'Clear filters' }: { showing: string; onClear: () => void; label?: string }) {
  return (
    <div className="mb-4 flex h-9 animate-[fade-up_.2s_ease-out] items-center justify-between gap-3 pl-1">
      <p className="min-w-0 truncate text-sm text-muted" role="status">Showing <span className="text-ink">{showing}</span></p>
      <button type="button" onClick={onClear} className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-surface-alt px-3 text-sm font-medium text-ink transition-transform active:scale-[.98]"><X size={14} />{label}</button>
    </div>
  );
}

/** The name of a group on the page, with a link to all of it. */
export function SectionTitle({ title, action, href }: { title: string; action?: React.ReactNode; href?: string }) {
  return (
    <div className="mb-2 mt-8 flex items-center justify-between">
      <h2 className="text-sm font-medium text-ink">{title}</h2>
      {action && href ? (() => {
        const Anchor = isTabRoot(pathOf(href)) ? TabLink : Link;
        return <Anchor href={href} className="flex items-center gap-0.5 text-xs text-muted hover:text-ink">{action}<ChevronRight size={13} /></Anchor>;
      })() : null}
    </div>
  );
}

/** What a list says before it has anything in it: what will show up here, and the way to add the first one. */
export function EmptyState({ title, body, icon: Icon, action }: { title: string; body: string; icon?: LucideIcon; action?: { label: string } & ({ href: string } | { onClick: () => void }) }) {
  const button = 'mt-4 inline-flex h-9 items-center rounded-xl bg-ink px-4 text-sm font-medium text-background transition-transform active:scale-[.98]';
  return (
    <div className="px-1 py-6">
      {Icon ? <span className="mb-4 flex size-11 items-center justify-center rounded-xl bg-surface-alt text-muted"><Icon size={20} aria-hidden /></span> : null}
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="mt-0.5 max-w-[19rem] text-pretty text-sm text-muted">{body}</p>
      {!action ? null : 'href' in action ? <Link href={action.href} className={button}>{action.label}</Link> : <button type="button" onClick={action.onClick} className={button}>{action.label}</button>}
    </div>
  );
}

/** An amount in running text or a list, with its currency and cents quieter than the figure. */
export function Money({ minor, currency = 'LKR', className = '', round = false }: {
  minor: number; currency?: string; className?: string;
  /** Just the figure in whole units, for a sentence or caption where the currency is already clear. */
  round?: boolean;
}) {
  if (round) return <span className={`whitespace-nowrap tabular-nums ${className}`}>{moneyParts(Math.round(minor / 100) * 100, currency).whole}</span>;
  const parts = moneyParts(minor, currency);
  return (
    <span className={`whitespace-nowrap tabular-nums ${className}`}>
      {parts.sign}<span className="text-[clamp(11px,.42em,16px)] opacity-65">{parts.currency}</span>{'\u00a0'}{parts.whole}<span className="opacity-65">{parts.cents}</span>
    </span>
  );
}

export interface Stat { label: string; minor: number; currency?: string; className?: string; note?: React.ReactNode }

/** Two amounts side by side, at one size. The currency sits by the label, which leaves the card's whole width to the figure. */
export function StatPair({ stats }: { stats: [Stat, Stat] }) {
  const ems = Math.max(...stats.map(stat => figureEms(stat.minor, stat.currency)));
  return (
    <div className="grid grid-cols-2 gap-3">
      {stats.map(stat => (
        <Card key={stat.label} className="flex min-w-0 flex-col">
          <p className="flex items-baseline justify-between gap-2 text-xs text-muted">
            <span className="min-w-0 truncate">{stat.label}</span>
            <span className="text-subtle">{stat.currency ?? 'LKR'}</span>
          </p>
          {/* The same line height whatever the size, so the cards don't change height between months. */}
          <Figure minor={stat.minor} currency={stat.currency} showCurrency={false} size={20} ems={ems} className={`mt-2 leading-7 ${stat.className ?? 'text-ink'}`} />
          {stat.note}
        </Card>
      ))}
    </div>
  );
}

export { BankLogo } from './logos';

/** Dense list row: icon, title over a muted subtitle, amount on the right. */
export function TransactionItem({ item, category, account, transferAccount }: { item: TransactionRow; category?: CategoryRow; account?: string; transferAccount?: string }) {
  // Money that arrived in an account without leaving another, like a friend paying you back.
  const arrived = isArrival(item);
  const cardPayment = !arrived && item.direction === 'transfer' && item.transfer_account_id;
  const positive = arrived || item.direction === 'income' || item.direction === 'refund';
  const subtitle = arrived ? `Paid back · ${transferAccount ?? 'Account'}` : cardPayment ? `Card payment · ${account ?? 'Account'} → ${transferAccount ?? 'Card'}` : `${category?.name ?? 'Uncategorized'}${account ? ` · ${account}` : ''}`;
  return (
    <Link href={`/transaction/${item.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface-alt active:bg-surface-alt">
      {cardPayment ? (
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-surface-alt"><CreditCard size={16} className="text-muted" /></span>
      ) : <MerchantLogo merchant={item.merchant} category={category} size={32} />}
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 truncate text-sm font-medium text-ink">
          {item.review_status === 'needs_review' ? <span className="size-1.5 shrink-0 rounded-full bg-accent" aria-label="Needs review" /> : null}
          {item.merchant}
        </p>
        <p className="truncate text-xs text-muted">{subtitle}</p>
      </div>
      <span className="shrink-0 text-right">
        <Money minor={item.amount_minor} currency={item.currency} className={`text-sm font-medium ${positive ? 'text-income' : 'text-ink'}`} />
        {splitOf(item) ? <span className="block text-xs text-subtle">Yours <Money minor={ownShare(item)} currency={item.currency} /></span> : null}
      </span>
    </Link>
  );
}
