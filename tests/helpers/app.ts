import request from "supertest";
import { createApp } from "../../src/app.js";
import { hashPassword } from "../../src/modules/auth/auth.service.js";
import { pool } from "../../src/database/pool.js";
import type { AdminRole } from "../../src/config/constants.js";

export const app = createApp();
export const api = () => request(app);

export const OWNER = { email: "owner@veloc.test", password: "owner-password-1" };
export const LEADS_KEY = "test-leads-api-key-1234";

export async function login(creds = OWNER): Promise<string> {
  const res = await api().post("/api/v1/auth/login").send(creds).expect(200);
  return res.body.data.token as string;
}

/** Creates (or reuses) a user with the given role and returns a bearer token for it. */
export async function tokenFor(role: AdminRole, tag: string = role): Promise<string> {
  const email = `${tag}@veloc.test`;
  const password = `${tag}-password-1`;
  await pool.query(
    `INSERT INTO admin_users (name, email, password_hash, role) VALUES ($1, $2, $3, $4) ON CONFLICT DO NOTHING`,
    [`Test ${role}`, email, await hashPassword(password), role],
  );
  return login({ email, password });
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
