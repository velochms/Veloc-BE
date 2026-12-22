import { Router } from "express";
import { createAdminCrudRouter } from "../../shared/crud/crud.router.js";
import { createCrudService } from "../../shared/crud/crud.service.js";
import { ok, publicCache } from "../../shared/http/response.js";
import { parse } from "../../shared/http/validate.js";
import { Where } from "../../shared/utils/sql.js";
import { testimonialsRepository as repo } from "./testimonials.repository.js";
import {
  testimonialAdminListQuery,
  testimonialCreateSchema,
  testimonialPublicQuery,
  testimonialUpdateSchema,
} from "./testimonials.schema.js";

export const testimonialsAdminRouter = createAdminCrudRouter({
  service: createCrudService(repo),
  createSchema: testimonialCreateSchema,
  updateSchema: testimonialUpdateSchema,
  listQuerySchema: testimonialAdminListQuery,
  buildFilters: (q) => new Where().search(repo.def.searchColumns, q.q).eq("status", q.status).has("show_on", q.showOn),
});

export const testimonialsPublicRouter = Router();

/** GET /testimonials?showOn=home — published, in manual order. */
testimonialsPublicRouter.get("/", async (req, res) => {
  const q = parse(testimonialPublicQuery, req.query);
  const { items } = await repo.findMany(new Where().eq("status", "published").has("show_on", q.showOn), { limit: q.limit });
  publicCache(res);
  ok(res, items);
});
