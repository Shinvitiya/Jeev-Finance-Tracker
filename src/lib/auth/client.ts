'use client';

// Must stay first: it adds `crypto.randomUUID` before Neon's client, which needs it at import time, is loaded.
import '@/lib/polyfills';
import { createAuthClient } from '@neon/auth/next';

/** Neon Auth for client components: sign up, sign in, sign out and the current session. It talks to `/api/auth`. */
export const authClient = createAuthClient();
