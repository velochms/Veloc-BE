/*
 * Outgoing email, sent with Nodemailer over SMTP (Gmail, Zoho, Outlook, Hostinger, SES, …).
 *  - SMTP_HOST set: sent through that SMTP server. MAIL_FROM defaults to SMTP_USER.
 *  - No SMTP_HOST, development/test: written to <STORAGE_DIR>/outbox/*.html to open in a browser.
 *  - No SMTP_HOST, production: refused with 503, never silently dropped.
 * Callers only see `sendMail`.
 */
import { readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "../../config/env.js";
import { Errors } from "../errors/app-error.js";

export interface OutgoingMail {
  to: string;
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export type SendResult = { mode: "sent"; providerId: string } | { mode: "outbox"; file: string };

export const mailConfigured = () => Boolean(env.SMTP_HOST);

/** Brand logo for emails, referenced in HTML as cid:veloc-logo and attached inline. */
const LOGO_CID = "veloc-logo";
let logo: Buffer | undefined;
const logoPng = () => (logo ??= readFileSync(new URL("./assets/veloc-logo.png", import.meta.url)));

/** The logo as a data: URL, for previews and outbox files (no attachments there). */
export const logoDataUri = () => `data:image/png;base64,${logoPng().toString("base64")}`;
const usesLogo = (html: string) => html.includes(`cid:${LOGO_CID}`);

/** Sender address: MAIL_FROM, or the SMTP login (most providers only allow that address). */
const fromAddress = () => env.MAIL_FROM || (env.SMTP_USER ? `VELOC <${env.SMTP_USER}>` : undefined);

let transporter: Transporter | undefined;

function smtp(): Transporter {
  transporter ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    // Port 465 uses TLS from the start; 587/25 upgrade with STARTTLS.
    secure: env.SMTP_SECURE ?? env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
  });
  return transporter;
}

/** Turns SMTP failures into messages an admin can act on (shown in the reply modal). */
function smtpError(e: unknown): Error {
  const err = e as { code?: string; responseCode?: number; message?: string };
  if (err.code === "EAUTH" || err.responseCode === 535)
    return Errors.upstream("SMTP login failed: check SMTP_USER and SMTP_PASS (Gmail needs an App Password)");
  if (err.code === "ECONNECTION" || err.code === "ETIMEDOUT" || err.code === "ESOCKET" || err.code === "EDNS")
    return Errors.upstream(`Could not reach the SMTP server ${env.SMTP_HOST}:${env.SMTP_PORT}: check the host, port and SMTP_SECURE`);
  if (err.code === "EENVELOPE") return Errors.upstream(`The email address was rejected: ${err.message ?? ""}`.trim());
  return Errors.upstream(`Email could not be sent: ${err.message ?? "unknown SMTP error"}`);
}

async function sendViaSmtp(mail: OutgoingMail): Promise<SendResult> {
  const from = fromAddress();
  if (!from) throw Errors.unavailable("Set MAIL_FROM or SMTP_USER to send email");
  try {
    const info = await smtp().sendMail({
      from,
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
      ...(mail.replyTo ? { replyTo: mail.replyTo } : {}),
      ...(usesLogo(mail.html)
        ? { attachments: [{ filename: "veloc-logo.png", content: logoPng(), cid: LOGO_CID, contentType: "image/png", contentDisposition: "inline" as const }] }
        : {}),
    });
    if (info.rejected?.length) throw Object.assign(new Error(`rejected ${info.rejected.join(", ")}`), { code: "EENVELOPE" });
    return { mode: "sent", providerId: info.messageId };
  } catch (e) {
    throw smtpError(e);
  }
}

async function saveToOutbox(mail: OutgoingMail): Promise<SendResult> {
  const dir = path.resolve(env.STORAGE_DIR, "outbox");
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, `${stamp}-${mail.to.replace(/[^a-z0-9]+/gi, "_")}.html`);
  const header = `<!-- To: ${mail.to} | Subject: ${mail.subject.replace(/--/g, "—")} | Reply-To: ${mail.replyTo ?? ""} -->\n`;
  await writeFile(file, header + mail.html.replaceAll(`cid:${LOGO_CID}`, logoDataUri()), "utf8");
  return { mode: "outbox", file };
}

export async function sendMail(mail: OutgoingMail): Promise<SendResult> {
  if (mailConfigured()) return sendViaSmtp(mail);
  if (env.isProd) throw Errors.unavailable("Email is not configured (SMTP_HOST missing)");
  return saveToOutbox(mail);
}

/** Connects and logs in to the SMTP server without sending anything (used by `npm run mail:test`). */
export async function verifySmtp(): Promise<void> {
  if (!mailConfigured()) throw new Error("SMTP_HOST is not set");
  try {
    await smtp().verify();
  } catch (e) {
    throw smtpError(e);
  }
}
