import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { Errors } from "../../shared/errors/app-error.js";
import { adminUsersRepository as users } from "./auth.repository.js";
import type { AdminUserRecord, AuthUser, TokenPayload } from "./auth.types.js";

const BCRYPT_ROUNDS = env.isTest ? 4 : 12;
const JWT_ISSUER = "veloc-backend";
const JWT_AUDIENCE = "veloc-admin";
/** Compared against when the email is unknown, so response time doesn't reveal which emails exist. */
const DUMMY_HASH = bcrypt.hashSync("dummy-password-for-timing", BCRYPT_ROUNDS);

export const toAuthUser = (u: AdminUserRecord): AuthUser => ({ id: u.id, name: u.name, email: u.email, role: u.role });

export const hashPassword = (plain: string) => bcrypt.hash(plain, BCRYPT_ROUNDS);

function signToken(user: AdminUserRecord) {
  const payload: TokenPayload = { sub: user.id, role: user.role, ver: user.tokenVersion };
  const token = jwt.sign(payload, env.JWT_SECRET, {
    algorithm: "HS256",
    expiresIn: env.JWT_EXPIRES_IN_SECONDS,
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
  return { token, expiresAt: new Date(Date.now() + env.JWT_EXPIRES_IN_SECONDS * 1000).toISOString() };
}

export const authService = {
  async login(email: string, password: string) {
    const user = await users.findByEmail(email);
    const valid = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !valid || !user.isActive) throw Errors.unauthorized("Incorrect email or password");
    await users.touchLogin(user.id);
    return { user: toAuthUser(user), ...signToken(user) };
  },

  /** Verifies a token and re-loads the user, so deactivation and revocation apply immediately. */
  async verify(token: string): Promise<AuthUser> {
    let payload: TokenPayload;
    try {
      payload = jwt.verify(token, env.JWT_SECRET, {
        algorithms: ["HS256"],
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
      }) as unknown as TokenPayload;
    } catch {
      throw Errors.unauthorized("Your session has expired, please sign in again");
    }
    const user = await users.findById(payload.sub);
    if (!user || !user.isActive || user.tokenVersion !== payload.ver) {
      throw Errors.unauthorized("Your session has expired, please sign in again");
    }
    return toAuthUser(user);
  },

  /** Ends every session of this user (all devices). */
  async logoutEverywhere(userId: string) {
    await users.bumpTokenVersion(userId);
  },

  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await users.findById(userId);
    if (!user) throw Errors.unauthorized();
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      throw Errors.validation({ currentPassword: "Current password is incorrect" });
    }
    await users.updatePassword(userId, await hashPassword(newPassword));
    const fresh = await users.findById(userId);
    return { user: toAuthUser(fresh!), ...signToken(fresh!) };
  },
};
