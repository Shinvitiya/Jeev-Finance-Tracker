import { neon } from '@neondatabase/serverless';
import { drizzle } from 'drizzle-orm/neon-http';
import * as schema from './schema';

/**
 * The database, for route handlers and other server code only. Uses the pooled connection string, which suits many short
 * serverless requests. Never import this from a client component: the connection string is a secret and isn't sent to the
 * browser, so it would fail there.
 */
export const db = drizzle(neon(process.env.DATABASE_URL!), { schema });
export { schema };
