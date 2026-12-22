import type { z } from "zod";
import { createCrudService } from "../../shared/crud/crud.service.js";
import { Errors } from "../../shared/errors/app-error.js";
import { Where } from "../../shared/utils/sql.js";
import { projectsRepository as repo } from "./projects.repository.js";
import type { projectAdminListQuery, projectPublicListQuery } from "./projects.schema.js";

export const projectsAdminService = createCrudService(repo);

export const projectAdminFilters = (q: z.output<typeof projectAdminListQuery>) =>
  new Where()
    .search(repo.def.searchColumns, q.q)
    .eq("status", q.status)
    .has("types", q.type)
    .has("services", q.service)
    .eq("featured", q.featured);

/** Read-only queries for the website: published items only. */
export const projectsPublicService = {
  list(q: z.output<typeof projectPublicListQuery>) {
    const where = new Where().eq("status", "published").has("types", q.type).has("services", q.service).eq("featured", q.featured);
    return repo.findMany(where, { limit: q.limit, offset: (q.page - 1) * q.limit });
  },

  async getBySlug(slug: string) {
    const project = await repo.findOne(new Where().eq("status", "published").eq("slug", slug));
    if (!project) throw Errors.notFound("Project");
    // "More projects": others sharing a type, falling back to the general order.
    const where = new Where().eq("status", "published").raw("id <> ?", project.id);
    const types = where.next(project.types);
    const related = await repo.findMany(where, {
      limit: 3,
      order: `CASE WHEN types && ${types}::text[] THEN 0 ELSE 1 END, sort_order`,
    });
    // "Up Next": the following project in display order, wrapping to the first.
    const after = new Where().eq("status", "published").raw("id <> ?", project.id);
    const position = after.next(project.order);
    const next = await repo.findMany(after, { limit: 1, order: `CASE WHEN sort_order > ${position} THEN 0 ELSE 1 END, sort_order, created_at` });
    const n = next.items[0];
    return { ...project, related: related.items, next: n ? { slug: n.slug, title: n.title, headline: n.headline, thumbnail: n.thumbnail } : null };
  },
};
