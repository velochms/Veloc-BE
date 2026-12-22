import { query } from "../../database/pool.js";
import { createRepository } from "../../shared/crud/crud.repository.js";
import type { Insight } from "./insights.types.js";

export const insightsRepository = {
  ...createRepository<Insight>({
    table: "insights",
    label: "Blog post",
    columns: {
      title: "title",
      slug: "slug",
      category: "category",
      excerpt: "excerpt",
      body: "body",
      coverImage: "cover_image",
      author: "author",
      publishedAt: "published_at",
      readTime: "read_time",
      tags: "tags",
      featured: "featured",
      status: "status",
      seoTitle: "seo_title",
      seoDescription: "seo_description",
    },
    searchColumns: ["title", "excerpt", "category", "array_to_string(tags, ' ')"],
    sortable: { title: "title", publishedAt: "published_at", createdAt: "created_at", updatedAt: "updated_at" },
    defaultOrder: "published_at DESC, created_at DESC",
    slugField: "slug",
    titleField: "title",
  }),

  /** Switches scheduled posts whose time has come to "published". Returns their slugs. */
  async publishDueScheduled() {
    const { rows } = await query<{ slug: string }>(
      "UPDATE insights SET status = 'published' WHERE status = 'scheduled' AND published_at <= now() RETURNING slug",
    );
    return rows.map((r) => r.slug);
  },

  /** Categories that have at least one live article, with counts. */
  async liveCategories() {
    const { rows } = await query<{ category: string; count: number }>(
      `SELECT category, count(*) AS count FROM insights WHERE ${LIVE_SQL} GROUP BY category ORDER BY count DESC, category`,
    );
    return rows;
  },
};

/**
 * An article is live when it is published, or scheduled and its publish time has passed.
 * The time check makes a scheduled post visible at the exact minute, even before the
 * scheduler (below) has switched its status to "published".
 */
export const LIVE_SQL = "(status = 'published' OR (status = 'scheduled' AND published_at <= now()))";
