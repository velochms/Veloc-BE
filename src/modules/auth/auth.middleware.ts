import type { NextFunction, Request, RequestHandler, Response } from "express";
import { env } from "../../config/env.js";
import type { AdminRole } from "../../config/constants.js";
import { Errors } from "../../shared/errors/app-error.js";
import { authService } from "./auth.service.js";
import { ROLE_RANK } from "./auth.types.js";

export const SESSION_COOKIE = "veloc_admin_session";

function readToken(req: Request): { token: string; via: "cookie" | "bearer" } | null {
  const header = req.headers.authorization;
  if (header?.startsWith("Bearer ")) return { token: header.slice(7).trim(), via: "bearer" };
  const cookie = (req.cookies as Record<string, string | undefined> | undefined)?.[SESSION_COOKIE];
  return cookie ? { token: cookie, via: "cookie" } : null;
}

/** Requires a valid admin session (HttpOnly cookie from the admin panel, or `Authorization: Bearer`). */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const found = readToken(req);
  if (!found) throw Errors.unauthorized();
  req.user = await authService.verify(found.token);
  req.authVia = found.via;
  next();
};

/** Allows the request when the signed-in user has at least `role`. */
export const requireRole =
  (role: AdminRole): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) throw Errors.unauthorized();
    if (ROLE_RANK[req.user.role] < ROLE_RANK[role]) throw Errors.forbidden();
    next();
  };

const UNSAFE = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/**
 * CSRF defence for cookie sessions: a state-changing request sent with the session cookie must
 * come from an allowed origin. Bearer-token requests can't be forged by a browser and are exempt.
 */
export const verifyOrigin = (req: Request, _res: Response, next: NextFunction) => {
  if (!UNSAFE.has(req.method) || req.authVia !== "cookie") return next();
  const origin = req.headers.origin ?? req.headers.referer?.replace(/^(https?:\/\/[^/]+).*$/, "$1");
  if (!origin) return env.isProd ? next(Errors.forbidden("Missing request origin")) : next();
  const self = `${req.protocol}://${req.get("host")}`;
  if (origin === self || env.CORS_ORIGINS.includes(origin)) return next();
  next(Errors.forbidden("Request origin is not allowed"));
};

export const sessionCookieOptions = () => ({
  httpOnly: true,
  secure: env.isProd || env.COOKIE_SAMESITE === "none",
  sameSite: env.COOKIE_SAMESITE,
  domain: env.COOKIE_DOMAIN,
  path: "/",
  maxAge: env.JWT_EXPIRES_IN_SECONDS * 1000,
});
