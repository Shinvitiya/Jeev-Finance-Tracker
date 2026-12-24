import { ArrowDown, ArrowRight, ChevronRight } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import type { CategoryRow } from '@/core/types';
import { CategoryIcon } from './category-icon';
import { Card, Money } from './ui';

/**
 * A named group of settings, in one panel. The sizes step down so each level is plain at a glance: the page's title (20px), this
 * title (16px), the line under it and the rows (14px), then notes (12px).
 */
export function SettingsSection({ title, body, children }: { title: string; body?: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-base font-medium text-ink">{title}</h2>
      {body ? <p className="mt-0.5 text-pretty text-sm text-muted">{body}</p> : null}
      <Card className="mt-3 py-1">{children}</Card>
    </section>
  );
}

/** A line of a settings menu: its name, and what it currently holds rather than a description of it. */
export function MenuRow({ title, value, href }: { title: string; value?: ReactNode; href: string }) {
  return (
    <Link href={href} className="flex min-h-13 items-center gap-3 border-b border-line text-sm transition-opacity last:border-0 active:opacity-60">
      <span className="flex-1">{title}</span>
      {value ? <span className="text-muted">{value}</span> : null}
      <ChevronRight size={16} className="text-subtle" aria-hidden />
    </Link>
  );
}

/** What automatic tracking does, shown rather than told: a bank's message, and the transaction it turns into. */
export function MessageDemo({ category }: { category?: CategoryRow }) {
  return (
    <div aria-hidden className="border-b border-line pb-5 pt-4">
      <p className="w-[86%] animate-[fade-up_.4s_.1s_backwards] rounded-2xl rounded-bl-[5px] bg-surface-alt px-4 py-3 text-sm leading-snug text-muted">
        Purchase of LKR 4,320.50 at CARGILLS FOOD CITY COL 03 on your card ending 4821
      </p>
      <ArrowDown size={16} className="my-2.5 ml-5 animate-[fade-in_.4s_.45s_backwards] text-subtle" />
      <div className="flex animate-[fade-up_.4s_.6s_backwards] items-center gap-3 rounded-xl border border-line px-4 py-3">
        <CategoryIcon category={category} size={32} />
        <span className="min-w-0 flex-1"><span className="block text-sm font-medium">Cargills Food City</span><span className="block text-xs text-muted">Groceries</span></span>
        <Money minor={432_050} className="text-sm font-medium" />
      </div>
    </div>
  );
}

/** What tidying does: the names banks send, and what they become. */
export function TidyDemo() {
  return (
    <ul aria-hidden className="space-y-2.5 text-sm">
      {[['UBER *TRIP HELP.UBE', 'Uber'], ['KEELLS SUPER-0231 LK', 'Keells'], ['PIZZAHUT DEHIWALA 2', 'Pizza Hut']].map(([raw, tidy], i) => (
        <li key={raw} className="flex animate-[fade-up_.4s_backwards] items-center gap-3" style={{ animationDelay: `${0.1 + i * 0.09}s` }}>
          <span className="min-w-0 flex-1 truncate text-subtle">{raw}</span><ArrowRight size={14} className="shrink-0 text-subtle" /><span className="w-20 font-medium">{tidy}</span>
        </li>
      ))}
    </ul>
  );
}

export function Switch({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${on ? 'bg-income' : 'bg-surface-alt'}`}>
      <span className={`size-5 rounded-full bg-white transition-transform ${on ? 'translate-x-4' : ''}`} />
    </span>
  );
}
