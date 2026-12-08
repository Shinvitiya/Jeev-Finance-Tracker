import { ChevronLeft } from 'lucide-react';

/** Shared pieces of the phone mockups used by the install guide and the Shortcut guide. */

export const PHONE_HEIGHT = 404;
/** The tap inside the mockup lands this far into each step; the ripple and the phone's buzz are timed to it. */
export const TAP_DELAY = '700ms';

/** A fingertip landing: a soft dot that presses in, with a ring spreading out from it. Replays whenever it remounts. */
export function Tap({ className }: { className: string }) {
  return (
    <span className={`pointer-events-none absolute z-40 size-7 -translate-x-1/2 -translate-y-1/2 ${className}`} aria-hidden>
      <span className="absolute inset-0 rounded-full bg-white/70 opacity-0 animate-[tap-dot_1.1s_ease-out_both]" style={{ animationDelay: TAP_DELAY }} />
      <span className="absolute inset-0 rounded-full border-2 border-white/60 opacity-0 animate-[tap-ring_.8s_ease-out_both]" style={{ animationDelay: TAP_DELAY }} />
    </span>
  );
}

/** Layer shown only on the given steps, fading and sliding between them. */
export function Layer({ show, from = 'bottom', className = '', children }: { show: boolean; from?: 'bottom' | 'top' | 'fade'; className?: string; children: React.ReactNode }) {
  const hidden = from === 'bottom' ? 'translate-y-full' : from === 'top' ? '-translate-y-2 scale-95' : 'scale-[1.04]';
  return (
    <div
      className={`absolute transition-all duration-500 ease-[cubic-bezier(.32,.72,0,1)] ${show ? 'translate-y-0 scale-100 opacity-100' : `pointer-events-none opacity-0 ${hidden}`} ${className}`}
    >
      {children}
    </div>
  );
}

/** Time on the left; signal and battery on the right. */
export function StatusBar({ className }: { className: string }) {
  return (
    <div className={`absolute inset-x-0 top-0 z-40 flex items-center justify-between text-[8px] font-semibold text-white ${className}`}>
      <span>9:41</span>
      <span className="flex items-center gap-[3px]">
        <span className="flex items-end gap-[1px]">
          {[3, 4.5, 6, 7.5].map(height => <span key={height} className="w-[1.5px] rounded-[0.5px] bg-white" style={{ height }} />)}
        </span>
        <span className="ml-0.5 h-[7px] w-[14px] rounded-[2.5px] border border-white/60 p-[1px]">
          <span className="block h-full w-3/4 rounded-[1px] bg-white" />
        </span>
      </span>
    </div>
  );
}

/** An iPhone with Dynamic Island, side buttons, status bar and home indicator. The screen's content goes inside. */
export function IPhoneFrame({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-[404px] w-[198px]">
      <span className="absolute -left-[2px] top-[78px] h-5 w-[3px] rounded-l bg-[#2a2a2d]" />
      <span className="absolute -left-[2px] top-[108px] h-9 w-[3px] rounded-l bg-[#2a2a2d]" />
      <span className="absolute -left-[2px] top-[150px] h-9 w-[3px] rounded-l bg-[#2a2a2d]" />
      <span className="absolute -right-[2px] top-[124px] h-14 w-[3px] rounded-r bg-[#2a2a2d]" />
      <div className="relative size-full rounded-[42px] bg-[#1d1d20] p-[6px] shadow-[0_20px_50px_rgba(0,0,0,.6)] ring-1 ring-white/10">
        <div className="relative size-full overflow-hidden rounded-[36px] bg-background">
          <span className="absolute left-1/2 top-[7px] z-50 h-[17px] w-[56px] -translate-x-1/2 rounded-full bg-black" />
          <StatusBar className="px-5 pt-[9px]" />
          {children}
          <span className="absolute bottom-[5px] left-1/2 z-50 h-[3px] w-16 -translate-x-1/2 rounded-full bg-white/70" />
        </div>
      </div>
    </div>
  );
}

/** The round glass back button iOS draws at the top left. */
export function BackButton() {
  return <span className="flex size-[17px] items-center justify-center rounded-full bg-white/10 text-white"><ChevronLeft size={10} /></span>;
}
