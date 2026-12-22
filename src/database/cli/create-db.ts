/* Creates the database named in DATABASE_URL if it does not exist (connects to the "postgres" db to do it). */
import pg from "pg";
import { env } from "../../config/env.js";
import { run } from "./run.js";

await run(async () => {
  const url = new URL(env.DATABASE_URL);
  const name = decodeURIComponent(url.pathname.slice(1));
  if (!/^[A-Za-z0-9_]+$/.test(name)) throw new Error(`Unsupported database name "${name}"`);
  url.pathname = "/postgres";
  const client = new pg.Client({ connectionString: url.toString(), ssl: env.DATABASE_SSL ? { rejectUnauthorized: false } : undefined });
  await client.connect();
  try {
    const { rows } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [name]);
    if (rows.length) console.log(`✔ Database "${name}" already exists`);
    else {
      await client.query(`CREATE DATABASE "${name}"`);
      console.log(`✔ Created database "${name}"`);
    }
  } finally {
    await client.end();
  }
});
