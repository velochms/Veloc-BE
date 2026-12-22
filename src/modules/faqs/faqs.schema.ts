import { z } from "zod";
import { FAQ_PAGES, PUBLISH_STATUSES } from "../../config/constants.js";
import { adminListQuery } from "../../shared/crud/list-query.js";
import { requiredText } from "../../shared/http/schemas.js";

const shape = {
  question: requiredText(300, "Question"),
  answer: requiredText(5000, "Answer"),
  page: z.enum(FAQ_PAGES, "Choose a page"),
  order: z.number().int().min(0).max(100_000),
  status: z.enum(PUBLISH_STATUSES),
};

export const faqCreateSchema = z.object({
  ...shape,
  order: shape.order.default(0),
  status: shape.status.default("published"),
});

export const faqUpdateSchema = z.object(shape).partial();

/* `page` is the pagination parameter, so the landing-page filter is called `pageSlug`. */
export const faqAdminListQuery = adminListQuery(["question", "order", "createdAt"] as const).extend({
  status: z.enum(PUBLISH_STATUSES).optional(),
  pageSlug: z.enum(FAQ_PAGES).optional(),
});

export const faqPublicQuery = z.object({ pageSlug: z.enum(FAQ_PAGES).optional() });
