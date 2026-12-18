import "server-only";
import { attachDatabasePool } from "@vercel/functions";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

/**
 * One connection pool per server instance.
 * On Vercel (Neon via Marketplace) DATABASE_URL is Neon's pooled address,
 * which suits many short queries. Live updates use the direct address instead
 * (see lib/realtime.ts), because LISTEN doesn't work through a pooler.
 */
const globalForDb = globalThis as unknown as { pgPool?: Pool };

const pool =
  globalForDb.pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 10_000,
  });

if (!globalForDb.pgPool) {
  globalForDb.pgPool = pool;
  // Lets Vercel close idle connections before an instance is suspended (no-op locally).
  attachDatabasePool(pool);
}

export const db = drizzle(pool, { schema });
export { schema };
