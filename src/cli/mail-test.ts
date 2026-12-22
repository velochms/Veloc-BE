/*
 * Checks the SMTP settings in .env: logs in to the server, then (with an address) sends a
 * test email.   npm run mail:test                      → connection + login only
 *               npm run mail:test -- you@example.com   → also sends a test email
 */
import { env } from "../config/env.js";
import { mailConfigured, sendMail, verifySmtp } from "../shared/mail/mailer.js";

const to = process.argv.slice(2).find((a) => a.includes("@"));

try {
  if (!mailConfigured()) throw new Error("SMTP_HOST is not set in .env, so emails are saved to storage/outbox instead of being sent.");
  console.log(`Connecting to ${env.SMTP_HOST}:${env.SMTP_PORT} as ${env.SMTP_USER ?? "(no login)"} …`);
  await verifySmtp();
  console.log("✔ SMTP connection and login OK");
  if (to) {
    const result = await sendMail({
      to,
      subject: "VELOC admin: test email",
      text: "This is a test email from the VELOC admin. If you can read it, replies to leads will be delivered.",
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#1c1c1c">
  <p><strong>VELOC admin: test email</strong></p>
  <p>If you can read this, replies to leads will be delivered.</p>
  <p style="color:#5f5f6e;font-size:13px">Sent ${new Date().toISOString()} via ${env.SMTP_HOST}</p></div>`,
      replyTo: env.MAIL_REPLY_TO,
    });
    console.log(`✔ Sent to ${to}${result.mode === "sent" ? ` (message id ${result.providerId})` : ""}. Check the inbox and the spam folder.`);
  } else {
    console.log("Add an address to also send a test email:  npm run mail:test -- you@example.com");
  }
} catch (e) {
  console.error(`✖ ${(e as Error).message}`);
  process.exitCode = 1;
}
