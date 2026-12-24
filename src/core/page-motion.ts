import { isTabRoot } from './tabs';

/** How a page came up: opened, put in place of the last one, or reached by going back. */
export type How = 'opened' | 'replaced' | 'back';

/**
 * How two pages change places, as in an iPhone app: a page inside another slides in from the right (`push`) and back out (`pop`),
 * a form rises from the bottom (`present`) and drops away (`dismiss`), and the main pages fade across (`tab`).
 */
export type Motion = 'push' | 'pop' | 'present' | 'dismiss' | 'tab';

/** Full-screen forms, which cover the menu bar and close downwards. */
export function isSheet(path: string): boolean {
  return /^\/(transaction|budgets|owed|to-pay|recurring|templates|accounts)\/./.test(path) || path === '/insights/trip/add';
}

export function motionFor(from: string, to: string, how: How): Motion {
  if (from === '/sign-in' || to === '/sign-in') return 'tab';
  if (how === 'opened') return isSheet(to) ? 'present' : isTabRoot(to) ? 'tab' : 'push';
  if (isSheet(from) && !isSheet(to)) return 'dismiss';
  if (how === 'back') return isSheet(from) ? 'dismiss' : 'pop';
  return isTabRoot(to) && !isTabRoot(from) ? 'pop' : 'tab';
}
