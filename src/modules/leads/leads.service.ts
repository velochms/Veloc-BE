import type { z } from "zod";
import { env } from "../../config/env.js";
import { withTransaction } from "../../database/pool.js";
import { Errors } from "../../shared/errors/app-error.js";
import { logoDataUri, sendMail } from "../../shared/mail/mailer.js";
import { Where } from "../../shared/utils/sql.js";
import type { AuthUser } from "../auth/auth.types.js";
import { renderReplyEmail } from "./email/render.js";
import { buildLead } from "./leads.intake.js";
import { LEAD_SEARCH_COLUMNS, leadsRepository as repo } from "./leads.repository.js";
import type { leadAdminListQuery, LeadReplyInput } from "./leads.schema.js";
import type { Lead } from "./leads.types.js";

type ListQuery = z.output<typeof leadAdminListQuery>;

export const leadsService = {
  /** Website form intake. Spam (honeypot) is accepted silently and not stored. */
  async submit(body: unknown, meta: { ip: string | null; userAgent: string }) {
    const result = buildLead(body, meta);
    if (result.spam) return { stored: false as const };
    const { id } = await repo.insert(result.lead);
    return { stored: true as const, id };
  },

  list(q: ListQuery) {
    const where = new Where()
      .search(LEAD_SEARCH_COLUMNS, q.q)
      .eq("l.status", q.status)
      .eq("l.type", q.type)
      .eq("l.assignee", q.assignee);
    if (q.from) where.raw("l.created_at >= ?::date", q.from);
    if (q.to) where.raw("l.created_at < (?::date + 1)", q.to);
    return repo.findMany(where, { sort: q.sort, limit: q.limit, offset: (q.page - 1) * q.limit });
  },

  async get(id: string): Promise<Lead> {
    const lead = await repo.findById(id);
    if (!lead) throw Errors.notFound("Lead");
    return lead;
  },

  async update(id: string, patch: Partial<Pick<Lead, "status" | "notes" | "assignee">>) {
    if (!(await repo.update(id, patch))) throw Errors.notFound("Lead");
    return this.get(id);
  },

  async remove(ids: string[]) {
    const deleted = await repo.deleteMany(ids);
    if (!deleted.length) throw Errors.notFound("Lead");
    return { deleted };
  },

  /** Renders the reply exactly as it would be sent, without sending it. */
  async previewReply(id: string, input: LeadReplyInput, sender: AuthUser) {
    // Browsers can't resolve cid: images, so the preview embeds the logo.
    return renderReplyEmail(await this.get(id), input, sender, { logoSrc: env.MAIL_LOGO_URL ?? logoDataUri() });
  },

  /**
   * Emails the lead and logs the reply. The HTML is rendered here from the admin's text
   * (never accepted from the browser). The email is sent first, then recorded, so a provider
   * failure leaves no phantom "sent" entry.
   */
  async reply(id: string, input: LeadReplyInput, sender: AuthUser) {
    const lead = await this.get(id);
    const email = renderReplyEmail(lead, input, sender);
    const result = await sendMail({
      to: lead.email,
      subject: email.subject,
      html: email.html,
      text: email.text,
      replyTo: env.MAIL_REPLY_TO || sender.email,
    });
    await withTransaction((tx) =>
      repo.insertReply(
        id,
        {
          subject: email.subject,
          message: input.message,
          templateId: input.templateId,
          mode: result.mode,
          providerId: result.mode === "sent" ? result.providerId : null,
          sentBy: sender.name,
          sentById: sender.id,
        },
        tx,
      ),
    );
    return { lead: await this.get(id), mode: result.mode };
  },
};
