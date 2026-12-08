/*
 * Each page renders one <main> (see `Screen`), and the page gestures (tab swipe, swipe-to-close) move it. Next.js keeps
 * pages you've left in the document, hidden, so they come back instantly. So there can be several <main> elements, and
 * a page that slid away keeps the position it slid to unless it's cleared.
 */

/** The <main> of the page on screen, skipping hidden ones kept from earlier pages and the copy in a page preview. */
export function visibleMain(): HTMLElement | null {
  for (const main of document.querySelectorAll('main')) {
    if (main.getClientRects().length && !main.closest('[data-page-preview]')) return main;
  }
  return null;
}

/** Puts every page back where it belongs, so one that slid away doesn't come back off screen. */
export function resetPagePositions() {
  for (const main of document.querySelectorAll('main')) {
    main.getAnimations().forEach(animation => animation.cancel());
    for (const property of ['translate', 'background', 'border-radius', 'box-shadow']) main.style.removeProperty(property);
  }
}
