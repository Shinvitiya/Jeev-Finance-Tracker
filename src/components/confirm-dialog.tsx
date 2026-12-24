'use client';

import { useEffect } from 'react';
import { useLeaving } from './use-leaving';

export interface ConfirmOptions {
  title: string;
  body?: string;
  confirmLabel: string;
  /** Styles the confirm button red, for deleting or removing something. */
  destructive?: boolean;
  onConfirm: () => void;
}

/**
 * An in-app replacement for `window.confirm`: a card over a dimmed page with a Cancel and a confirm button. Tapping outside it or
 * pressing Escape cancels. Call `confirm(...)` to open it and render `dialog` once anywhere in the component.
 */
export function useConfirm() {
  const { shown: options, leaving, open, close } = useLeaving<ConfirmOptions>(200);

  useEffect(() => {
    if (!options) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [options, close]);

  const dialog = options ? (
    <div data-overlay className={`fixed inset-0 z-50 flex touch-none items-end justify-center bg-black/60 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:items-center ${leaving ? 'pointer-events-none animate-[fade-out_.2s_ease-out_forwards]' : 'animate-[fade-in_.2s_ease-out]'}`} onClick={close}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby={options.body ? 'confirm-body' : undefined}
        onClick={event => event.stopPropagation()}
        className={`${leaving ? 'animate-[card-down_.2s_ease-in_forwards]' : 'animate-[card-up_.36s_cubic-bezier(.32,.72,0,1)]'} w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-[0_20px_60px_rgba(0,0,0,.6)]`}>
        <h2 id="confirm-title" className="text-base font-medium text-ink">{options.title}</h2>
        {options.body ? <p id="confirm-body" className="mt-1.5 text-sm leading-relaxed text-muted">{options.body}</p> : null}
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" autoFocus onClick={close} className="h-11 rounded-xl bg-surface-alt text-sm font-medium text-ink transition-transform active:scale-[.98]">Cancel</button>
          <button type="button" onClick={() => { const run = options.onConfirm; close(); run(); }}
            className={`h-11 rounded-xl text-sm font-medium transition-transform active:scale-[.98] ${options.destructive ? 'bg-expense text-white' : 'bg-ink text-background'}`}>
            {options.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { confirm: open, dialog };
}
