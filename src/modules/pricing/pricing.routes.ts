import { Router } from "express";
import { createAdminCrudRouter } from "../../shared/crud/crud.router.js";
import { createCrudService } from "../../shared/crud/crud.service.js";
import { ok, publicCache } from "../../shared/http/response.js";
import { parse } from "../../shared/http/validate.js";
import { Where } from "../../shared/utils/sql.js";
import { pricingRepository as repo } from "./pricing.repository.js";
import { pricingAdminListQuery, pricingCreateSchema, pricingPublicQuery, pricingUpdateSchema } from "./pricing.schema.js";

export const pricingAdminRouter = createAdminCrudRouter({
  service: createCrudService(repo),
  createSchema: pricingCreateSchema,
  updateSchema: pricingUpdateSchema,
  listQuerySchema: pricingAdminListQuery,
  buildFilters: (q) => new Where().search(repo.def.searchColumns, q.q).eq("status", q.status).eq("page", q.pageSlug),
});

export const pricingPublicRouter = Router();

/** GET /pricing?pageSlug=health-tech — published plans in display order. */
pricingPublicRouter.get("/", async (req, res) => {
  const q = parse(pricingPublicQuery, req.query);
  const { items } = await repo.findMany(new Where().eq("status", "published").eq("page", q.pageSlug), { limit: 100 });
  publicCache(res);
  ok(res, items);
});
