/*
 * Test environment: same Postgres server as .env, but a separate `<name>_test` database,
 * so running tests never touches development data.
 */
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export function applyTestEnv() {
  if (!process.env.DATABASE_URL && existsSync(".env")) process.loadEnvFile(".env");
  const base = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL;
  if (!base) throw new Error("Set DATABASE_URL (or TEST_DATABASE_URL) to run the tests");
  const url = new URL(base);
  if (!process.env.TEST_DATABASE_URL && !url.pathname.endsWith("_test")) url.pathname = `${url.pathname}_test`;

  Object.assign(process.env, {
    NODE_ENV: "test",
    DATABASE_URL: url.toString(),
    JWT_SECRET: "test-secret-that-is-definitely-long-enough-123",
    LEADS_API_KEY: "test-leads-api-key-1234",
    CORS_ORIGINS: "http://localhost:3000",
    STORAGE_DIR: path.join(os.tmpdir(), "veloc-backend-test-storage"),
    PUBLIC_URL: "http://api.test",
    ADMIN_EMAIL: "owner@veloc.test",
    ADMIN_PASSWORD: "owner-password-1",
    LOG_LEVEL: "silent",
  });
  // Never send real email from tests: replies go to the outbox.
  for (const key of ["SMTP_HOST", "SMTP_USER", "SMTP_PASS", "MAIL_FROM"]) delete process.env[key];
}
