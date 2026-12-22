import { z } from "zod";
import { PROJECT_TYPES, PUBLISH_STATUSES, SERVICE_NAMES } from "../../config/constants.js";
import { adminListQuery } from "../../shared/crud/list-query.js";
import { imageUrl, link, queryBool, requiredText, slug, stringList, text } from "../../shared/http/schemas.js";
import { slugify } from "../../shared/utils/strings.js";

const feature = z.object({
  title: requiredText(120, "Feature title"),
  description: text(600),
});

const image = z.object({
  src: imageUrl().refine((v) => v !== "", "Add the image"),
  alt: text(300),
});

/** Paragraphs: blank ones are dropped. */
const paragraphs = z.array(text(3000)).max(12).transform((list) => list.filter(Boolean));

const shape = {
  title: requiredText(160, "Title"),
  slug: slug(),
  tagline: text(200),
  headline: text(200),
  summary: text(600),
  year: z.string().trim().regex(/^(\d{4})?$/, "Use a 4-digit year, e.g. 2025"),
  client: text(120),
  heroVideo: link(),
  overview: paragraphs,
  technologies: stringList(20, 60),
  features: z.array(feature).max(12),
  seoTitle: text(70),
  seoDescription: text(200),
  label: text(80),
  category: text(80),
  types: z.array(z.enum(PROJECT_TYPES)).max(PROJECT_TYPES.length).transform((v) => [...new Set(v)]),
  services: z.array(z.enum(SERVICE_NAMES)).max(SERVICE_NAMES.length).transform((v) => [...new Set(v)]),
  thumbnail: imageUrl(),
  gallery: z.array(image).max(30),
  challenge: text(5000),
  delivered: text(5000),
  liveUrl: link(),
  featured: z.boolean(),
  order: z.number().int().min(0).max(100_000),
  status: z.enum(PUBLISH_STATUSES),
};

export const projectCreateSchema = z
  .object({
    ...shape,
    slug: shape.slug.optional(),
    tagline: shape.tagline.default(""),
    headline: shape.headline.default(""),
    summary: shape.summary.default(""),
    year: shape.year.default(""),
    client: shape.client.default(""),
    heroVideo: shape.heroVideo.default(""),
    overview: shape.overview.default([]),
    technologies: shape.technologies.default([]),
    features: shape.features.default([]),
    seoTitle: shape.seoTitle.default(""),
    seoDescription: shape.seoDescription.default(""),
    label: shape.label.default(""),
    category: shape.category.default(""),
    types: shape.types.default([]),
    services: shape.services.default([]),
    thumbnail: shape.thumbnail.default(""),
    gallery: shape.gallery.default([]),
    challenge: shape.challenge.default(""),
    delivered: shape.delivered.default(""),
    liveUrl: shape.liveUrl.default(""),
    featured: shape.featured.default(false),
    order: shape.order.default(0),
    status: shape.status.default("draft"),
  })
  .transform((p) => ({ ...p, slug: p.slug || slugify(p.title) }));

export const projectUpdateSchema = z.object(shape).partial();

export const projectAdminListQuery = adminListQuery(["title", "order", "createdAt", "updatedAt"] as const).extend({
  status: z.enum(PUBLISH_STATUSES).optional(),
  type: z.enum(PROJECT_TYPES).optional(),
  service: z.enum(SERVICE_NAMES).optional(),
  featured: queryBool,
});

export const projectPublicListQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
  type: z.enum(PROJECT_TYPES).optional(),
  service: z.enum(SERVICE_NAMES).optional(),
  featured: queryBool,
});
