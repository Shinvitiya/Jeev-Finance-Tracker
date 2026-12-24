'use client';

import { Minus, Plus, X } from 'lucide-react';
import { useId, useMemo } from 'react';
import { formatMoneyInput, parseMoney } from '@/core/money';
import { equalShare, type SplitInput } from '@/core/split';
import { Collapse } from './collapse';
import { useFinance } from './finance-provider';
import { SwitchRow } from './form-parts';
import { Money } from './ui';

const MAX_PEOPLE = 20;

/** Someone sharing the bill, with the amount as typed. It is only used when the bill isn't divided equally. */
export interface SplitLine { key: number; iou: string | null; name: string; amount: string }
export interface SplitDraft { on: boolean; equal: boolean; lines: SplitLine[] }

let lastKey = 0;
const newLine = (line: Partial<SplitLine> = {}): SplitLine => ({ iou: null, name: '', amount: '', ...line, key: ++lastKey });

/** The form's starting point: how the bill is split now, or a split that is off and ready with one person. */
export function splitDraft(split: SplitInput | null): SplitDraft {
  return split
    ? { on: true, equal: split.equal, lines: split.people.map(p => newLine({ iou: p.iou, name: p.name, amount: formatMoneyInput(p.minor) })) }
    : { on: false, equal: true, lines: [newLine()] };
}

/** What to save. An amount that can't be read becomes zero, which saving then asks about. */
export function readSplit(draft: SplitDraft, totalMinor: number): SplitInput | null {
  if (!draft.on) return null;
  const each = equalShare(totalMinor, draft.lines.length);
  return { equal: draft.equal, people: draft.lines.map(l => ({ iou: l.iou, name: l.name, minor: draft.equal ? each : parseMoney(l.amount) ?? 0 })) };
}

const field = 'min-w-0 rounded-lg border border-transparent bg-surface-alt px-3 py-2 text-sm text-ink outline-none placeholder:text-subtle focus:border-ink/30';
const step = 'flex size-9 items-center justify-center rounded-full bg-surface-alt text-ink transition-opacity disabled:opacity-40';

/** Shares an expense with other people. What each of them owes goes to To receive when the transaction is saved. */
export function SplitFields({ value, onChange, totalMinor }: { value: SplitDraft; onChange: (value: SplitDraft) => void; totalMinor: number }) {
  const { ious } = useFinance();
  const names = useMemo(() => [...new Set(ious.map(i => i.person))].sort((a, b) => a.localeCompare(b)), [ious]);
  const listId = useId();
  const { lines, equal } = value;
  const each = equalShare(totalMinor, lines.length);
  const own = totalMinor - (equal ? each * lines.length : lines.reduce((sum, l) => sum + (parseMoney(l.amount) ?? 0), 0));
  const setLines = (next: SplitLine[]) => onChange({ ...value, lines: next });
  const change = (key: number, part: Partial<SplitLine>) => setLines(lines.map(l => (l.key === key ? { ...l, ...part } : l)));

  function setEqual(on: boolean) {
    // Starts from the equal shares, so only the ones that differ need typing.
    onChange({ ...value, equal: on, lines: on || totalMinor <= 0 ? lines : lines.map(l => ({ ...l, amount: formatMoneyInput(each) })) });
  }

  return (
    // A flex column, because plain blocks would merge these margins and leave no gap below while the split is off.
    <div className="mb-7 flex flex-col">
      <div className="-mb-5">
        <SwitchRow checked={value.on} onChange={on => onChange({ ...value, on })} title="Split this bill" body="What the others owe you goes to To receive. Only your share counts as spending." />
      </div>
      <Collapse open={value.on}>
        <div className="mt-2 rounded-xl bg-surface p-3">
          <div className="flex items-center gap-3">
            <span className="min-w-0 flex-1">
              <span className="block text-sm text-ink">People who owe you</span>
              <span className="mt-0.5 block text-xs text-muted">Not counting you</span>
            </span>
            <button type="button" aria-label="One person fewer" disabled={lines.length <= 1} onClick={() => setLines(lines.slice(0, -1))} className={step}><Minus size={16} /></button>
            <span role="status" className="w-5 text-center text-sm font-medium tabular-nums">{lines.length}</span>
            <button type="button" aria-label="One person more" disabled={lines.length >= MAX_PEOPLE} onClick={() => setLines([...lines, newLine()])} className={step}><Plus size={16} /></button>
          </div>

          <button type="button" role="switch" aria-checked={equal} onClick={() => setEqual(!equal)} className="mt-3 flex w-full items-center gap-3 border-t border-line pt-3 text-left">
            <span className="min-w-0 flex-1 text-sm text-ink">Divide equally</span>
            <span aria-hidden className={`flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${equal ? 'bg-income' : 'bg-surface-alt'}`}>
              <span className={`size-5 rounded-full bg-white transition-transform ${equal ? 'translate-x-4' : ''}`} />
            </span>
          </button>

          <ul className="mt-3 space-y-2">
            {lines.map((line, i) => (
              <li key={line.key} className="flex items-center gap-2">
                <input value={line.name} onChange={e => change(line.key, { name: e.target.value })} list={listId} autoComplete="off" autoCapitalize="words"
                  placeholder={lines.length === 1 ? 'Name' : `Person ${i + 1}`} aria-label={`Name of person ${i + 1}`} className={`${field} flex-1`} />
                {equal ? <Money minor={Math.max(0, each)} className="shrink-0 text-sm text-ink" /> : (
                  <input inputMode="decimal" value={line.amount} onChange={e => change(line.key, { amount: e.target.value })} placeholder="0.00"
                    aria-label={`What ${line.name.trim() || `person ${i + 1}`} owes`} className={`${field} w-28 text-right tabular-nums`} />
                )}
                {lines.length > 1 ? <button type="button" aria-label={`Remove ${line.name.trim() || `person ${i + 1}`}`} onClick={() => setLines(lines.filter(l => l.key !== line.key))} className="-mr-1 flex h-9 w-7 shrink-0 items-center justify-center text-subtle hover:text-ink"><X size={15} /></button> : null}
              </li>
            ))}
          </ul>
          <datalist id={listId}>{names.map(name => <option key={name} value={name} />)}</datalist>

          <p className="mt-3 flex items-baseline justify-between gap-3 border-t border-line pt-3 text-sm">
            {own < 0
              ? <><span className="text-expense">More than the bill by</span><Money minor={-own} className="text-expense" /></>
              : <><span className="text-muted">Your share</span><Money minor={own} className="font-medium text-ink" /></>}
          </p>
        </div>
      </Collapse>
    </div>
  );
}
