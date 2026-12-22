/*
 * Builds the standard admin REST router for a resource:
 *
 *   GET    /             list (filters, search, sort, pagination)
 *   GET    /:id          read one
 *   POST   /             create                       (editor+)
 *   PATCH  /:id          partial update               (editor+)
 *   DELETE /:id          delete one                   (editor+)
 *   POST   /bulk-delete  { ids } delete many          (editor+)
 *   POST   /:id/duplicate  copy as draft              (editor+)
 *   PUT    /reorder      { ids } manual order         (editor+, orderable resources)
 */
import { Router, type Request, type Response } from "express";
import type { z } from "zod";
import { requireRole } from "../../modules/auth/auth.middleware.js";
import { created, noContent, ok } from "../http/response.js";
import { idParam, idsBody, reorderBody } from "../http/schemas.js";
import { parse } from "../http/validate.js";
import { pageMeta } from "../utils/pagination.js";
import type { Where } from "../utils/sql.js";
import type { AdminListQuery, CrudService } from "./crud.service.js";
import type { BaseEntity, EntityInput } from "./crud.types.js";

interface CrudRouterOptions<T extends BaseEntity, Q extends AdminListQuery> {
  service: CrudService<T>;
  createSchema: z.ZodType<EntityInput<T>>;
  updateSchema: z.ZodType<Partial<EntityInput<T>>>;
  listQuerySchema: z.ZodType<Q>;
  /** Turns validated list query params into SQL filters. */
  buildFilters: (query: Q) => Where;
}

export function createAdminCrudRouter<T extends BaseEntity, Q extends AdminListQuery>(opts: CrudRouterOptions<T, Q>) {
  const { service } = opts;
  const router = Router();
  const canEdit = requireRole("editor");
  const id = (req: Request) => parse(idParam, req.params).id;

  router.get("/", async (req: Request, res: Response) => {
    const query = parse(opts.listQuerySchema, req.query);
    const { items, total } = await service.list(opts.buildFilters(query), query);
    ok(res, items, pageMeta(query.page, query.limit, total));
  });

  router.get("/:id", async (req, res) => {
    ok(res, await service.get(id(req)));
  });

  router.post("/", canEdit, async (req, res) => {
    created(res, await service.create(parse(opts.createSchema, req.body)));
  });

  router.post("/bulk-delete", canEdit, async (req, res) => {
    ok(res, await service.remove(parse(idsBody, req.body).ids));
  });

  router.put("/reorder", canEdit, async (req, res) => {
    ok(res, await service.reorder(parse(reorderBody, req.body).ids));
  });

  router.patch("/:id", canEdit, async (req, res) => {
    ok(res, await service.update(id(req), parse(opts.updateSchema, req.body)));
  });

  router.delete("/:id", canEdit, async (req, res) => {
    await service.remove([id(req)]);
    noContent(res);
  });

  router.post("/:id/duplicate", canEdit, async (req, res) => {
    created(res, await service.duplicate(id(req)));
  });

  return router;
}
