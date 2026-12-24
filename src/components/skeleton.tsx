'use client';

import { usePathname } from 'next/navigation';
import { Suspense, useLayoutEffect, type CSSProperties, type ReactNode } from 'react';
import { isTabRoot } from '@/core/tabs';
import { Card, Screen } from './ui';

/*
 * What shows while a page's data is being read: the page's own shape in soft grey blocks, so nothing moves when it arrives.
 * The blocks breathe one after another down the page (`order`), and the real page then rises into their place.
 */

/** One grey block. `order` is its place in the wave; `onCard` is for blocks lying on a panel, which are a shade lighter. */
export function Bone({ className, order = 0, onCard = false }: { className: string; order?: number; onCard?: boolean }) {
  return <span aria-hidden className={`skeleton block ${className.includes('rounded-') ? '' : 'rounded-lg'} ${onCard ? 'bg-line' : 'bg-[#1f1f22]'} ${className}`} style={{ '--order': order } as CSSProperties} />;
}

/** List rows with a picture, a title over a note, and an amount. */
export function RowBones({ rows = 4, order = 0, onCard = false }: { rows?: number; order?: number; onCard?: boolean }) {
  // Uneven widths, as names and amounts are.
  const titles = ['w-28', 'w-20', 'w-36', 'w-24', 'w-32'];
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="flex h-14 items-center gap-3">
          <Bone onCard={onCard} order={order + i} className="size-8 shrink-0" />
          <span className="flex-1 space-y-1.5"><Bone onCard={onCard} order={order + i} className={`h-3.5 ${titles[i % titles.length]}`} /><Bone onCard={onCard} order={order + i} className="h-3 w-20" /></span>
          <Bone onCard={onCard} order={order + i} className={`h-3.5 ${i % 2 ? 'w-16' : 'w-20'}`} />
        </span>
      ))}
    </>
  );
}

function PanelBones({ rows, order }: { rows: number; order: number }) {
  return <Card className="px-4 py-1"><RowBones rows={rows} order={order} onCard /></Card>;
}

function TitleBones({ button = false, profile = false }: { button?: boolean; profile?: boolean }) {
  return <div className="mb-5 flex h-11 items-center gap-3">{profile ? <Bone className="size-9 rounded-full" /> : null}<Bone className="mr-auto h-6 w-28" />{button ? <Bone className="size-9 rounded-full" /> : null}</div>;
}

const SectionBone = ({ order }: { order: number }) => <Bone order={order} className="mb-3 mt-8 h-4 w-20" />;

function HomeBones() {
  return (
    <>
      <div className="mb-6 flex h-11 items-center gap-3"><Bone className="size-9 rounded-full" /><Bone className="mr-auto h-4 w-28" /><Bone className="h-4 w-24" /></div>
      <Bone order={1} className="h-5 w-40" />
      <Bone order={1} className="mt-3 h-14 w-56 rounded-xl" />
      <Bone order={2} className="mt-4 h-4 w-64" />
      <Bone order={3} className="mt-9 h-36 w-full rounded-2xl" />
      <SectionBone order={4} />
      <div className="grid grid-cols-2 gap-3"><Bone order={5} className="h-31 rounded-2xl" /><Bone order={5} className="h-31 rounded-2xl" /></div>
      <SectionBone order={6} />
      <WalletBones />
    </>
  );
}

function WalletBones() {
  return <div>{[6, 7, 8].map((order, i) => <Bone key={order} order={order} className={`h-25 rounded-2xl ring-2 ring-background ${i ? 'relative -mt-10' : ''}`} />)}</div>;
}

function InsightsBones() {
  return (
    <>
      <TitleBones profile />
      <div className="grid grid-cols-2 gap-3"><Bone order={1} className="h-27 rounded-2xl" /><Bone order={1} className="h-27 rounded-2xl" /></div>
      <SectionBone order={2} /><Bone order={3} className="h-64 rounded-2xl" />
      <SectionBone order={4} /><PanelBones rows={5} order={5} />
    </>
  );
}

function BudgetBones() {
  return (
    <>
      <TitleBones profile button />
      <Bone order={1} className="h-4 w-32" /><Bone order={1} className="mt-2 h-9 w-52" /><Bone order={2} className="mt-4 h-1.5 w-full rounded-full" />
      <SectionBone order={3} /><PanelBones rows={3} order={4} />
      <SectionBone order={6} /><PanelBones rows={3} order={7} />
    </>
  );
}

function ActivityBones() {
  return (
    <>
      <TitleBones profile />
      <Bone order={1} className="mb-3 h-10 w-full rounded-xl" />
      <div className="mb-5 flex gap-2 overflow-hidden">{['w-12', 'w-24', 'w-24', 'w-20'].map((width, i) => <Bone key={i} order={1} className={`h-8 shrink-0 rounded-xl ${width}`} />)}</div>
      <Bone order={2} className="mb-3 h-3 w-16" /><PanelBones rows={3} order={3} />
      <Bone order={5} className="mb-3 mt-5 h-3 w-20" /><PanelBones rows={4} order={6} />
    </>
  );
}

function SettingsBones() {
  return (
    <>
      <TitleBones button />
      <div className="mb-6 flex items-center gap-4"><Bone className="size-16 rounded-full" /><span className="space-y-2"><Bone className="h-4 w-32" /><Bone className="h-3 w-40" /></span></div>
      <Bone order={1} className="h-40 rounded-2xl" />
      <Bone order={2} className="mb-3 mt-10 h-5 w-24" />
      <Card className="py-1">
        {[0, 1, 2, 3, 4].map(i => <div key={i} className="flex h-13 items-center justify-between"><Bone onCard order={3 + i} className="h-3.5 w-24" /><Bone onCard order={3 + i} className="h-3.5 w-12" /></div>)}
      </Card>
    </>
  );
}

/** A sheet with fields to fill in: adding or editing something. */
export function FormSkeleton() {
  return (
    <Screen>
      <TitleBones button />
      {[0, 1, 2, 3, 4].map(i => <div key={i} className="mb-5"><Bone order={i} className="mb-2 h-3 w-20" /><Bone order={i} className="h-11 w-full rounded-xl" /></div>)}
    </Screen>
  );
}

/** A page with a headline amount over a list. */
export function DetailSkeleton() {
  return (
    <Screen>
      <TitleBones />
      <Bone order={1} className="h-4 w-14" /><Bone order={1} className="mt-2 h-9 w-48" /><Bone order={2} className="mt-3 h-3 w-32" />
      <SectionBone order={3} /><PanelBones rows={5} order={4} />
    </Screen>
  );
}

const TABS: Record<string, () => ReactNode> = {
  '/': HomeBones, '/activity': ActivityBones, '/budgets': BudgetBones, '/insights': InsightsBones, '/settings': SettingsBones,
  '/accounts': () => <><TitleBones button /><WalletBones /></>,
};

function PageBones() {
  const path = usePathname();
  // Signing in needs no data, and a grey page there would only get in the way.
  if (path === '/sign-in') return null;
  const Tab = TABS[path];
  if (Tab) return <Screen><Tab /></Screen>;
  return /\/new$|\/edit$|^\/(transaction|budgets|templates)\//.test(path) ? <FormSkeleton /> : <DetailSkeleton />;
}

function TabBarBones() {
  const path = usePathname();
  if (!isTabRoot(path) && path !== '/settings') return null;
  return (
    <div aria-hidden className="fixed inset-x-0 bottom-0 z-20 pb-[max(0.75rem,calc(env(safe-area-inset-bottom)-0.5rem))]">
      <div className="mx-auto max-w-md px-4">
        <span className="glass flex h-14 items-center justify-center rounded-full"><span className="size-12 rounded-full bg-surface-alt" /></span>
      </div>
    </div>
  );
}

/** The whole app before its data has been read. When it goes, the page that replaces it rises into place. */
export function AppSkeleton() {
  useLayoutEffect(() => () => {
    const root = document.documentElement;
    root.dataset.arriving = '';
    setTimeout(() => { delete root.dataset.arriving; }, 900);
  }, []);
  return (
    <div role="status" aria-label="Loading" className="flex flex-1 flex-col">
      <Suspense fallback={<DetailSkeleton />}><PageBones /><TabBarBones /></Suspense>
    </div>
  );
}
