import { Router } from "express";
import { createAdminCrudRouter } from "../../shared/crud/crud.router.js";
import { ok, publicCache } from "../../shared/http/response.js";
import { slugParam } from "../../shared/http/schemas.js";
import { parse } from "../../shared/http/validate.js";
import { pageMeta } from "../../shared/utils/pagination.js";
import { projectAdminListQuery, projectCreateSchema, projectPublicListQuery, projectUpdateSchema } from "./projects.schema.js";
import { projectAdminFilters, projectsAdminService, projectsPublicService } from "./projects.service.js";

export const projectsAdminRouter = createAdminCrudRouter({
  service: projectsAdminService,
  createSchema: projectCreateSchema,
  updateSchema: projectUpdateSchema,
  listQuerySchema: projectAdminListQuery,
  buildFilters: projectAdminFilters,
});

export const projectsPublicRouter = Router();

projectsPublicRouter.get("/", async (req, res) => {
  const q = parse(projectPublicListQuery, req.query);
  const { items, total } = await projectsPublicService.list(q);
  publicCache(res);
  ok(res, items, pageMeta(q.page, q.limit, total));
});

projectsPublicRouter.get("/:slug", async (req, res) => {
  const { slug } = parse(slugParam, req.params);
  publicCache(res);
  ok(res, await projectsPublicService.getBySlug(slug));
});
