import { auth } from './server';

/** The signed-in user's id, or null when there is no valid session. Server code only. */
export async function currentUserId(): Promise<string | null> {
  const { data: session } = await auth.getSession();
  return session?.user?.id ?? null;
}
