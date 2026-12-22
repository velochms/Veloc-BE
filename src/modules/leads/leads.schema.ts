import { z } from "zod";
import { LEAD_STATUSES, LEAD_TYPES } from "../../config/constants.js";
import { adminListQuery } from "../../shared/crud/list-query.js";
import { text } from "../../shared/http/schemas.js";
import { REPLY_TEMPLATE_IDS } from "./email/templates.js";

export const leadAdminListQuery = adminListQuery(["createdAt", "updatedAt", "name", "status"] as const).extend({
  status: z.enum(LEAD_STATUSES).optional(),
  type: z.enum(LEAD_TYPES).optional(),
  assignee: z.string().trim().max(120).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

/** Admins can change the pipeline stage, assignee and internal notes; submitted data is read-only. */
export const leadUpdateSchema = z
  .object({
    status: z.enum(LEAD_STATUSES),
    notes: text(5000),
    assignee: text(120),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Nothing to update" });

export const leadReplySchema = z.object({
  templateId: z
    .string()
    .optional()
    .transform((v) => (v && REPLY_TEMPLATE_IDS.has(v) ? v : "custom")),
  subject: z
    .string()
    .transform((s) => s.replace(/[\r\n]+/g, " ").trim())
    .pipe(z.string().min(1, "Subject is required").max(200, "Must be at most 200 characters")),
  message: z.string().trim().min(1, "Message is required").max(10_000, "Must be at most 10,000 characters"),
  includeSummary: z.boolean().default(false),
  cta: z
    .string()
    .nullish()
    .transform((v) => (v?.trim() ? v.trim().slice(0, 60) : null)),
});
export type LeadReplyInput = z.output<typeof leadReplySchema>;
