import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { env } from "../../config/env.js";
import { Errors } from "../errors/app-error.js";

const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/**
 * Server-to-server endpoints (website form intake): require `x-api-key: <LEADS_API_KEY>`.
 * Without a configured key the check is skipped outside production (env validation makes
 * the key mandatory in production).
 */
export const requireLeadsApiKey: RequestHandler = (req, _res, next) => {
  const expected = env.LEADS_API_KEY;
  if (!expected) return env.isProd ? next(Errors.unavailable("Lead intake is not configured")) : next();
  const given = req.get("x-api-key") ?? "";
  if (!safeEqual(given, expected)) return next(Errors.unauthorized("Invalid API key"));
  next();
};
