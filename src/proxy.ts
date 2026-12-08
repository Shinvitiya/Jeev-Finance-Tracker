import { NextResponse, type NextRequest } from 'next/server';

/**
 * Sends visitors with no session cookie to the sign-in screen on the server, before any page is rendered, so a signed-out
 * browser never gets the dashboard HTML to flash on screen. It only looks for the cookie; whether the session is still valid
 * is checked by the API routes and, in the browser, by `AuthRedirect` (which also sends signed-in users off /sign-in, so a
 * stale cookie can't cause a redirect loop).
 */
const SESSION_COOKIES = ['neon-auth.session_token', '__Secure-neon-auth.session_token'];

export function proxy(request: NextRequest) {
  if (SESSION_COOKIES.some(name => request.cookies.has(name))) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = '/sign-in';
  url.search = '';
  return NextResponse.redirect(url);
}

export const config = {
  // Pages only: not the API (it answers 401 itself), the sign-in page, Next's own files, or anything with a file extension
  // (icons, the manifest, the service worker, bank artwork).
  matcher: ['/((?!api|sign-in|_next|.*\\..*).*)'],
};
