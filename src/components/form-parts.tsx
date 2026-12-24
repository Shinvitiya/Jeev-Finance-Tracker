'use client';

import { X } from 'lucide-react';
import type { AccountRow } from '@/core/types';

export const inputClass = 'mb-5 w-full rounded-xl border border-transparent bg-surface px-3 py-2.5 text-sm text-ink outline-none placeholder:text-subtle focus:border-ink/30';

export function Label({ children, htmlFor }: { children: React.ReactNode; htmlFor?: string }) {
  return <label htmlFor={htmlFor} className="mb-1.5 block px-0.5 text-xs text-muted">{children}</label>;
}

/** A line of help under a field. */
export function Hint({ children }: { children: React.ReactNode }) {
  return <p className="-mt-3 mb-5 px-0.5 text-xs leading-relaxed text-muted">{children}</p>;
}

export function Chip({ selected, onClick, children }: { selected: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={selected}
      className={`flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 text-sm transition-colors ${selected ? 'border-transparent bg-ink text-background' : 'border-transparent bg-surface text-muted hover:text-ink'}`}>
      {children}
    </button>
  );
}

/** The account choices as chips, with a "No account" first. */
export function AccountChips({ accounts, value, onChange, none = 'No account' }: { accounts: AccountRow[]; value: string | null; onChange: (id: string | null) => void; none?: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      <Chip selected={value == null} onClick={() => onChange(null)}>{none}</Chip>
      {accounts.map(a => <Chip key={a.id} selected={value === a.id} onClick={() => onChange(a.id)}>{a.name}</Chip>)}
    </div>
  );
}

/** An on/off row with a title and a line saying what it does. */
export function SwitchRow({ checked, onChange, title, body }: { checked: boolean; onChange: (checked: boolean) => void; title: string; body: string }) {
  return (
    <button type="button" role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className="mb-5 flex w-full items-start gap-3 rounded-xl border border-transparent bg-surface px-3 py-2.5 text-left">
      <span className="min-w-0 flex-1">
        <span className="block text-sm text-ink">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-muted">{body}</span>
      </span>
      <span aria-hidden className={`mt-0.5 flex h-6 w-10 shrink-0 items-center rounded-full p-0.5 transition-colors ${checked ? 'bg-income' : 'bg-surface-alt'}`}>
        <span className={`size-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  );
}

/** The top of a full-screen sheet: the grab handle, the title and a close button, with room for one more button before it. */
export function SheetHeader({ title, onClose, action }: { title: string; onClose: () => void; action?: React.ReactNode }) {
  return (
    <>
      <div aria-hidden className="mx-auto -mt-1 mb-2 h-[5px] w-9 rounded-full bg-subtle/50" />
      <header className="mb-5 flex h-11 items-center justify-between gap-3">
        <h1 className="min-w-0 flex-1 truncate text-base font-medium">{title}</h1>
        {action}
        <button type="button" onClick={onClose} aria-label="Close" className="flex size-9 shrink-0 items-center justify-center rounded-full bg-surface-alt hover:bg-line"><X size={18} /></button>
      </header>
    </>
  );
}
