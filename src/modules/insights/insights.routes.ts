import { Router } from "express";
import { createAdminCrudRouter } from "../../shared/crud/crud.router.js";
import { ok, publicCache } from "../../shared/http/response.js";
import { slugParam } from "../../shared/http/schemas.js";
import { parse } from "../../shared/http/validate.js";
import { pageMeta } from "../../shared/utils/pagination.js";
import { insightAdminListQuery, insightCreateSchema, insightPublicListQuery, insightUpdateSchema } from "./insights.schema.js";
import { insightAdminFilters, insightsAdminService, insightsPublicService } from "./insights.service.js";

export const insightsAdminRouter = createAdminCrudRouter({
  service: insightsAdminService,
  createSchema: insightCreateSchema,
  updateSchema: insightUpdateSchema,
  listQuerySchema: insightAdminListQuery,
  buildFilters: insightAdminFilters,
});

export const insightsPublicRouter = Router();

insightsPublicRouter.get("/", async (req, res) => {
  const q = parse(insightPublicListQuery, req.query);
  const { items, total } = await insightsPublicService.list(q);
  publicCache(res);
  ok(res, items, pageMeta(q.page, q.limit, total));
});

insightsPublicRouter.get("/categories", async (_req, res) => {
  publicCache(res, 300);
  ok(res, await insightsPublicService.categories());
});

insightsPublicRouter.get("/:slug", async (req, res) => {
  const { slug } = parse(slugParam, req.params);
  publicCache(res);
  ok(res, await insightsPublicService.getBySlug(slug));
});
