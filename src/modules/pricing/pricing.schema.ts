import { z } from "zod";
import { PRICING_PAGES, PUBLISH_STATUSES } from "../../config/constants.js";
import { adminListQuery } from "../../shared/crud/list-query.js";
import { link, requiredText, stringList, text } from "../../shared/http/schemas.js";

const shape = {
  name: requiredText(120, "Plan name"),
  badge: text(60),
  price: requiredText(60, "Price"),
  period: text(60),
  description: text(1000),
  features: stringList(30, 200),
  ctaLabel: text(60),
  ctaLink: link(),
  page: z.enum(PRICING_PAGES, "Choose a page"),
  highlighted: z.boolean(),
  order: z.number().int().min(0).max(100_000),
  status: z.enum(PUBLISH_STATUSES),
};

export const pricingCreateSchema = z.object({
  ...shape,
  badge: shape.badge.default(""),
  period: shape.period.default(""),
  description: shape.description.default(""),
  features: shape.features.default([]),
  ctaLabel: shape.ctaLabel.default("Get started"),
  ctaLink: shape.ctaLink.default("/contact"),
  highlighted: shape.highlighted.default(false),
  order: shape.order.default(0),
  status: shape.status.default("draft"),
});

export const pricingUpdateSchema = z.object(shape).partial();

export const pricingAdminListQuery = adminListQuery(["name", "order", "createdAt"] as const).extend({
  status: z.enum(PUBLISH_STATUSES).optional(),
  pageSlug: z.enum(PRICING_PAGES).optional(),
});

export const pricingPublicQuery = z.object({ pageSlug: z.enum(PRICING_PAGES).optional() });
