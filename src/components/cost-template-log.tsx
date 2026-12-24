'use client';

import { Check } from 'lucide-react';
import { useRef, useState } from 'react';
import { itemsTotal, parseItems } from '@/core/cost-templates';
import { formatMoney, formatMoneyInput, parseMoney } from '@/core/money';
import type { CostTemplateRow } from '@/core/types';
import { useFinance } from './finance-provider';
import { AccountChips, Label } from './form-parts';
import { MerchantLogo } from './logos';

/**
 * Logs a template: its expenses, each of which can be left out or have its amount changed for this time only, and one button
 * that adds them all to Activity.
 */
export function CostTemplateLog({ template, onLogged }: { template: CostTemplateRow; onLogged: () => void }) {
  const { accounts, categories, logCostTemplate } = useFinance();
  const usable = accounts.filter(a => !a.is_archived);
  const [lines, setLines] = useState(() => parseItems(template.items_json).map(item => ({ item, on: true, amount: formatMoneyInput(item.amount_minor) })));
  // The usual account may have been deleted since.
  const [accountId, setAccountId] = useState<string | null>(usable.some(a => a.id === template.account_id) ? template.account_id : null);
  const [error, setError] = useState<string | null>(null);
  // The sheet takes a moment to close; a second tap must not log it all again. A ref, as two quick taps can beat a render.
  const logged = useRef(false);

  const change = (index: number, next: Partial<(typeof lines)[number]>) => {
    setError(null);
    setLines(current => current.map((line, i) => (i === index ? { ...line, ...next } : line)));
  };
  const chosen = lines.filter(line => line.on).map(line => ({ ...line.item, amount_minor: parseMoney(line.amount) ?? 0 }));

  function log() {
    if (logged.current) return;
    if (!chosen.length) return setError('Pick at least one expense to log');
    if (chosen.some(item => item.amount_minor <= 0)) return setError('Enter an amount greater than zero');
    logged.current = true;
    logCostTemplate(chosen, { currency: template.currency, accountId });
    onLogged();
  }

  return (
    <>
      <ul className="mb-5 divide-y divide-line rounded-xl bg-surface px-3">
        {lines.map(({ item, on, amount }, index) => {
          const category = categories.find(c => c.id === item.category_id);
          return (
            <li key={index} className="flex items-center gap-3">
              <button type="button" role="checkbox" aria-checked={on} aria-label={`Log ${item.merchant}, ${formatMoney(item.amount_minor, template.currency)}`} onClick={() => change(index, { on: !on })} className="flex min-w-0 flex-1 items-center gap-3 py-3 text-left">
                <span aria-hidden className={`flex size-5 shrink-0 items-center justify-center rounded-full border ${on ? 'border-transparent bg-ink text-background' : 'border-subtle'}`}>{on ? <Check size={13} strokeWidth={2.5} /> : null}</span>
                <span className={`flex min-w-0 flex-1 items-center gap-3 ${on ? '' : 'opacity-45'}`}>
                  <MerchantLogo merchant={item.merchant} category={category} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] text-ink">{item.merchant}</span>
                    <span className="block truncate text-[12px] text-muted">{[category?.name ?? 'No category', item.note].filter(Boolean).join(' · ')}</span>
                  </span>
                </span>
              </button>
              <input inputMode="decimal" value={amount} disabled={!on} onChange={e => change(index, { amount: e.target.value })} aria-label={`Amount for ${item.merchant}`}
                className="w-24 shrink-0 rounded-lg bg-surface-alt px-2 py-1.5 text-right font-mono text-[14px] tabular-nums text-ink outline-none focus:ring-1 focus:ring-ink/30 disabled:opacity-45" />
            </li>
          );
        })}
      </ul>

      <Label>Paid from</Label>
      <div className="mb-5"><AccountChips accounts={usable} value={accountId} onChange={setAccountId} /></div>

      {error ? <p role="alert" className="mb-4 text-[13px] text-expense">{error}</p> : null}
      <button type="button" onClick={log} className="h-11 w-full rounded-lg bg-ink text-[14px] font-medium text-background transition-transform active:scale-[.98]">
        Log {chosen.length} expense{chosen.length === 1 ? '' : 's'} · {formatMoney(itemsTotal(chosen), template.currency)}
      </button>
    </>
  );
}
