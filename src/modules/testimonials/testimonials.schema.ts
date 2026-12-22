import { z } from "zod";
import { PUBLISH_STATUSES, TESTIMONIAL_PLACEMENTS } from "../../config/constants.js";
import { adminListQuery } from "../../shared/crud/list-query.js";
import { imageUrl, requiredText, text } from "../../shared/http/schemas.js";

const shape = {
  name: requiredText(120, "Client name"),
  role: text(120),
  company: requiredText(160, "Company"),
  quote: requiredText(600, "Quote"),
  avatar: imageUrl(),
  rating: z.number().int().min(1, "Minimum is 1").max(5, "Maximum is 5"),
  showOn: z.array(z.enum(TESTIMONIAL_PLACEMENTS)).max(TESTIMONIAL_PLACEMENTS.length).transform((v) => [...new Set(v)]),
  order: z.number().int().min(0).max(100_000),
  status: z.enum(PUBLISH_STATUSES),
};

export const testimonialCreateSchema = z.object({
  ...shape,
  role: shape.role.default(""),
  avatar: shape.avatar.default(""),
  rating: shape.rating.default(5),
  showOn: shape.showOn.default(["home"]),
  order: shape.order.default(0),
  status: shape.status.default("draft"),
});

export const testimonialUpdateSchema = z.object(shape).partial();

export const testimonialAdminListQuery = adminListQuery(["name", "company", "order", "createdAt"] as const).extend({
  status: z.enum(PUBLISH_STATUSES).optional(),
  showOn: z.enum(TESTIMONIAL_PLACEMENTS).optional(),
});

export const testimonialPublicQuery = z.object({
  showOn: z.enum(TESTIMONIAL_PLACEMENTS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
