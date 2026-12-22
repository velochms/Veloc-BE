import type { Request, Response } from "express";
import { ok, noContent } from "../../shared/http/response.js";
import { parse } from "../../shared/http/validate.js";
import { SESSION_COOKIE, sessionCookieOptions } from "./auth.middleware.js";
import { changePasswordSchema, loginSchema } from "./auth.schema.js";
import { authService } from "./auth.service.js";

export const authController = {
  async login(req: Request, res: Response) {
    const { email, password } = parse(loginSchema, req.body);
    const session = await authService.login(email, password);
    res.cookie(SESSION_COOKIE, session.token, sessionCookieOptions());
    ok(res, session);
  },

  async logout(req: Request, res: Response) {
    const { maxAge: _maxAge, ...opts } = sessionCookieOptions();
    res.clearCookie(SESSION_COOKIE, opts);
    if (req.query.everywhere === "true" && req.user) await authService.logoutEverywhere(req.user.id);
    noContent(res);
  },

  me(req: Request, res: Response) {
    ok(res, { user: req.user });
  },

  async changePassword(req: Request, res: Response) {
    const body = parse(changePasswordSchema, req.body);
    const session = await authService.changePassword(req.user!.id, body.currentPassword, body.newPassword);
    res.cookie(SESSION_COOKIE, session.token, sessionCookieOptions());
    ok(res, session);
  },
};
