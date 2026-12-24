/*
 * Whether the page is changing because the browser went back. Next changes the page inside its own `popstate` listener, and listeners
 * run in the order they were added, so this has to be listening first: `src/instrumentation-client.ts` starts it before the app does.
 */
let popped: 'moved' | 'unmoved' | null = null;
let poppedAt = 0;
/** Going back between two views of one page isn't a page change, so nothing picks it up. It mustn't count towards a later one. */
const FRESH_MS = 3000;

export function listenForPops() {
  window.addEventListener('popstate', event => {
    // An iPhone's back swipe has already moved the pages, but older versions don't say so. Android's back button and a computer's
    // haven't, unless they do say so.
    const iPhone = 'ontouchend' in window && !/Android/.test(navigator.userAgent);
    popped = iPhone || (event as PopStateEvent & { hasUAVisualTransition?: boolean }).hasUAVisualTransition ? 'moved' : 'unmoved';
    poppedAt = performance.now();
  });
}

/** How the browser went back, if it just did: `unmoved` when showing that movement is left to the app. */
export function takePop(): typeof popped {
  const last = performance.now() - poppedAt < FRESH_MS ? popped : null;
  popped = null;
  return last;
}
