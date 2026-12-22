/* Runs once before all test files: (re)creates the test database schema and seeds it. */
import pg from "pg";
import { applyTestEnv } from "./test-env.js";

export default async function setup() {
  applyTestEnv();
  const url = new URL(process.env.DATABASE_URL!);
  const name = decodeURIComponent(url.pathname.slice(1));
  const adminUrl = new URL(url);
  adminUrl.pathname = "/postgres";

  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const { rows } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
  if (!rows.length) await admin.query(`CREATE DATABASE "${name}"`);
  await admin.end();

  const { pool, closePool } = await import("../../src/database/pool.js");
  const { migrate } = await import("../../src/database/migrator.js");
  const { seed } = await import("../../src/database/seeds/seeder.js");
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  await migrate(pool);
  await seed({ sampleLeads: false });
  await closePool();
}
