'use client';

import {
  ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, CirclePlus, Clock, FolderPlus, LayoutGrid, MessageCircle, Pause, Play, Plus,
  Search, Share, Watch, Workflow,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { IPhoneFrame, Layer, PHONE_HEIGHT, TAP_DELAY, Tap } from './phone-parts';

const STEP_MS = 4600;
const SCALE = 1.12;

interface GuideStep { title: string; detail: string }

/** The steps, in order. The same wording is used for the captions under the phone and the written list. */
export const SHORTCUT_STEPS: GuideStep[] = [
  { title: 'Open Shortcuts, then Automation', detail: 'In the Shortcuts app, open Automation from the Library.' },
  { title: 'Tap the + button', detail: 'This starts a new automation.' },
  { title: 'Trigger on a message that contains LKR', detail: 'Choose When I receive a message, set Message contains to LKR, and set it to run immediately.' },
  { title: 'Add Get Contents of URL', detail: 'Tap Add Action, search for Get Contents of URL and choose it.' },
  { title: 'Point it at Jeev', detail: 'Paste the address from this page. Set Method to POST and Request Body to JSON, then add a text field named body whose value is the Message.' },
  { title: 'Add your token', detail: 'Under Headers, add Authorization with the value Bearer, a space, then your token.' },
  { title: 'Do it again for Rs.', detail: 'Make a second automation the same way with Message contains Rs., which catches credit alerts. New bank SMS then show up in Activity.' },
];

const BLUE = 'text-[#0a84ff]';
const CARD = 'rounded-[8px] bg-[#1c1c1e]';

/** A screen of the Shortcuts app, shown on one step. */
function Screen({ show, children }: { show: boolean; children: React.ReactNode }) {
  return <Layer show={show} from="fade" className="inset-0 z-20 bg-black px-2.5 pt-10">{children}</Layer>;
}

function GlassButton({ children }: { children: React.ReactNode }) {
  return <span className="relative flex size-[18px] items-center justify-center rounded-full bg-white/10 text-white">{children}</span>;
}

function Title({ children }: { children: React.ReactNode }) {
  return <p className="mt-2 text-[13px] font-bold tracking-tight text-white">{children}</p>;
}

/** The small blue pill iOS uses for a value you can change, such as LKR. */
function Token({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <span className={`rounded-[3px] bg-white/10 px-[3px] py-[0.5px] ${BLUE} ${className}`}>{children}</span>;
}

function LibraryScreen({ show }: { show: boolean }) {
  const rows: [string, string, React.ReactNode, boolean?][] = [
    ['All Shortcuts', '10', <LayoutGrid key="a" size={9} />],
    ['Share Sheet', '', <Share key="b" size={9} />],
    ['Apple Watch', '3', <Watch key="c" size={9} />],
    ['Gallery', '', <LayoutGrid key="d" size={9} />],
    ['Automation', '2', <Clock key="e" size={9} />, true],
  ];
  return (
    <Screen show={show}>
      <div className="flex justify-end gap-1.5"><span className="flex h-[18px] items-center rounded-full bg-white/10 px-2 text-[7px] text-white">Edit</span><GlassButton><FolderPlus size={9} /></GlassButton></div>
      <Title>Library</Title>
      <div className={`mt-2 overflow-hidden ${CARD}`}>
        {rows.map(([label, count, icon, target]) => (
          <div key={label} className={`relative flex h-[24px] items-center gap-2 border-b border-white/5 px-2 text-[8px] text-white last:border-0 ${target && show ? 'animate-[row-press_.5s_ease_both]' : ''}`} style={target ? { animationDelay: TAP_DELAY } : undefined}>
            <span className={BLUE}>{icon}</span>
            <span className="flex-1">{label}</span>
            <span className="text-white/40">{count}</span>
            <ChevronRight size={8} className="text-white/30" />
            {target && show ? <Tap className="left-[32%] top-1/2" /> : null}
          </div>
        ))}
      </div>
    </Screen>
  );
}

function AutomationRow({ rule, name, tint }: { rule: string; name: string; tint: string }) {
  return (
    <div className="border-b border-white/5 px-2 py-1.5 last:border-0">
      <div className="flex items-center gap-1">
        <span className="flex size-[11px] items-center justify-center rounded-full bg-[#34c759]"><MessageCircle size={6} className="text-white" /></span>
        <ArrowLeft size={7} className="rotate-180 text-white/40" />
        <span className="flex size-[11px] items-center justify-center rounded-[3px]" style={{ background: tint }}><Workflow size={6} className="text-white" /></span>
      </div>
      <div className="mt-1 flex items-center justify-between gap-2">
        <div>
          <p className="text-[7.5px] font-medium leading-tight text-white">{rule}</p>
          <p className="text-[6px] text-white/40">{name}</p>
        </div>
        <span className="flex h-[10px] w-[17px] shrink-0 items-center justify-end rounded-full bg-[#34c759] p-[1.5px]"><span className="size-[7px] rounded-full bg-white" /></span>
      </div>
    </div>
  );
}

/** The Automation list: empty on step 2 (with the + to tap), and with both automations on the last step. */
function AutomationScreen({ show, step }: { show: boolean; step: number }) {
  const done = step === 6;
  return (
    <Screen show={show}>
      <div className="flex justify-between"><GlassButton><ChevronLeft size={9} /></GlassButton></div>
      <Title>Automation</Title>
      {done ? (
        <>
          <p className="mt-1.5 text-[7.5px] font-semibold text-white/80">Personal</p>
          <div className={`mt-1 overflow-hidden ${CARD}`}>
            <AutomationRow rule="When I Get a Message Containing ‘LKR’" name="LKR Automation" tint="#e5c04b" />
            <div className="animate-[fade-up_.5s_ease_both]" style={{ animationDelay: '900ms' }}>
              <AutomationRow rule="When I Get a Message Containing ‘Rs.’" name="Rs Automation" tint="#f0a455" />
            </div>
          </div>
        </>
      ) : <p className="mt-6 text-center text-[7.5px] text-white/40">No automations yet</p>}
      <span className="absolute bottom-[26px] left-1/2 flex size-[26px] -translate-x-1/2 items-center justify-center rounded-full bg-white/10 text-white">
        <Plus size={13} />
        {step === 1 && show ? <Tap className="left-1/2 top-1/2" /> : null}
      </span>
    </Screen>
  );
}

function EditorHeader() {
  return (
    <div className="flex items-center gap-1.5">
      <GlassButton><ChevronLeft size={9} /></GlassButton>
      <span className="flex flex-1 items-center justify-center gap-1 text-[8px] font-semibold text-white">New Automation <ChevronDown size={7} className="text-white/50" /></span>
      <span className="size-[18px]" />
    </div>
  );
}

function TriggerCard({ typed }: { typed: boolean }) {
  return (
    <div className={`mt-2 ${CARD} p-2`}>
      <p className="flex items-center gap-1 text-[8px] text-white"><span className="flex size-[10px] items-center justify-center rounded-full bg-[#34c759]"><MessageCircle size={6} /></span>When I receive a message where</p>
      <p className="mt-1.5 border-t border-white/10 pt-1.5 text-[8px] text-white">
        <Token>Message</Token> contains{' '}
        {typed ? <Token className="animate-[fade-in_.4s_ease_both]">LKR</Token> : <Token>…</Token>}
      </p>
      <p className="mt-1.5 flex items-center gap-1 text-[7px] text-white/80"><Check size={8} className="text-[#34c759]" />Run Immediately</p>
    </div>
  );
}

function TriggerScreen({ show }: { show: boolean }) {
  return (
    <Screen show={show}>
      <EditorHeader />
      <TriggerCard typed={show} />
      <p className="mt-3 text-center text-[7px] text-white/40">Add actions from below to run when it happens.</p>
      <span className="absolute inset-x-2.5 bottom-6 flex h-[24px] items-center justify-end">
        <span className="relative flex h-[20px] items-center rounded-full bg-[#0a84ff] px-3 text-[7.5px] font-semibold text-white">
          Next
          {show ? <Tap className="left-1/2 top-1/2" /> : null}
        </span>
      </span>
    </Screen>
  );
}

function AddActionScreen({ show }: { show: boolean }) {
  return (
    <Screen show={show}>
      <EditorHeader />
      <TriggerCard typed />
      <div className="absolute inset-x-1.5 bottom-5 rounded-[12px] bg-[#1c1c1e] p-2 shadow-[0_-6px_20px_rgba(0,0,0,.6)]">
        <div className="flex h-[18px] items-center gap-1 rounded-full bg-white/10 px-2 text-[7px] text-white"><Search size={8} className="text-white/60" />Get Contents of URL</div>
        <div className="relative mt-1.5 flex items-center gap-1.5 rounded-[7px] bg-white/10 px-2 py-1.5 text-[7.5px] text-white animate-[row-press_.5s_ease_both]" style={{ animationDelay: TAP_DELAY }}>
          <span className="flex size-[12px] items-center justify-center rounded-[3px] bg-[#8e8e93]"><Workflow size={7} /></span>
          Get Contents of URL
          {show ? <Tap className="left-[45%] top-1/2" /> : null}
        </div>
      </div>
    </Screen>
  );
}

function ActionRow({ label, children, focus }: { label: string; children: React.ReactNode; focus?: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-2 border-b border-white/10 px-2 py-1.5 text-[7.5px] last:border-0 ${focus ? 'bg-[#0a84ff]/10' : ''}`}>
      <span className="text-white">{label}</span>
      <span className={`min-w-0 truncate text-right ${BLUE}`}>{children}</span>
    </div>
  );
}

function ActionScreen({ show, host, mode }: { show: boolean; host: string; mode: 'body' | 'headers' }) {
  return (
    <Screen show={show}>
      <EditorHeader />
      <div className={`mt-2 ${CARD}`}>
        <p className="flex items-center gap-1 border-b border-white/10 px-2 py-1.5 text-[8px] font-medium text-white"><span className="flex size-[11px] items-center justify-center rounded-[3px] bg-[#8e8e93]"><Workflow size={6} /></span>Get Contents of URL</p>
        <ActionRow label="URL" focus={mode === 'body'}>{host || 'jeev.app'}/api/sms/ingest</ActionRow>
        <ActionRow label="Method" focus={mode === 'body'}>POST</ActionRow>
        {mode === 'headers' ? (
          <>
            <ActionRow label="Headers" focus>1</ActionRow>
            <ActionRow label="Authorization" focus>Bearer jv_••••••</ActionRow>
          </>
        ) : null}
        <ActionRow label="Request Body" focus={mode === 'body'}>JSON</ActionRow>
        {mode === 'body' ? (
          <div className="flex items-center justify-between gap-2 bg-[#0a84ff]/10 px-2 py-1.5 text-[7.5px]">
            <span className="text-white">body</span>
            <Token>Message</Token>
          </div>
        ) : null}
        <div className="relative flex items-center gap-1 px-2 py-1.5 text-[7.5px] text-[#0a84ff]">
          <CirclePlus size={8} />{mode === 'body' ? 'Add new field' : 'Add new header'}
          {show ? <Tap className="left-[30%] top-1/2" /> : null}
        </div>
      </div>
    </Screen>
  );
}

function ShortcutPhone({ step, host }: { step: number; host: string }) {
  return (
    <IPhoneFrame>
      <LibraryScreen show={step === 0} />
      <AutomationScreen show={step === 1 || step === 6} step={step} />
      <TriggerScreen show={step === 2} />
      <AddActionScreen show={step === 3} />
      <ActionScreen show={step === 4} host={host} mode="body" />
      <ActionScreen show={step === 5} host={host} mode="headers" />
    </IPhoneFrame>
  );
}

/**
 * A phone playing the Shortcuts steps on a loop, with the current step's caption under it. It plays on its own until the person
 * pauses it or picks a step, so they can read at their own pace. `host` is the address shown in the mockup's URL field.
 */
export function ShortcutGuide({ host }: { host: string }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(true);
  const last = SHORTCUT_STEPS.length - 1;

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => setStep(current => (current >= last ? 0 : current + 1)), STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, step, last]);

  const go = (next: number) => { setPlaying(false); setStep(Math.min(last, Math.max(0, next))); };
  const current = SHORTCUT_STEPS[step];
  const tapStep = step < last;

  return (
    <div className="rounded-2xl border border-line bg-background">
      <div className="flex justify-center overflow-hidden pt-5" style={{ height: PHONE_HEIGHT * SCALE + 28 }}>
        <div style={{ transform: `scale(${SCALE})`, transformOrigin: 'top center' }}>
          {/* Re-keyed every step so the buzz replays at the moment of the tap, like a haptic. */}
          <div key={step} className={tapStep ? 'animate-[phone-buzz_.24s_ease-in-out_both]' : ''} style={{ animationDelay: TAP_DELAY }}>
            <ShortcutPhone step={step} host={host} />
          </div>
        </div>
      </div>
      <div className="border-t border-line px-4 py-3">
        <div className="flex items-start gap-2.5" aria-live="polite">
          <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-alt font-mono text-[11px] text-muted">{step + 1}</span>
          <div key={step} className="min-w-0 animate-[fade-up_.3s_ease]">
            <p className="text-[14px] font-medium text-ink">{current.title}</p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-muted">{current.detail}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-center gap-1">
            {SHORTCUT_STEPS.map((item, index) => (
              <button key={item.title} type="button" aria-label={`Step ${index + 1}: ${item.title}`} aria-current={index === step ? 'step' : undefined} onClick={() => go(index)} className="flex h-6 items-center px-0.5">
                <span className={`block h-1 rounded-full transition-all duration-300 ${index === step ? 'w-4 bg-accent' : 'w-1.5 bg-line'}`} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" aria-label="Previous step" disabled={step === 0} onClick={() => go(step - 1)} className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-muted disabled:opacity-40"><ChevronLeft size={16} /></button>
            <button type="button" aria-label={playing ? 'Pause' : 'Play'} onClick={() => setPlaying(p => !p)} className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-ink">
              {playing ? <Pause size={14} /> : <Play size={14} />}
            </button>
            <button type="button" aria-label="Next step" disabled={step === last} onClick={() => go(step + 1)} className="flex size-8 items-center justify-center rounded-full bg-surface-alt text-muted disabled:opacity-40"><ChevronRight size={16} /></button>
          </div>
        </div>
      </div>
    </div>
  );
}
