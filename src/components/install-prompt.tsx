'use client';

import {
  BookOpen, ChevronLeft, ChevronRight, Copy, EllipsisVertical, History, Monitor, Plus, Search, Share, SquarePlus, Star, X,
} from 'lucide-react';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { detectInstallPlatform, shouldOfferInstall, type InstallPlatform } from '@/core/install-platform';
import { IPhoneFrame, Layer, PHONE_HEIGHT, StatusBar, TAP_DELAY, Tap } from './phone-parts';

const DISMISSED_KEY = 'jeev.install.dismissedAt';
const STEP_MS = 2600;

/** Chrome's install event; not in the DOM typings yet. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const STEPS: Record<InstallPlatform, string[]> = {
  ios: ['Tap Share in the toolbar', 'Choose Add to Home Screen', 'Tap Add', 'Jeev is on your home screen'],
  android: ['Tap the menu in Chrome', 'Choose Add to home screen', 'Tap Install', 'Jeev is on your home screen'],
};

/** The standard Web Install API (`navigator.install()`), shipping in Chromium. Safari has no install API at all yet. */
type NavigatorWithInstall = Navigator & { install?: () => Promise<unknown> };

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

/**
 * Bottom sheet that shows how to add Jeev to the home screen, on a phone mockup matching the visitor's OS. Shown in a
 * mobile browser tab only: never inside the installed app, never on desktop, and not again for a week after dismissal.
 */
export function InstallPrompt() {
  const [platform, setPlatform] = useState<InstallPlatform | null>(null);
  const [host, setHost] = useState('');
  const [closing, setClosing] = useState(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [webInstall, setWebInstall] = useState(false);

  useEffect(() => {
    const detected = detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints);
    const dismissedAt = Number(localStorage.getItem(DISMISSED_KEY)) || null;
    if (!shouldOfferInstall({ platform: detected, standalone: isStandalone(), dismissedAt, now: Date.now() })) return;
    // A beat after the app appears, so the sheet doesn't land on top of the first paint.
    const timer = setTimeout(() => {
      setHost(window.location.host);
      setWebInstall(typeof (navigator as NavigatorWithInstall).install === 'function');
      setPlatform(detected);
    }, 1200);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setPlatform(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const close = useCallback(() => {
    localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    setClosing(true);
    setTimeout(() => setPlatform(null), 280);
  }, []);

  useEffect(() => {
    if (!platform) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [platform, close]);

  if (!platform) return null;

  async function install() {
    if (installEvent) {
      await installEvent.prompt();
      const { outcome } = await installEvent.userChoice;
      setInstallEvent(null);
      if (outcome === 'accepted') setPlatform(null);
      return;
    }
    if (webInstall) {
      try {
        await (navigator as NavigatorWithInstall).install?.();
        setPlatform(null);
      } catch {
        // Cancelled in the browser's dialog: leave the sheet up so they can try again or choose Not now.
      }
      return;
    }
    close();
  }

  // Where the browser lets a page open its install dialog (Chrome's install event, or the standard navigator.install()),
  // one tap installs. Safari on iOS offers neither, so Share → Add to Home Screen is the only way and the steps stay.
  const canInstallDirectly = installEvent != null || webInstall;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center" role="dialog" aria-modal="true" aria-labelledby="install-title">
      <button
        type="button"
        aria-label="Not now"
        onClick={close}
        className={`absolute inset-0 bg-black/60 backdrop-blur-[2px] ${closing ? 'animate-[fade-out_.28s_ease_forwards]' : 'animate-[fade-in_.3s_ease]'}`}
      />
      <section
        className={`relative w-full max-w-md rounded-t-[28px] border-t border-line bg-surface px-5 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,.5)] ${closing ? 'animate-[sheet-down_.28s_ease-in_forwards]' : 'animate-[sheet-up_.55s_cubic-bezier(.32,.72,0,1)]'}`}
      >
        <div className="mx-auto h-1 w-9 rounded-full bg-line" />
        <header className="mt-4 flex items-center gap-3">
          <Image src="/icons/icon-192.png" alt="" width={40} height={40} unoptimized className="size-10 rounded-[10px]" />
          <div className="min-w-0 flex-1">
            <h2 id="install-title" className="text-[17px] font-semibold tracking-tight text-ink">Install Jeev</h2>
            <p className="text-[13px] text-muted">
              {canInstallDirectly ? 'Add it to your home screen in one tap' : 'Opens full screen and works offline'}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={close}
            className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-muted transition-colors hover:text-ink"
          >
            <X size={16} />
          </button>
        </header>

        {/* Remounted when the install event arrives, so it switches from the steps to the one-tap preview. */}
        <InstallWalkthrough key={canInstallDirectly ? 'direct' : 'steps'} platform={platform} host={host} direct={canInstallDirectly} />

        <div className="mt-5 flex flex-col gap-1">
          <button
            type="button"
            onClick={() => void install()}
            className="h-11 rounded-xl bg-ink text-[15px] font-medium text-background transition-transform active:scale-[.98]"
          >
            {canInstallDirectly ? 'Install now' : 'Got it'}
          </button>
          <button type="button" onClick={close} className="h-10 text-[14px] font-medium text-muted transition-colors hover:text-ink">
            Not now
          </button>
        </div>
      </section>
    </div>
  );
}

/**
 * The phone mockup playing the install steps on a loop, with the current step's caption and step dots underneath.
 * With `direct`, there are no steps to follow: it shows just the result, Jeev landing on the home screen.
 */
function InstallWalkthrough({ platform, host, direct }: { platform: InstallPlatform; host: string; direct: boolean }) {
  const steps = STEPS[platform];
  const [step, setStep] = useState(direct ? steps.length - 1 : 0);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    if (direct) return;
    const timer = setTimeout(() => setStep(current => (current + 1) % steps.length), STEP_MS);
    return () => clearTimeout(timer);
  }, [direct, step, steps.length]);

  // Shrink the phone on short screens so the whole sheet fits.
  useEffect(() => {
    const fit = () => setScale(Math.min(1, (window.innerHeight * 0.46) / PHONE_HEIGHT));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);


  const isTapStep = step < steps.length - 1;

  return (
    <div className="mt-5 rounded-2xl border border-line bg-background">
      <div className="flex justify-center overflow-hidden pt-5" style={{ height: PHONE_HEIGHT * scale + 20 }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: 'top center' }}>
          {/* Re-keyed every step so the buzz replays at the moment of the tap, like a haptic. */}
          <div key={step} className={isTapStep ? 'animate-[phone-buzz_.24s_ease-in-out_both]' : ''} style={{ animationDelay: TAP_DELAY }}>
            {platform === 'ios' ? <IPhoneMockup step={step} host={host} /> : <AndroidMockup step={step} host={host} />}
          </div>
        </div>
      </div>
      {direct ? null : <div className="flex items-center justify-between gap-3 border-t border-line px-4 py-3">
        <p className="flex min-w-0 items-center gap-2.5 text-[13px] font-medium text-ink" aria-live="polite">
          <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-alt font-mono text-[11px] text-muted">
            {step + 1}
          </span>
          <span key={step} className="truncate animate-[fade-up_.3s_ease]">{steps[step]}</span>
        </p>
        <div className="flex shrink-0 items-center gap-1">
          {steps.map((label, index) => (
            <button
              key={label}
              type="button"
              aria-label={`Step ${index + 1}: ${label}`}
              aria-current={index === step ? 'step' : undefined}
              onClick={() => setStep(index)}
              className="flex h-6 items-center px-0.5"
            >
              <span className={`block h-1 rounded-full transition-all duration-300 ${index === step ? 'w-4 bg-accent' : 'w-1.5 bg-line'}`} />
            </button>
          ))}
        </div>
      </div>}
    </div>
  );
}

/** Jeev's home screen in miniature, as the page behind the browser chrome. */
function MiniJeev() {
  const bars = [30, 22, 64, 86, 40, 26, 48];
  return (
    <div className="px-3 pt-1">
      <p className="text-[9px] font-semibold text-ink">Home</p>
      <p className="mt-2.5 text-[6.5px] text-muted">Spent</p>
      <p className="font-mono text-[14px] font-medium tracking-tight text-ink">LKR 30,519.00</p>
      <div className="mt-2 flex h-14 items-end gap-[3px]">
        {bars.map((height, index) => (
          <span key={index} className={`flex-1 rounded-[1.5px] ${index === bars.length - 1 ? 'bg-accent' : 'bg-surface-alt'}`} style={{ height: `${height}%` }} />
        ))}
        {Array.from({ length: 5 }, (_, index) => <span key={`f${index}`} className="h-[3%] flex-1 rounded-[1.5px] bg-surface-alt" />)}
      </div>
      <div className="mt-2.5 grid grid-cols-2 gap-1.5">
        {['Money in', 'Money out'].map(label => (
          <div key={label} className="rounded-md border border-line bg-surface p-1.5">
            <p className="text-[5.5px] text-muted">{label}</p>
            <div className="mt-1 h-1.5 w-12 rounded-full bg-surface-alt" />
          </div>
        ))}
      </div>
      <div className="mt-2 space-y-1.5 rounded-md border border-line bg-surface p-1.5">
        {[78, 64, 52].map(width => (
          <div key={width} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-[3px] bg-surface-alt" />
            <span className="h-1 rounded-full bg-surface-alt" style={{ width: `${width}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

const APP_TINTS = ['#2f3238', '#3a3427', '#26343a', '#352a33', '#2b3529', '#33302c', '#2a2e3a', '#3a2c2a', '#2c3333', '#30303a', '#3a3530'];

/** A home screen of muted placeholder apps, with Jeev springing into the next free slot. */
function HomeScreen({ show, rounded }: { show: boolean; rounded: string }) {
  return (
    <Layer show={show} from="fade" className="inset-0 z-[35] bg-[radial-gradient(120%_80%_at_50%_0%,#26272b,#0e0e10)]">
      <div className="grid grid-cols-4 gap-x-2.5 gap-y-3 px-4 pt-12">
        {APP_TINTS.map(color => (
          <span key={color} className="flex flex-col items-center gap-1">
            <span className={`size-8 ${rounded}`} style={{ background: color }} />
            <span className="h-[3px] w-5 rounded-full bg-white/15" />
          </span>
        ))}
        <span className="flex flex-col items-center gap-1">
          {show ? (
            <>
              <Image
                src="/icons/icon-192.png"
                alt=""
                width={32}
                height={32}
                unoptimized
                className={`size-8 animate-[icon-pop_.6s_cubic-bezier(.34,1.56,.64,1)_both] ${rounded}`}
                style={{ animationDelay: '250ms' }}
              />
              <span className="text-[6px] font-medium text-white animate-[fade-in_.3s_ease_both]" style={{ animationDelay: '500ms' }}>Jeev</span>
            </>
          ) : null}
        </span>
      </div>
    </Layer>
  );
}

/** iPhone with Dynamic Island, side buttons and Safari's bottom toolbar. */
function IPhoneMockup({ step, host }: { step: number; host: string }) {
  return (
    <IPhoneFrame>

          {/* Safari with Jeev open */}
          <div className="absolute inset-0 pt-8">
            <MiniJeev />
          </div>
          <div className="absolute inset-x-0 bottom-0 z-10 border-t border-white/5 bg-[#161618]/95 px-3 pb-4 pt-2 backdrop-blur">
            <div className="mx-auto flex h-6 items-center justify-center rounded-lg bg-white/10 text-[8px] text-white/80">{host || 'jeev.app'}</div>
            <div className="mt-2 flex items-center justify-between px-1 text-[#0a84ff]">
              <ChevronLeft size={13} />
              <ChevronRight size={13} className="opacity-40" />
              <span className="relative">
                <Share size={12} />
                {step === 0 ? <Tap className="left-1/2 top-1/2" /> : null}
              </span>
              <BookOpen size={12} />
              <Copy size={12} />
            </div>
          </div>

          {/* Share sheet */}
          <Layer show={step === 1} className="inset-x-0 bottom-0 z-20 rounded-t-[14px] bg-[#1c1c1e] px-2.5 pb-5 pt-2.5">
            <div className="flex items-center gap-2 px-1">
              <Image src="/icons/icon-192.png" alt="" width={22} height={22} unoptimized className="size-[22px] rounded-[5px]" />
              <div>
                <p className="text-[8px] font-semibold text-white">Jeev</p>
                <p className="text-[6.5px] text-white/50">{host || 'jeev.app'}</p>
              </div>
            </div>
            <div className="mt-2.5 overflow-hidden rounded-[9px] bg-[#2c2c2e]">
              {[
                { label: 'Copy', icon: Copy },
                { label: 'Add to Favourites', icon: Star },
                { label: 'Add to Home Screen', icon: SquarePlus, target: true },
                { label: 'Find on Page', icon: Search },
              ].map(({ label, icon: Icon, target }) => (
                <div
                  key={label}
                  className={`relative flex h-[22px] items-center justify-between border-b border-white/5 px-2.5 text-[7.5px] text-white last:border-0 ${target && step === 1 ? 'animate-[row-press_.5s_ease_both]' : ''}`}
                  style={target ? { animationDelay: TAP_DELAY } : undefined}
                >
                  {label}
                  <Icon size={10} className="text-white/80" />
                  {target && step === 1 ? <Tap className="left-[40%] top-1/2" /> : null}
                </div>
              ))}
            </div>
          </Layer>

          {/* Add to Home Screen */}
          <Layer show={step === 2} className="inset-x-0 bottom-0 top-6 z-30 rounded-t-[14px] bg-[#1c1c1e]">
            <div className="flex items-center justify-between px-3 py-2.5 text-[7.5px]">
              <span className="text-[#0a84ff]">Cancel</span>
              <span className="font-semibold text-white">Add to Home Screen</span>
              <span className="relative font-semibold text-[#0a84ff]">
                Add
                {step === 2 ? <Tap className="left-1/2 top-1/2" /> : null}
              </span>
            </div>
            <div className="mx-2.5 flex items-center gap-2.5 rounded-[9px] bg-[#2c2c2e] p-2.5">
              <Image src="/icons/icon-192.png" alt="" width={34} height={34} unoptimized className="size-[34px] rounded-[8px]" />
              <div className="flex-1">
                <p className="border-b border-white/10 pb-1 text-[8.5px] text-white">Jeev</p>
                <p className="pt-1 text-[6.5px] text-white/50">{host || 'jeev.app'}</p>
              </div>
            </div>
            <p className="px-4 pt-2 text-[6.5px] leading-snug text-white/50">An icon will be added to your Home Screen so you can quickly access this website.</p>
          </Layer>

          <HomeScreen show={step === 3} rounded="rounded-[8px]" />
    </IPhoneFrame>
  );
}

/** Android phone with a punch-hole camera, gesture bar and Chrome's top toolbar. */
function AndroidMockup({ step, host }: { step: number; host: string }) {
  return (
    <div className="relative h-[404px] w-[194px]">
      <span className="absolute -right-[2px] top-[86px] h-12 w-[3px] rounded-r bg-[#2a2a2d]" />
      <span className="absolute -right-[2px] top-[150px] h-7 w-[3px] rounded-r bg-[#2a2a2d]" />
      <div className="relative size-full rounded-[30px] bg-[#1b1b1e] p-[5px] shadow-[0_20px_50px_rgba(0,0,0,.6)] ring-1 ring-white/10">
        <div className="relative size-full overflow-hidden rounded-[25px] bg-background">
          <span className="absolute left-1/2 top-[8px] z-50 size-[9px] -translate-x-1/2 rounded-full bg-black ring-1 ring-white/5" />
          <StatusBar className="px-4 pt-[7px]" />

          {/* Chrome with Jeev open */}
          <div className="absolute inset-x-0 top-6 z-10 flex items-center gap-1.5 bg-[#1f1f22] px-2 py-1.5">
            <span className="flex h-6 flex-1 items-center rounded-full bg-white/10 px-2.5 text-[7.5px] text-white/80">{host || 'jeev.app'}</span>
            <span className="relative flex size-5 items-center justify-center text-white/80">
              <EllipsisVertical size={12} />
              {step === 0 ? <Tap className="left-1/2 top-1/2" /> : null}
            </span>
          </div>
          <div className="absolute inset-0 pt-[60px]">
            <MiniJeev />
          </div>

          {/* Chrome menu */}
          <Layer show={step === 1} from="top" className="right-1.5 top-8 z-20 w-[120px] origin-top-right rounded-[10px] bg-[#2b2b2f] py-1 shadow-[0_8px_24px_rgba(0,0,0,.5)]">
            {[
              { label: 'New tab', icon: Plus },
              { label: 'History', icon: History },
              { label: 'Bookmarks', icon: Star },
              { label: 'Add to home screen', icon: SquarePlus, target: true },
              { label: 'Desktop site', icon: Monitor },
            ].map(({ label, icon: Icon, target }) => (
              <div
                key={label}
                className={`relative flex h-[22px] items-center gap-2 px-2.5 text-[7.5px] text-white ${target && step === 1 ? 'animate-[row-press_.5s_ease_both]' : ''}`}
                style={target ? { animationDelay: TAP_DELAY } : undefined}
              >
                <Icon size={10} className="text-white/70" />
                {label}
                {target && step === 1 ? <Tap className="left-[45%] top-1/2" /> : null}
              </div>
            ))}
          </Layer>

          {/* Install dialog */}
          <Layer show={step === 2} from="fade" className="inset-0 z-30 flex items-center justify-center bg-black/50">
            <div className="w-[150px] rounded-[16px] bg-[#2b2b2f] p-3">
              <p className="text-[9px] font-medium text-white">Install app</p>
              <div className="mt-2.5 flex items-center gap-2">
                <Image src="/icons/icon-192.png" alt="" width={26} height={26} unoptimized className="size-[26px] rounded-full" />
                <div>
                  <p className="text-[8px] text-white">Jeev</p>
                  <p className="text-[6.5px] text-white/50">{host || 'jeev.app'}</p>
                </div>
              </div>
              <div className="mt-3 flex justify-end gap-3 text-[7.5px] font-medium text-[#a8c7fa]">
                <span>Cancel</span>
                <span className="relative">
                  Install
                  {step === 2 ? <Tap className="left-1/2 top-1/2" /> : null}
                </span>
              </div>
            </div>
          </Layer>

          <HomeScreen show={step === 3} rounded="rounded-full" />
          {/* Gesture bar */}
          <span className="absolute bottom-[5px] left-1/2 z-50 h-[3px] w-12 -translate-x-1/2 rounded-full bg-white/60" />
        </div>
      </div>
    </div>
  );
}
