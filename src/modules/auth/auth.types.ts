import type { AdminRole } from "../../config/constants.js";

/** The signed-in admin, as exposed by the API (never includes the password hash). */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
}

export interface AdminUserRecord extends AuthUser {
  passwordHash: string;
  isActive: boolean;
  tokenVersion: number;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TokenPayload {
  sub: string;
  role: AdminRole;
  /** Must match admin_users.token_version; bumped on logout-all / password change. */
  ver: number;
}

/** Role hierarchy: each role can do everything the roles below it can. */
export const ROLE_RANK: Record<AdminRole, number> = { viewer: 1, editor: 2, admin: 3, owner: 4 };
