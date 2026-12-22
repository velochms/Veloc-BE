import pg from "pg";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";

/* Type parsing: DATE stays "YYYY-MM-DD" (no timezone shifts); COUNT(*)/BIGINT become numbers. */
pg.types.setTypeParser(pg.types.builtins.DATE, (v) => v);
pg.types.setTypeParser(pg.types.builtins.INT8, (v) => Number.parseInt(v, 10));
pg.types.setTypeParser(pg.types.builtins.NUMERIC, (v) => Number.parseFloat(v));

export type Queryable = pg.Pool | pg.PoolClient;
export type Row = Record<string, unknown>;

export function createPool(connectionString = env.DATABASE_URL) {
  const pool = new pg.Pool({
    connectionString,
    max: env.DATABASE_POOL_MAX,
    ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    application_name: "veloc-backend",
  });
  pool.on("error", (err) => logger.error({ err }, "Unexpected idle Postgres client error"));
  return pool;
}

export const pool = createPool();

export async function query<T extends Row = Row>(text: string, params: unknown[] = [], client: Queryable = pool) {
  return client.query<T>(text, params);
}

/** Runs `fn` inside BEGIN/COMMIT; rolls back on any error. */
export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw err;
  } finally {
    client.release();
  }
}

export async function closePool() {
  await pool.end();
}
