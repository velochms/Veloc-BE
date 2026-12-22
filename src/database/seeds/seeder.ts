/*
 * Idempotent seeding: each content table is filled only when it is empty, and the first
 * admin account is created only when no admin exists. Safe to run on every deploy.
 */
import type pg from "pg";
import { env } from "../../config/env.js";
import { adminUsersRepository } from "../../modules/auth/auth.repository.js";
import { hashPassword } from "../../modules/auth/auth.service.js";
import { faqsRepository } from "../../modules/faqs/faqs.repository.js";
import { insightsRepository } from "../../modules/insights/insights.repository.js";
import { pricingRepository } from "../../modules/pricing/pricing.repository.js";
import { projectsRepository } from "../../modules/projects/projects.repository.js";
import { testimonialsRepository } from "../../modules/testimonials/testimonials.repository.js";
import { withTransaction } from "../pool.js";
import * as content from "./content.data.js";
import { sampleLeads } from "./leads.data.js";

/** Development default, matching the admin panel's demo sign-in. Never used in production. */
const DEV_ADMIN_PASSWORD = "veloc@2026";

async function isEmpty(tx: pg.PoolClient, table: string) {
  const { rows } = await tx.query(`SELECT 1 FROM ${table} LIMIT 1`);
  return rows.length === 0;
}

export async function seed(opts: { sampleLeads: boolean }, log: (msg: string) => void = () => {}) {
  await withTransaction(async (tx) => {
    // ---- admin
    if ((await adminUsersRepository.count(tx)) === 0) {
      const password = env.ADMIN_PASSWORD ?? (env.isProd ? undefined : DEV_ADMIN_PASSWORD);
      if (!password) throw new Error("Set ADMIN_PASSWORD to create the first admin account");
      await adminUsersRepository.create(
        { name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, passwordHash: await hashPassword(password), role: "owner" },
        tx,
      );
      log(`Created owner account ${env.ADMIN_EMAIL}${env.ADMIN_PASSWORD ? "" : ` (development password: ${DEV_ADMIN_PASSWORD})`}`);
    }

    // ---- content
    const collections = [
      ["projects", projectsRepository, content.projects],
      ["testimonials", testimonialsRepository, content.testimonials],
      ["insights", insightsRepository, content.insights],
      ["faqs", faqsRepository, content.faqs],
      ["pricing_plans", pricingRepository, content.pricing],
    ] as const;
    for (const [table, repo, items] of collections) {
      if (!(await isEmpty(tx, table))) continue;
      for (const item of items) await (repo.insert as (d: object, db: pg.PoolClient) => Promise<unknown>)(item, tx);
      log(`Seeded ${items.length} ${table}`);
    }

    // ---- sample leads (development only)
    if (opts.sampleLeads && (await isEmpty(tx, "leads"))) {
      for (const l of sampleLeads) {
        await tx.query(
          `INSERT INTO leads (type, name, email, phone, company, stage, subject, service, message, budget, details, source,
                              status, notes, assignee, created_at, updated_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15, now() - make_interval(days => $16), now() - make_interval(days => $16))`,
          [l.type, l.name, l.email, l.phone, l.company, l.stage, l.subject, l.service, l.message, l.budget,
            JSON.stringify(l.details), l.source, l.status, l.notes, l.assignee, l.daysAgo],
        );
      }
      log(`Seeded ${sampleLeads.length} sample leads`);
    }
  });
}
