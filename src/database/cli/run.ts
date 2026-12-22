/** Wraps a CLI task: prints errors clearly, closes the pool, sets the exit code. */
import { closePool } from "../pool.js";

export async function run(task: () => Promise<void>) {
  try {
    await task();
  } catch (err) {
    console.error(`\n✖ ${(err as Error).message}`);
    process.exitCode = 1;
  } finally {
    await closePool().catch(() => undefined);
  }
}
