import { migrate } from "../migrator.js";
import { pool } from "../pool.js";
import { run } from "./run.js";

await run(async () => {
  const { applied, skipped } = await migrate(pool, (m) => console.log(`  → ${m}`));
  console.log(applied.length ? `✔ Applied ${applied.length} migration(s)` : `✔ Database is up to date (${skipped} applied earlier)`);
});
