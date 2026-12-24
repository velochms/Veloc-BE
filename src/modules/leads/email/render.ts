/*
 * Branded HTML email for replies to website leads (header logo, message, optional summary of
 * the client's request, booking button, signature and footer).
 * KEEP IN SYNC with veloc-admin/src/lib/email/render.ts: the admin's live preview uses the same
 * code, so what the admin sees is what the client receives.
 * Email clients support little CSS: tables, inline styles and a PNG logo (no SVG). The logo is
 * sent as an inline attachment (cid:veloc-logo), so it shows without any hosting; set
 * MAIL_LOGO_URL to use a hosted image instead.
 */
import { env } from "../../../config/env.js";
import { LEAD_FORMS } from "../../../config/constants.js";
import type { Lead } from "../leads.types.js";

export interface ReplyContent {
  subject: string;
  message: string;
  includeSummary: boolean;
  /** Button label; empty or null means no button. */
  cta: string | null;
}

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface RenderOptions {
  /** Logo image URL: `cid:` for the inline attachment when sending, a page URL in previews. */
  logoSrc?: string;
}

/** Inline attachment id of the logo (see shared/mail/mailer.ts). */
export const LOGO_CID = "veloc-logo";

/** Public company contacts, as shown on the website's top bar. */
const CONTACT = { email: "info@veloc.in", phones: ["+91 97123 72394", "+1 512-559-1998"] };

const C = {
  brand: "#4c1df0",
  brand2: "#8d2bab",
  ink: "#16151f",
  body: "#3d3c4a",
  muted: "#6b6a7b",
  night: "#14112b",
  night2: "#0d0b1e",
  lavender: "#f4f1ff",
  line: "#e8e5f4",
  canvas: "#f3f2f8",
  footText: "#a9a6c4",
};
const FONT = "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', Arial, sans-serif";

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const esc = escapeHtml;

/** Inline markdown: **bold** only (escaped first, so typed text can't inject HTML). */
const inline = (s: string) => esc(s).replace(/\*\*(.+?)\*\*/g, `<strong style="color:${C.ink};font-weight:600">$1</strong>`);

const P = `margin:0 0 18px;font-family:${FONT};font-size:15px;line-height:1.7;color:${C.body}`;

/** Paragraphs separated by blank lines; consecutive "- " lines become a bullet list. */
function bodyHtml(message: string) {
  return message
    .replace(/\r\n/g, "\n")
    .trim()
    .split(/\n{2,}/)
    .map((block) => {
      const out: string[] = [];
      let list: string[] = [];
      let para: string[] = [];
      const flushList = () => {
        if (!list.length) return;
        const items = list
          .map(
            (li) => `<tr>
          <td valign="top" width="22" style="padding:9px 0 0 2px"><div style="width:7px;height:7px;border-radius:7px;background:${C.brand};font-size:0;line-height:0">&nbsp;</div></td>
          <td style="padding:2px 0 6px;font-family:${FONT};font-size:15px;line-height:1.65;color:${C.body}">${inline(li)}</td>
        </tr>`,
          )
          .join("");
        out.push(`<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:-4px 0 18px">${items}</table>`);
        list = [];
      };
      const flushPara = () => {
        if (para.length) out.push(`<p style="${P}">${para.map(inline).join("<br>")}</p>`);
        para = [];
      };
      for (const line of block.split("\n")) {
        const m = /^\s*[-*•]\s+(.*)$/.exec(line);
        if (m) {
          flushPara();
          list.push(m[1]!);
        } else {
          flushList();
          para.push(line);
        }
      }
      flushPara();
      flushList();
      return out.join("");
    })
    .join("");
}

/** What the client told us, echoed back so they can check it. */
export function summaryRows(lead: Lead): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  // Contact form: the visitor's own fields, in the form's order.
  if (lead.type === "contact" && lead.phone) rows.push({ label: "Phone No.", value: lead.phone });
  if (lead.company) rows.push({ label: "Company", value: lead.company });
  if (lead.type === "contact" && lead.service) rows.push({ label: "Service", value: lead.service });
  if (lead.type === "contact" && lead.subject) rows.push({ label: "Subject", value: lead.subject });
  if (lead.stage) rows.push({ label: "Where you are today", value: lead.stage });
  for (const d of lead.details ?? []) rows.push(d);
  if (lead.budget) rows.push({ label: "Budget", value: lead.budget });
  if (lead.message && lead.type !== "dedicated-developer") rows.push({ label: "Your message", value: lead.message });
  return rows;
}

function summaryHtml(lead: Lead) {
  const rows = summaryRows(lead);
  if (!rows.length) return "";
  const title = lead.type === "dedicated-developer" ? "Your request" : lead.type === "hipaa-review" ? "What you shared with us" : "Your enquiry";
  const cells = rows
    .map(
      (r, i) => `<tr>
        <td valign="top" class="stack" style="padding:12px 20px;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:13px;line-height:1.5;color:${C.muted};width:38%">${esc(r.label)}</td>
        <td valign="top" class="stack" style="padding:12px 20px;${i ? `border-top:1px solid ${C.line};` : ""}font-family:${FONT};font-size:13px;line-height:1.5;font-weight:600;color:${C.ink};white-space:pre-wrap">${esc(r.value.length > 600 ? `${r.value.slice(0, 600)}…` : r.value)}</td>
      </tr>`,
    )
    .join("");
  return `
    <tr><td class="px" style="padding:4px 44px 10px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${C.line};border-radius:14px;border-collapse:separate;background:#ffffff">
        <tr><td colspan="2" style="padding:14px 20px;border-bottom:1px solid ${C.line};background:${C.lavender};border-radius:14px 14px 0 0;font-family:${FONT};font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:${C.brand}">${title}</td></tr>
        ${cells}
      </table>
    </td></tr>`;
}

function ctaHtml(label: string, href: string) {
  return `
    <tr><td class="px" style="padding:18px 44px 6px">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td bgcolor="${C.brand}" style="border-radius:999px;background:${C.brand};background-image:linear-gradient(90deg,${C.brand},${C.brand2});mso-padding-alt:14px 30px">
          <a href="${esc(href)}" target="_blank" style="display:inline-block;padding:14px 30px;font-family:${FONT};font-size:15px;font-weight:700;line-height:1;color:#ffffff;text-decoration:none;border-radius:999px">${esc(label)}&nbsp;&nbsp;&rarr;</a>
        </td>
      </tr></table>
    </td></tr>`;
}

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "V";

function render(
  lead: Lead,
  input: ReplyContent,
  sender: { name: string },
  ctx: { siteUrl: string; bookingUrl: string; formLabel: string; logoSrc: string },
): RenderedEmail {
  const { siteUrl, bookingUrl, formLabel, logoSrc } = ctx;
  const site = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const link = (path: string) => `${siteUrl.replace(/\/$/, "")}${path}`;
  const subject = input.subject.replace(/[\r\n]+/g, " ").trim();
  const cta = input.cta?.trim();
  const preheader = input.message.replace(/\*\*/g, "").replace(/^\s*[-*•]\s+/gm, "").replace(/\s+/g, " ").slice(0, 140);
  const year = new Date().getFullYear();
  const footLink = `color:#ffffff;text-decoration:none;font-weight:600`;
  const tel = (p: string) => `<a href="tel:${p.replace(/[^+\d]/g, "")}" style="color:${C.muted};text-decoration:none;white-space:nowrap">${esc(p)}</a>`;

  const html = `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light">
<title>${esc(subject)}</title>
<style>
  body{margin:0;padding:0;-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%}
  img{border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic}
  a{color:${C.brand}}
  @media only screen and (max-width:620px){
    .shell{padding:0!important}
    .card{border-radius:0!important;border-left:0!important;border-right:0!important}
    .px{padding-left:24px!important;padding-right:24px!important}
    .stack{display:block!important;width:100%!important;box-sizing:border-box}
    .stack + .stack{border-top:0!important;padding-top:0!important}
    .hide-sm{display:none!important}
  }
</style>
</head>
<body style="margin:0;padding:0;background:${C.canvas}">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${C.canvas}">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.canvas}" style="background:${C.canvas}">
<tr><td align="center" class="shell" style="padding:36px 16px">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" class="card" style="width:100%;max-width:600px;background:#ffffff;border:1px solid ${C.line};border-radius:18px;border-collapse:separate;overflow:hidden">

    <!-- Header -->
    <tr><td bgcolor="${C.night}" class="px" style="background:${C.night};background-image:radial-gradient(120% 140% at 100% 0%,rgba(141,43,171,.55) 0%,rgba(20,17,43,0) 55%),radial-gradient(90% 120% at 0% 100%,rgba(76,29,240,.45) 0%,rgba(20,17,43,0) 60%);padding:30px 44px;border-radius:18px 18px 0 0">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
        <td valign="middle"><a href="${esc(siteUrl)}" target="_blank" style="text-decoration:none"><img src="${esc(logoSrc)}" width="143" height="30" alt="VELOC" style="display:block;width:143px;height:30px;border:0;color:#ffffff;font-family:${FONT};font-size:22px;font-weight:700;letter-spacing:.3em"></a></td>
        <td valign="middle" align="right" class="hide-sm" style="font-family:${FONT};font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:${C.footText}">${esc(formLabel)}</td>
      </tr></table>
    </td></tr>
    <tr><td height="3" style="height:3px;line-height:3px;font-size:0;background:${C.brand};background-image:linear-gradient(90deg,${C.brand},${C.brand2},#ffab4a)">&nbsp;</td></tr>

    <!-- Message -->
    <tr><td class="px" style="padding:40px 44px 6px">${bodyHtml(input.message)}</td></tr>
    ${input.includeSummary ? summaryHtml(lead) : ""}
    ${cta ? ctaHtml(cta, bookingUrl) : ""}

    <!-- Signature -->
    <tr><td class="px" style="padding:30px 44px 40px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.line};padding-top:26px">
        <p style="margin:0 0 14px;font-family:${FONT};font-size:15px;line-height:1.6;color:${C.body}">Best regards,</p>
        <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
          <td valign="middle" width="46" style="padding-right:14px">
            <div style="width:46px;height:46px;line-height:46px;border-radius:46px;background:${C.brand};background-image:linear-gradient(135deg,${C.brand},${C.brand2});text-align:center;font-family:${FONT};font-size:16px;font-weight:700;color:#ffffff">${esc(initials(sender.name))}</div>
          </td>
          <td valign="middle" style="font-family:${FONT}">
            <p style="margin:0;font-size:15px;font-weight:700;line-height:1.4;color:${C.ink}">${esc(sender.name)}</p>
            <p style="margin:2px 0 0;font-size:13px;line-height:1.5;color:${C.muted}">VELOC &middot; Product design &amp; software development</p>
            <p style="margin:4px 0 0;font-size:13px;line-height:1.5;color:${C.muted}"><a href="mailto:${CONTACT.email}" style="color:${C.brand};text-decoration:none;font-weight:600">${CONTACT.email}</a> &nbsp;&middot;&nbsp; ${CONTACT.phones.map(tel).join(" &nbsp;&middot;&nbsp; ")}</p>
          </td>
        </tr></table>
      </td></tr></table>
    </td></tr>

    <!-- Footer -->
    <tr><td bgcolor="${C.night2}" class="px" style="background:${C.night2};padding:30px 44px;border-radius:0 0 18px 18px">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr><td style="padding-bottom:18px"><a href="${esc(siteUrl)}" target="_blank" style="text-decoration:none"><img src="${esc(logoSrc)}" width="96" height="20" alt="VELOC" style="display:block;width:96px;height:20px;border:0;color:#ffffff;font-family:${FONT};font-size:15px;font-weight:700;letter-spacing:.3em"></a></td></tr>
        <tr><td style="padding-bottom:18px;font-family:${FONT};font-size:13px;line-height:1.6;color:${C.footText}">
          <a href="${esc(link("/our-work"))}" target="_blank" style="${footLink}">Our Work</a> &nbsp;&nbsp;&middot;&nbsp;&nbsp;
          <a href="${esc(link("/insights"))}" target="_blank" style="${footLink}">Insights</a> &nbsp;&nbsp;&middot;&nbsp;&nbsp;
          <a href="${esc(link("/dedicated-developers-forms"))}" target="_blank" style="${footLink}">Hire Developers</a> &nbsp;&nbsp;&middot;&nbsp;&nbsp;
          <a href="${esc(link("/contact"))}" target="_blank" style="${footLink}">Contact</a>
        </td></tr>
        <tr><td style="border-top:1px solid rgba(255,255,255,.1);padding-top:18px;font-family:${FONT};font-size:12px;line-height:1.7;color:${C.footText}">
          You are receiving this email because you submitted the ${esc(formLabel.toLowerCase())} on <a href="${esc(siteUrl)}" target="_blank" style="color:${C.footText};text-decoration:underline">${esc(site)}</a>. Reply to this email to reach our team directly.<br>
          &copy; ${year} VELOC. All rights reserved.
        </td></tr>
      </table>
    </td></tr>

  </table>
</td></tr>
</table>
</body></html>`;

  const rows = input.includeSummary ? summaryRows(lead) : [];
  const text = [
    input.message.replace(/\*\*(.+?)\*\*/g, "$1").trim(),
    rows.length ? `\n---\n${rows.map((r) => `${r.label}: ${r.value}`).join("\n")}\n---` : "",
    cta ? `\n${cta}: ${bookingUrl}` : "",
    `\nBest regards,\n${sender.name}\nVELOC · ${siteUrl}\n${CONTACT.email} · ${CONTACT.phones.join(" · ")}`,
    `\nYou are receiving this email because you submitted the ${formLabel.toLowerCase()} on ${site}.`,
  ]
    .filter(Boolean)
    .join("\n");

  return { subject, html, text };
}

export function renderReplyEmail(lead: Lead, input: ReplyContent, sender: { name: string }, options: RenderOptions = {}): RenderedEmail {
  return render(lead, input, sender, {
    siteUrl: env.SITE_URL,
    bookingUrl: env.BOOKING_URL,
    formLabel: LEAD_FORMS[lead.type]?.label ?? "Contact form",
    logoSrc: options.logoSrc ?? env.MAIL_LOGO_URL ?? `cid:${LOGO_CID}`,
  });
}
