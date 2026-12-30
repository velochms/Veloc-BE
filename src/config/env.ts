/*
 * Environment configuration, validated once at startup.
 * The process refuses to boot with a clear message when a variable is missing or invalid,
 * instead of failing later on the first request that needs it.
 */
import { z } from "zod";

/** "true"/"false"/"1"/"0"/"yes"/"no", case-insensitive, ignoring spaces and surrounding quotes. */
const flag = z.preprocess(
  (v) => (typeof v === "string" ? v.trim().replace(/^["']|["']$/g, "").trim().toLowerCase() : v),
  z.enum(["true", "false", "1", "0", "yes", "no"]).optional(),
);
const isOn = (v: string) => v === "true" || v === "1" || v === "yes";

const bool = (def: boolean) => flag.transform((v) => (v === undefined ? def : isOn(v)));

const csv = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? "")
      .split(",")
      .map((s) => s.trim().replace(/\/$/, ""))
      .filter(Boolean),
  );

const schema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    HOST: z.string().default("0.0.0.0"),
    PORT: z.coerce.number().int().positive().default(4000),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).optional(),
    /** Number of reverse proxies in front of the app (for correct client IPs / rate limits). */
    TRUST_PROXY: z.coerce.number().int().min(0).default(0),

    DATABASE_URL: z.string().url(),
    DATABASE_SSL: bool(false),
    DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),

    /** Browser origins allowed to call the API with credentials (admin panel, website). */
    CORS_ORIGINS: csv,

    JWT_SECRET: z.string().min(32, "JWT_SECRET must be at least 32 characters"),
    JWT_EXPIRES_IN_SECONDS: z.coerce.number().int().positive().default(60 * 60 * 8),
    COOKIE_DOMAIN: z.string().optional(),
    /** "none" when the admin panel and API are on different sites (requires HTTPS). */
    COOKIE_SAMESITE: z.enum(["lax", "strict", "none"]).default("lax"),

    /** Shared secret the website's server sends as `x-api-key` with form submissions. */
    LEADS_API_KEY: z.string().min(16).optional(),

    /** SMTP server for outgoing email (Nodemailer). Without it, development writes to storage/outbox. */
    SMTP_HOST: z.string().trim().min(1).optional(),
    SMTP_PORT: z.coerce.number().int().positive().default(587),
    /** true = TLS from the start (port 465). Empty: decided by the port. */
    SMTP_SECURE: flag.transform((v) => (v === undefined ? undefined : isOn(v))),
    SMTP_USER: z.string().trim().min(1).optional(),
    SMTP_PASS: z.string().optional(),
    /** Sender, e.g. "VELOC <hello@veloc.in>". Defaults to SMTP_USER. */
    MAIL_FROM: z.string().optional(),
    /** Hosted logo for emails (PNG). Empty: the logo is attached inline (cid:veloc-logo). */
    MAIL_LOGO_URL: z.string().url().optional(),
    MAIL_REPLY_TO: z.string().optional(),

    SITE_URL: z.string().url().default("https://veloc-website-green.vercel.app"),
    BOOKING_URL: z.string().url().optional(),

    /** Public base URL of this API, used to build absolute links to uploaded files. */
    PUBLIC_URL: z.string().url().optional(),
    STORAGE_DIR: z.string().default("storage"),
    UPLOAD_MAX_MB: z.coerce.number().positive().default(5),
    /** Videos (MP4/WebM) are held in memory while uploading: keep this modest. */
    UPLOAD_VIDEO_MAX_MB: z.coerce.number().positive().default(50),
    /**
     * Vercel Blob read-write token. When set, uploads are stored in Vercel Blob (a public store)
     * instead of the local disk, and the admin uploads files straight to Blob (no 4.5 MB limit).
     * Vercel adds it automatically when a Blob store is connected to the project.
     */
    BLOB_READ_WRITE_TOKEN: z.string().min(1).optional(),
    /** Connected Blob store id. On Vercel the SDK can then store files with OIDC auth, without the token. */
    BLOB_STORE_ID: z.string().min(1).optional(),

    /** First admin account, created by `npm run db:seed` when no admin exists. */
    ADMIN_NAME: z.string().default("VELOC Owner"),
    ADMIN_EMAIL: z.string().email().default("owner@veloc.in"),
    ADMIN_PASSWORD: z.string().min(8).optional(),
  })
  .superRefine((env, ctx) => {
    if (env.SMTP_USER && !env.SMTP_PASS) ctx.addIssue({ code: "custom", path: ["SMTP_PASS"], message: "required when SMTP_USER is set" });
    if (env.SMTP_HOST && !env.MAIL_FROM && !env.SMTP_USER)
      ctx.addIssue({ code: "custom", path: ["MAIL_FROM"], message: "set MAIL_FROM (or SMTP_USER) to send email" });
    if (env.NODE_ENV !== "production") return;
    if (!env.LEADS_API_KEY) ctx.addIssue({ code: "custom", path: ["LEADS_API_KEY"], message: "required in production" });
    if (!env.CORS_ORIGINS.length) ctx.addIssue({ code: "custom", path: ["CORS_ORIGINS"], message: "required in production" });
  });

function load() {
  // An empty variable (e.g. `PORT=` or a blank value in the Vercel dashboard) means "not set".
  const source = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== ""));
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`);
    const message = `Invalid environment configuration:\n${lines.join("\n")}`;
    console.error(message);
    // Serverless (Vercel): throw so api/index.js can report it, instead of an opaque crash.
    if (process.env.VERCEL) throw new Error(message);
    process.exit(1);
  }
  const env = parsed.data;
  return {
    ...env,
    isProd: env.NODE_ENV === "production",
    isTest: env.NODE_ENV === "test",
    BOOKING_URL: env.BOOKING_URL ?? `${env.SITE_URL}/contact`,
    PUBLIC_URL: env.PUBLIC_URL ?? `http://localhost:${env.PORT}`,
  };
}

export const env = load();
export type Env = typeof env;
