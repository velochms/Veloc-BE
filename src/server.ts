import type { Server } from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { closePool, pool } from "./database/pool.js";
import { startInsightScheduler } from "./modules/insights/insights.scheduler.js";

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function start() {
  // Fail fast if the database is unreachable instead of serving 500s.
  await pool.query("SELECT 1");

  const server: Server = createApp().listen(env.PORT, env.HOST, () => {
    logger.info(`VELOC API listening on http://${env.HOST === "0.0.0.0" ? "localhost" : env.HOST}:${env.PORT} (${env.NODE_ENV})`);
  });
  const stopScheduler = startInsightScheduler();
  server.keepAliveTimeout = 65_000; // longer than typical load-balancer idle timeouts
  server.headersTimeout = 66_000;

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down gracefully`);
    stopScheduler();
    const force = setTimeout(() => {
      logger.error("Forced shutdown after timeout");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    force.unref();
    server.close(async (err) => {
      await closePool().catch((e: unknown) => logger.error({ err: e }, "Error closing database pool"));
      logger.info("Shutdown complete");
      process.exit(err ? 1 : 0);
    });
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

process.on("unhandledRejection", (reason) => logger.error({ err: reason }, "Unhandled promise rejection"));
process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});

start().catch((err: unknown) => {
  logger.fatal({ err }, "Failed to start server");
  process.exit(1);
});
