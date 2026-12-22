import { Router } from "express";
import { pool } from "../../database/pool.js";

export const healthRouter = Router();

/** Liveness: the process is up. */
healthRouter.get("/", (_req, res) => {
  res.json({ status: "ok", uptime: Math.round(process.uptime()) });
});

/** Readiness: the database answers. Load balancers should route traffic only when this is 200. */
healthRouter.get("/ready", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ready", database: "up" });
  } catch {
    res.status(503).json({ status: "unavailable", database: "down" });
  }
});
