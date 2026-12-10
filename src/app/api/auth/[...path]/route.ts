import { isSignUpPath } from '@/core/signups';
import { signupsAllowed } from '@/db/app-settings';
import { auth } from '@/lib/auth/server';

// Sign-up, sign-in and session requests from Neon's auth client all go through here.
const handler = auth.handler();
export const { GET, PUT, PATCH, DELETE } = handler;

/** Refuses to create an account while sign-ups are turned off. Everything else, sign-in included, goes straight through. */
export async function POST(request: Request, ctx: RouteContext<'/api/auth/[...path]'>) {
  if (isSignUpPath(new URL(request.url).pathname) && !(await signupsAllowed())) {
    return Response.json({ code: 'SIGNUPS_DISABLED', message: 'Sign-ups are turned off for this app.' }, { status: 403 });
  }
  return handler.POST(request, ctx);
}
