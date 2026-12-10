export const SIGNUPS_KEY = 'signups_allowed';

/** Whether new people may sign up. Anything but an explicit "false" means yes, so an unset or unreadable setting never locks the first user out. */
export function parseSignupsAllowed(value: string | null | undefined): boolean {
  return value !== 'false';
}

/** Whether a request path to the auth handler creates an account (`/api/auth/sign-up/email` and the like). */
export function isSignUpPath(pathname: string): boolean {
  return /(^|\/)sign-up(\/|$)/.test(pathname);
}
