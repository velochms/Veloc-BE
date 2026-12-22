import type { InsightStatus } from "../../config/constants.js";
import type { BaseEntity } from "../../shared/crud/crud.types.js";

/** Blog article on /insights (the admin's "Blogs" section). */
export interface Insight extends BaseEntity {
  title: string;
  slug: string;
  category: string;
  excerpt: string;
  /** Markdown. */
  body: string;
  coverImage: string;
  author: string;
  /** ISO date-time. A scheduled post goes live at this moment. */
  publishedAt: string;
  /** Minutes. */
  readTime: number;
  tags: string[];
  featured: boolean;
  status: InsightStatus;
  seoTitle: string;
  seoDescription: string;
}
