import { query, type Queryable } from "../../database/pool.js";
import type { AdminRole } from "../../config/constants.js";
import type { AdminUserRecord } from "./auth.types.js";

const COLUMNS = `id, name, email, role, password_hash AS "passwordHash", is_active AS "isActive",
  token_version AS "tokenVersion", last_login_at AS "lastLoginAt", created_at AS "createdAt", updated_at AS "updatedAt"`;

export const adminUsersRepository = {
  async findByEmail(email: string, db?: Queryable) {
    const { rows } = await query<AdminUserRecord & Record<string, unknown>>(
      `SELECT ${COLUMNS} FROM admin_users WHERE lower(email) = lower($1)`,
      [email],
      db,
    );
    return rows[0] ?? null;
  },

  async findById(id: string, db?: Queryable) {
    const { rows } = await query<AdminUserRecord & Record<string, unknown>>(`SELECT ${COLUMNS} FROM admin_users WHERE id = $1`, [id], db);
    return rows[0] ?? null;
  },

  async count(db?: Queryable) {
    const { rows } = await query<{ count: number }>("SELECT count(*) AS count FROM admin_users", [], db);
    return rows[0]?.count ?? 0;
  },

  async create(input: { name: string; email: string; passwordHash: string; role: AdminRole }, db?: Queryable) {
    const { rows } = await query<AdminUserRecord & Record<string, unknown>>(
      `INSERT INTO admin_users (name, email, password_hash, role) VALUES ($1, lower($2), $3, $4) RETURNING ${COLUMNS}`,
      [input.name, input.email, input.passwordHash, input.role],
      db,
    );
    return rows[0]!;
  },

  async touchLogin(id: string) {
    await query("UPDATE admin_users SET last_login_at = now() WHERE id = $1", [id]);
  },

  async updatePassword(id: string, passwordHash: string) {
    const { rows } = await query<{ tokenVersion: number }>(
      `UPDATE admin_users SET password_hash = $2, token_version = token_version + 1 WHERE id = $1
       RETURNING token_version AS "tokenVersion"`,
      [id, passwordHash],
    );
    return rows[0]?.tokenVersion ?? null;
  },

  async bumpTokenVersion(id: string) {
    await query("UPDATE admin_users SET token_version = token_version + 1 WHERE id = $1", [id]);
  },
};
