import type { z } from "zod";
import { createCrudService } from "../../shared/crud/crud.service.js";
import { Errors } from "../../shared/errors/app-error.js";
import { Where } from "../../shared/utils/sql.js";
import { LIVE_SQL, insightsRepository as repo } from "./insights.repository.js";
import type { insightAdminListQuery, insightPublicListQuery } from "./insights.schema.js";
import type { Insight } from "./insights.types.js";

export const insightsAdminService = createCrudService(repo);

export const insightAdminFilters = (q: z.output<typeof insightAdminListQuery>) =>
  new Where().search(repo.def.searchColumns, q.q).eq("status", q.status).eq("category", q.category).eq("featured", q.featured);

/** Listing cards don't need the article body. */
const toCard = ({ body: _body, ...card }: Insight) => card;

export const insightsPublicService = {
  async list(q: z.output<typeof insightPublicListQuery>) {
    const where = new Where()
      .raw(LIVE_SQL)
      .search(repo.def.searchColumns, q.q)
      .eq("category", q.category)
      .has("tags", q.tag)
      .eq("featured", q.featured);
    const { items, total } = await repo.findMany(where, { limit: q.limit, offset: (q.page - 1) * q.limit });
    return { items: items.map(toCard), total };
  },

  async getBySlug(slug: string) {
    const article = await repo.findOne(new Where().raw(LIVE_SQL).eq("slug", slug));
    if (!article) throw Errors.notFound("Article");
    const related = await repo.findMany(new Where().raw(LIVE_SQL).raw("id <> ?", article.id).eq("category", article.category), {
      limit: 3,
    });
    return { ...article, related: related.items.map(toCard) };
  },

  categories: () => repo.liveCategories(),
};
