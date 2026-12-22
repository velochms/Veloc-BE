import { rateLimit, type Options } from "express-rate-limit";
import { env } from "../../config/env.js";

/*
 * In-memory rate limiters (per process). For several instances behind a load balancer,
 * plug a shared store (e.g. rate-limit-redis) into `store` here.
 */
const base = (overrides: Partial<Options>) =>
  rateLimit({
    standardHeaders: "draft-8",
    legacyHeaders: false,
    skip: () => env.isTest,
    handler: (_req, res, _next, options) =>
      res.status(options.statusCode).json({ error: { code: "RATE_LIMITED", message: String(options.message) } }),
    ...overrides,
  });

/** Global ceiling for every API request. */
export const apiLimiter = base({ windowMs: 60_000, limit: 300, message: "Too many requests, please slow down" });

/** Brute-force protection for sign-in: counts failed attempts only. */
export const loginLimiter = base({
  windowMs: 15 * 60_000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: "Too many sign-in attempts. Try again in 15 minutes",
});

/** Website form submissions. */
export const leadIntakeLimiter = base({ windowMs: 60_000, limit: 20, message: "Too many submissions, please try again shortly" });
