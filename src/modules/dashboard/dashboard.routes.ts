import { Router } from "express";
import { ok } from "../../shared/http/response.js";
import { dashboardService } from "./dashboard.service.js";

export const dashboardAdminRouter = Router();

dashboardAdminRouter.get("/", async (_req, res) => {
  ok(res, await dashboardService.summary());
});
