import type { AuthUser } from "../modules/auth/auth.types.js";

declare global {
  namespace Express {
    interface Request {
      /** Set by the `authenticate` middleware on admin routes. */
      user?: AuthUser;
      /** How the request authenticated: a session cookie (browser) or a bearer token. */
      authVia?: "cookie" | "bearer";
    }
  }
}

export {};
