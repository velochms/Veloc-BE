import { Router } from "express";
import { created, noContent, ok } from "../../shared/http/response.js";
import { idParam, idsBody } from "../../shared/http/schemas.js";
import { parse } from "../../shared/http/validate.js";
import { requireLeadsApiKey } from "../../shared/middleware/api-key.js";
import { leadIntakeLimiter } from "../../shared/middleware/rate-limit.js";
import { pageMeta } from "../../shared/utils/pagination.js";
import { requireRole } from "../auth/auth.middleware.js";
import { leadAdminListQuery, leadReplySchema, leadUpdateSchema } from "./leads.schema.js";
import { leadsService } from "./leads.service.js";

/* ---------- website: POST /api/v1/leads ---------- */
export const leadsPublicRouter = Router();

leadsPublicRouter.post("/", leadIntakeLimiter, requireLeadsApiKey, async (req, res) => {
  const result = await leadsService.submit(req.body, { ip: req.ip ?? null, userAgent: req.get("user-agent") ?? "" });
  if (!result.stored) {
    res.status(202).json({ data: { accepted: true } });
    return;
  }
  created(res, { id: result.id });
});

/* ---------- admin: /api/v1/admin/leads ---------- */
export const leadsAdminRouter = Router();
const id = (params: unknown) => parse(idParam, params).id;

leadsAdminRouter.get("/", async (req, res) => {
  const q = parse(leadAdminListQuery, req.query);
  const { items, total } = await leadsService.list(q);
  ok(res, items, pageMeta(q.page, q.limit, total));
});

leadsAdminRouter.get("/:id", async (req, res) => {
  ok(res, await leadsService.get(id(req.params)));
});

leadsAdminRouter.patch("/:id", requireRole("editor"), async (req, res) => {
  ok(res, await leadsService.update(id(req.params), parse(leadUpdateSchema, req.body)));
});

leadsAdminRouter.delete("/:id", requireRole("admin"), async (req, res) => {
  await leadsService.remove([id(req.params)]);
  noContent(res);
});

leadsAdminRouter.post("/bulk-delete", requireRole("admin"), async (req, res) => {
  ok(res, await leadsService.remove(parse(idsBody, req.body).ids));
});

leadsAdminRouter.post("/:id/reply/preview", requireRole("editor"), async (req, res) => {
  ok(res, await leadsService.previewReply(id(req.params), parse(leadReplySchema, req.body), req.user!));
});

leadsAdminRouter.post("/:id/reply", requireRole("editor"), async (req, res) => {
  created(res, await leadsService.reply(id(req.params), parse(leadReplySchema, req.body), req.user!));
});
