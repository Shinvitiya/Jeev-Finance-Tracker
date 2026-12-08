import { auth } from '@/lib/auth/server';

// Sign-up, sign-in and session requests from Neon's auth client all go through here.
export const { GET, POST, PUT, PATCH, DELETE } = auth.handler();
