import { afterAll } from "vitest";
import { applyTestEnv } from "./test-env.js";

applyTestEnv();

afterAll(async () => {
  const { closePool } = await import("../../src/database/pool.js");
  await closePool();
});
