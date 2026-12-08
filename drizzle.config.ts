import { defineConfig } from 'drizzle-kit';

// Migrations use the direct (unpooled) connection, which schema changes need. Loaded from .env.local by `npm run db:*`.
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL_UNPOOLED! },
});
