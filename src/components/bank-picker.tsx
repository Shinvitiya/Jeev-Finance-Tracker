'use client';

import { Building2, Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { BANKS } from '@/core/bank-names';
import { OTHER_BANK } from '@/core/new-account';
import { BankLogo } from './logos';

export { OTHER_BANK };

const OPTIONS: { value: string; label: string }[] = [...BANKS.map(bank => ({ value: bank.name, label: bank.name })), { value: OTHER_BANK, label: 'Other bank' }];

function OtherMark() {
  return <span className="flex size-[22px] shrink-0 items-center justify-center rounded-md bg-surface-alt text-muted"><Building2 size={14} /></span>;
}

/**
 * Bank dropdown drawn by the app instead of the system picker, so each bank shows its logo. A list box: arrow keys
 * move between banks, Enter or a tap picks one, and Escape or a tap outside closes it.
 */
export function BankPicker({ id, value, onChange }: { id?: string; value: string; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();
  const selected = OPTIONS.find(option => option.value === value);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    // Start on the chosen bank, or the first one, so arrow keys work straight away.
    const items = listRef.current?.querySelectorAll<HTMLElement>('[role="option"]');
    const start = items?.[Math.max(0, OPTIONS.findIndex(option => option.value === value))];
    start?.focus({ preventScroll: true });
    start?.scrollIntoView({ block: 'nearest' });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open, value]);

  function close(refocus: boolean) {
    setOpen(false);
    if (refocus) buttonRef.current?.focus();
  }

  function pick(next: string) {
    onChange(next);
    close(true);
  }

  function onListKeyDown(event: React.KeyboardEvent) {
    const items = [...(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])];
    const index = items.indexOf(document.activeElement as HTMLElement);
    const move = (to: number) => { event.preventDefault(); items[Math.max(0, Math.min(items.length - 1, to))]?.focus(); };
    if (event.key === 'ArrowDown') move(index + 1);
    else if (event.key === 'ArrowUp') move(index - 1);
    else if (event.key === 'Home') move(0);
    else if (event.key === 'End') move(items.length - 1);
    else if (event.key === 'Escape') { event.preventDefault(); close(true); }
    else if (event.key === 'Tab') close(false);
  }

  return (
    <div ref={rootRef} className="relative mb-5">
      <button ref={buttonRef} id={id} type="button" aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(o => !o)}
        className={`flex h-11 w-full items-center gap-2.5 rounded-lg border bg-surface px-3 text-left text-[14px] outline-none transition-colors ${open ? 'border-accent' : 'border-line focus-visible:border-accent'}`}>
        {selected && selected.value !== OTHER_BANK ? <BankLogo bankName={selected.value} size={22} /> : <OtherMark />}
        <span className={`flex-1 truncate ${selected ? 'text-ink' : 'text-subtle'}`}>{selected?.label ?? 'Choose a bank'}</span>
        <ChevronDown size={16} className={`text-muted transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open ? (
        <ul ref={listRef} id={listId} role="listbox" aria-label="Bank" onKeyDown={onListKeyDown}
          className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-[min(340px,50vh)] animate-[fade-up_.15s_ease-out] overflow-y-auto overscroll-contain rounded-xl border border-line bg-surface p-1 shadow-[0_16px_40px_rgba(0,0,0,.55)]">
          {OPTIONS.map(option => {
            const isSelected = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={isSelected} tabIndex={-1}
                onClick={() => pick(option.value)}
                onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); pick(option.value); } }}
                className="flex h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2.5 text-[14px] text-ink outline-none hover:bg-surface-alt focus:bg-surface-alt">
                {option.value === OTHER_BANK ? <OtherMark /> : <BankLogo bankName={option.value} size={22} />}
                <span className="flex-1 truncate">{option.label}</span>
                {isSelected ? <Check size={16} className="text-accent" /> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
