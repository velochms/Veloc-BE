/* Drops everything and rebuilds the schema + seed data. Development only. */
import { env } from "../../config/env.js";
import { migrate } from "../migrator.js";
import { pool } from "../pool.js";
import { seed } from "../seeds/seeder.js";
import { run } from "./run.js";

await run(async () => {
  if (env.isProd) throw new Error("db:reset is disabled in production");
  await pool.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
  console.log("  → Dropped schema");
  await migrate(pool, (m) => console.log(`  → ${m}`));
  await seed({ sampleLeads: process.env.SEED_SAMPLE_LEADS !== "false" }, (m) => console.log(`  → ${m}`));
  console.log("✔ Database reset");
});
