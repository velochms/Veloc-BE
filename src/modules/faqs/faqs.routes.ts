import { Router } from "express";
import { createAdminCrudRouter } from "../../shared/crud/crud.router.js";
import { createCrudService } from "../../shared/crud/crud.service.js";
import { ok, publicCache } from "../../shared/http/response.js";
import { parse } from "../../shared/http/validate.js";
import { Where } from "../../shared/utils/sql.js";
import { faqsRepository as repo } from "./faqs.repository.js";
import { faqAdminListQuery, faqCreateSchema, faqPublicQuery, faqUpdateSchema } from "./faqs.schema.js";

export const faqsAdminRouter = createAdminCrudRouter({
  service: createCrudService(repo),
  createSchema: faqCreateSchema,
  updateSchema: faqUpdateSchema,
  listQuerySchema: faqAdminListQuery,
  buildFilters: (q) => new Where().search(repo.def.searchColumns, q.q).eq("status", q.status).eq("page", q.pageSlug),
});

export const faqsPublicRouter = Router();

/** GET /faqs?pageSlug=health-tech — published questions in accordion order. */
faqsPublicRouter.get("/", async (req, res) => {
  const q = parse(faqPublicQuery, req.query);
  const { items } = await repo.findMany(new Where().eq("status", "published").eq("page", q.pageSlug), { limit: 500 });
  publicCache(res);
  ok(res, items);
});
