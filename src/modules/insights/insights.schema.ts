import { z } from "zod";
import { INSIGHT_CATEGORIES, INSIGHT_STATUSES } from "../../config/constants.js";
import { adminListQuery } from "../../shared/crud/list-query.js";
import { imageUrl, queryBool, requiredText, slug, stringList, text } from "../../shared/http/schemas.js";
import { slugify } from "../../shared/utils/strings.js";

/**
 * Publish moment as an ISO date-time with a time zone ("2026-12-24T10:30:00.000Z" or
 * "...+05:30"). A plain "YYYY-MM-DD" is still accepted and means 12:00 UTC that day.
 */
const publishTime = z.preprocess(
  (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? `${v}T12:00:00.000Z` : v),
  z.iso.datetime({ offset: true, message: "Use a date and time, e.g. 2026-12-24T10:30:00+05:30" }),
);

const SCHEDULE_IN_PAST = "Choose a future date and time to schedule this post, or publish it now";
const isPast = (iso: string) => new Date(iso).getTime() <= Date.now();

/** Reading time at ~220 words per minute. */
export const estimateReadTime = (body: string) =>
  Math.max(1, Math.round(body.trim().split(/\s+/).filter(Boolean).length / 220));

const shape = {
  title: requiredText(160, "Title"),
  slug: slug(),
  category: z.enum(INSIGHT_CATEGORIES, "Choose a category"),
  excerpt: requiredText(400, "Excerpt"),
  body: text(200_000),
  coverImage: imageUrl(),
  author: text(120),
  publishedAt: publishTime,
  readTime: z.number().int().min(1, "Minimum is 1").max(600),
  tags: stringList(20, 40),
  featured: z.boolean(),
  status: z.enum(INSIGHT_STATUSES),
  seoTitle: text(70),
  seoDescription: text(200),
};

export const insightCreateSchema = z
  .object({
    ...shape,
    slug: shape.slug.optional(),
    body: shape.body.default(""),
    coverImage: shape.coverImage.default(""),
    author: shape.author.default("VELOC Team"),
    publishedAt: shape.publishedAt.optional(),
    readTime: shape.readTime.optional(),
    tags: shape.tags.default([]),
    featured: shape.featured.default(false),
    status: shape.status.default("draft"),
    seoTitle: shape.seoTitle.default(""),
    seoDescription: shape.seoDescription.default(""),
  })
  .refine((p) => !(p.status === "scheduled" && (!p.publishedAt || isPast(p.publishedAt))), { message: SCHEDULE_IN_PAST, path: ["publishedAt"] })
  .transform((p) => ({
    ...p,
    slug: p.slug || slugify(p.title),
    publishedAt: p.publishedAt ?? new Date().toISOString(),
    readTime: p.readTime ?? estimateReadTime(p.body),
  }));

/** When an update sets both fields, a scheduled time must be in the future. */
export const insightUpdateSchema = z
  .object(shape)
  .partial()
  .refine((p) => !(p.status === "scheduled" && p.publishedAt && isPast(p.publishedAt)), { message: SCHEDULE_IN_PAST, path: ["publishedAt"] });

export const insightAdminListQuery = adminListQuery(["title", "publishedAt", "createdAt", "updatedAt"] as const).extend({
  status: z.enum(INSIGHT_STATUSES).optional(),
  category: z.enum(INSIGHT_CATEGORIES).optional(),
  featured: queryBool,
});

export const insightPublicListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
  q: z.string().trim().max(200).optional(),
  category: z.enum(INSIGHT_CATEGORIES).optional(),
  tag: z.string().trim().max(40).optional(),
  featured: queryBool,
});
