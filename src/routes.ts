/*
 * API surface (all under /api/v1):
 *
 *   Public (website) ─ read-only published content + form intake
 *     GET  /projects, /projects/:slug
 *     GET  /testimonials
 *     GET  /insights, /insights/categories, /insights/:slug
 *     GET  /faqs
 *     GET  /pricing
 *     POST /leads                       (x-api-key)
 *
 *   Auth
 *     POST /auth/login, /auth/logout   GET /auth/me   PATCH /auth/password
 *
 *   Admin (signed in) ─ /admin/*
 *     /dashboard, /projects, /testimonials, /insights, /faqs, /pricing, /leads, /uploads
 */
import { Router } from "express";
import { authenticate, verifyOrigin } from "./modules/auth/auth.middleware.js";
import { authRouter } from "./modules/auth/auth.routes.js";
import { dashboardAdminRouter } from "./modules/dashboard/dashboard.routes.js";
import { faqsAdminRouter, faqsPublicRouter } from "./modules/faqs/faqs.routes.js";
import { insightsAdminRouter, insightsPublicRouter } from "./modules/insights/insights.routes.js";
import { leadsAdminRouter, leadsPublicRouter } from "./modules/leads/leads.routes.js";
import { pricingAdminRouter, pricingPublicRouter } from "./modules/pricing/pricing.routes.js";
import { projectsAdminRouter, projectsPublicRouter } from "./modules/projects/projects.routes.js";
import { testimonialsAdminRouter, testimonialsPublicRouter } from "./modules/testimonials/testimonials.routes.js";
import { uploadsAdminRouter } from "./modules/uploads/uploads.routes.js";

export const apiRouter = Router();

/* ---------- public ---------- */
apiRouter.use("/auth", authRouter);
apiRouter.use("/projects", projectsPublicRouter);
apiRouter.use("/testimonials", testimonialsPublicRouter);
apiRouter.use("/insights", insightsPublicRouter);
apiRouter.use("/faqs", faqsPublicRouter);
apiRouter.use("/pricing", pricingPublicRouter);
apiRouter.use("/leads", leadsPublicRouter);

/* ---------- admin ---------- */
const adminRouter = Router();
adminRouter.use(authenticate, verifyOrigin, (_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
adminRouter.use("/dashboard", dashboardAdminRouter);
adminRouter.use("/projects", projectsAdminRouter);
adminRouter.use("/testimonials", testimonialsAdminRouter);
adminRouter.use("/insights", insightsAdminRouter);
adminRouter.use("/faqs", faqsAdminRouter);
adminRouter.use("/pricing", pricingAdminRouter);
adminRouter.use("/leads", leadsAdminRouter);
adminRouter.use("/uploads", uploadsAdminRouter);

apiRouter.use("/admin", adminRouter);
