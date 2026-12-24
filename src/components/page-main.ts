/*
 * Each page renders one <main> (see `Screen`), and the page gestures and transitions move it. Next.js keeps pages you've left
 * in the document, hidden, so they come back instantly. So there can be several <main> elements, and a page that slid away
 * keeps the position it slid to unless it's cleared.
 */

const COPY = '[data-page-copy], [data-page-preview]';

/** The <main> of the page on screen, skipping hidden ones kept from earlier pages and copies made for a transition. */
export function visibleMain(): HTMLElement | null {
  for (const main of document.querySelectorAll('main')) {
    if (main.getClientRects().length && !main.closest(COPY)) return main;
  }
  return null;
}

const MOVED = ['translate', 'opacity', 'background', 'border-radius', 'box-shadow'];

/** Puts every page back where it belongs, so one that slid away doesn't come back off screen. */
export function resetPagePositions() {
  for (const main of document.querySelectorAll('main')) {
    main.getAnimations().forEach(animation => animation.cancel());
    for (const property of MOVED) main.style.removeProperty(property);
  }
}

/** The <main> last seen at each address, the menu bar, and how far things inside pages were scrolled, for drawing copies of them. */
const pages = new Map<string, HTMLElement>();
let bar: HTMLElement | null = null;
const scrolledParts = new Map<Element, { left: number; top: number }>();

/** Remembers what is on screen at `path`. Called before anything can lead away from it, as a page can't be found once it's gone. */
export function notePage(path: string) {
  const main = visibleMain();
  if (main) pages.set(path, main);
  bar = document.querySelector<HTMLElement>('nav[data-tab-bar]:not([data-page-copy] *)') ?? bar;
  for (const [key, page] of pages) if (key !== path && !page.isConnected) pages.delete(key);
  for (const part of scrolledParts.keys()) if (!part.isConnected) scrolledParts.delete(part);
}

/** Remembers how far something inside a page is scrolled, like a row of chips: that is lost once the page is hidden. */
export function noteScrolledPart(part: Element) {
  if (!part.closest(COPY)) scrolledParts.set(part, { left: part.scrollLeft, top: part.scrollTop });
}

export function pageAt(path: string): HTMLElement | null {
  return pages.get(path) ?? null;
}

/**
 * A picture of a page made from its own elements, for moving while the real one is gone. Things over the page, like a dialog that
 * is just closing, are left out. Call `settle` once it is in the document.
 */
export function copyPage(main: HTMLElement): { copy: HTMLElement; settle: () => void } {
  const parts = [...scrolledParts].filter(([part, at]) => (at.left || at.top) && main.contains(part));
  parts.forEach(([part], i) => part.setAttribute('data-scrolled-part', String(i)));
  const copy = main.cloneNode(true) as HTMLElement;
  for (const property of ['display', ...MOVED]) copy.style.removeProperty(property);
  copy.querySelectorAll('[data-overlay]').forEach(overlay => overlay.remove());
  copy.querySelectorAll('img').forEach(image => { image.decoding = 'sync'; image.loading = 'eager'; });
  // What was typed or picked isn't part of an element's markup, so it isn't copied with it.
  const fields = 'input, textarea, select';
  const originals = main.querySelectorAll<HTMLInputElement>(fields);
  copy.querySelectorAll<HTMLInputElement>(fields).forEach((field, i) => {
    if (field.type === 'file' || !originals[i]) return;
    field.value = originals[i].value;
    field.checked = originals[i].checked;
  });
  parts.forEach(([part]) => part.removeAttribute('data-scrolled-part'));
  return {
    copy,
    settle: () => copy.querySelectorAll('[data-scrolled-part]').forEach(part => {
      const at = parts[Number(part.getAttribute('data-scrolled-part'))][1];
      part.scrollLeft = at.left;
      part.scrollTop = at.top;
    }),
  };
}

/** A copy of the menu bar when a form has taken it off the page, or null while the real one is there. */
export function copyBar(): HTMLElement | null {
  return bar && !bar.isConnected ? bar.cloneNode(true) as HTMLElement : null;
}

/** How many things on screen close when pulled down, like a form or an open Wallet card. Those have the pull before refreshing does. */
let pullClosers = 0;

/** Claims pulling down for as long as something is open. Returns the way to let go of it. */
export function claimPull(): () => void {
  pullClosers += 1;
  return () => { pullClosers -= 1; };
}

export function pullIsClaimed(): boolean {
  return pullClosers > 0;
}
