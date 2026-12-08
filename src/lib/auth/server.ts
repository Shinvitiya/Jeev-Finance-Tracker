import { createNeonAuth } from '@neon/auth/next/server';

/**
 * Neon Auth for server code: the `/api/auth` handler and, later, the sync routes that need to know who is signed in
 * (`const { data: session } = await auth.getSession()`). The cookie secret signs the session cookie and stays on the server.
 */
export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_AUTH_COOKIE_SECRET! },
});
