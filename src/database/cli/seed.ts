import { env } from "../../config/env.js";
import { seed } from "../seeds/seeder.js";
import { run } from "./run.js";

await run(async () => {
  await seed({ sampleLeads: !env.isProd && process.env.SEED_SAMPLE_LEADS !== "false" }, (m) => console.log(`  → ${m}`));
  console.log("✔ Seed complete");
});
