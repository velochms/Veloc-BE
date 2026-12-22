import { describe, expect, it } from "vitest";
import { pool } from "../../src/database/pool.js";
import { insightsRepository } from "../../src/modules/insights/insights.repository.js";
import { api } from "../helpers/app.js";

describe("public content API", () => {
  it("lists published projects with pagination meta and cache headers", async () => {
    const res = await api().get("/api/v1/projects?limit=5").expect(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta).toEqual({ page: 1, limit: 5, total: 15, totalPages: 3 });
    expect(res.headers["cache-control"]).toMatch(/public/);
    expect(res.body.data[0]).toMatchObject({ title: "Criyo AI", order: 1, liveUrl: "https://criyo.ai" });
  });

  it("filters projects by type and returns a case study with related projects", async () => {
    const res = await api().get("/api/v1/projects?type=Shopify").expect(200);
    expect(res.body.data.map((p: { slug: string }) => p.slug)).toEqual(["wisemeal"]);
    const one = await api().get("/api/v1/projects/gymflex").expect(200);
    expect(one.body.data.title).toBe("Gymflex");
    expect(one.body.data.related).toHaveLength(3);
    expect(one.body.data).toMatchObject({
      headline: "GymFlex – Gym Discovery & Flexible Access Mobile App",
      year: "2024",
      heroVideo: expect.stringContaining("/videos/Gymflex%20app%20ui.mp4"),
      next: { slug: "rydthru", title: "RydThru" },
    });
    expect(one.body.data.overview).toHaveLength(3);
    expect(one.body.data.features[0]).toEqual({ title: "Nearby gym discovery", description: expect.any(String) });
    expect(one.body.data.gallery[0]).toEqual({ src: expect.stringMatching(/gymflex1\.png$/), alt: expect.any(String) });
    await api().get("/api/v1/projects/does-not-exist").expect(404);
    await api().get("/api/v1/projects?type=Nope").expect(422);
  });

  it("hides drafts and future-dated scheduled articles until their date", async () => {
    await pool.query(`INSERT INTO insights (title, slug, category, status, published_at) VALUES
      ('Draft post', 'draft-post', 'Startups', 'draft', CURRENT_DATE - 1),
      ('Future post', 'future-post', 'Startups', 'scheduled', CURRENT_DATE + 3),
      ('Due post', 'due-post', 'Startups', 'scheduled', CURRENT_DATE)`);
    const res = await api().get("/api/v1/insights?limit=50").expect(200);
    const slugs = res.body.data.map((a: { slug: string }) => a.slug);
    expect(slugs).toContain("due-post");
    expect(slugs).not.toContain("draft-post");
    expect(slugs).not.toContain("future-post");
    expect(res.body.data[0].body).toBeUndefined(); // cards omit the article body
    await api().get("/api/v1/insights/future-post").expect(404);
    const article = await api().get("/api/v1/insights/due-post").expect(200);
    expect(article.body.data.related.every((a: { category: string }) => a.category === "Startups")).toBe(true);
  });

  it("goes live at the scheduled minute, and the scheduler marks it published", async () => {
    await pool.query(`INSERT INTO insights (title, slug, category, status, published_at) VALUES
      ('Minute ago', 'minute-ago', 'Startups', 'scheduled', now() - interval '1 minute'),
      ('In an hour', 'in-an-hour', 'Startups', 'scheduled', now() + interval '1 hour'),
      ('Published later date', 'published-later', 'Startups', 'published', now() + interval '1 day')`);
    await api().get("/api/v1/insights/minute-ago").expect(200);
    await api().get("/api/v1/insights/in-an-hour").expect(404);
    await api().get("/api/v1/insights/published-later").expect(200); // "published" is live whatever the date

    const promoted = await insightsRepository.publishDueScheduled();
    expect(promoted).toContain("minute-ago");
    expect(promoted).not.toContain("in-an-hour");
    const { rows } = await pool.query("SELECT slug, status FROM insights WHERE slug IN ('minute-ago', 'in-an-hour') ORDER BY slug");
    expect(rows).toEqual([{ slug: "in-an-hour", status: "scheduled" }, { slug: "minute-ago", status: "published" }]);
  });

  it("filters and searches insights, and lists live categories", async () => {
    const byCategory = await api().get("/api/v1/insights?category=Legal%20Tech").expect(200);
    expect(byCategory.body.data).toHaveLength(1);
    const search = await api().get("/api/v1/insights?q=hipaa").expect(200);
    expect(search.body.data[0].slug).toBe("healthcare-software-development-guide-us-health-tech");
    const cats = await api().get("/api/v1/insights/categories").expect(200);
    expect(cats.body.data).toContainEqual({ category: "Health Tech", count: 1 });
  });

  it("returns testimonials, FAQs and pricing for a page in display order", async () => {
    const t = await api().get("/api/v1/testimonials?showOn=home").expect(200);
    expect(t.body.data.map((x: { order: number }) => x.order)).toEqual([1, 2, 3, 4, 5]);
    const f = await api().get("/api/v1/faqs?pageSlug=health-tech").expect(200);
    expect(f.body.data).toHaveLength(4);
    expect(f.body.data.every((x: { page: string }) => x.page === "health-tech")).toBe(true);
    const p = await api().get("/api/v1/pricing?pageSlug=staff-augmentation").expect(200);
    expect(p.body.data.map((x: { name: string }) => x.name)).toEqual(["Dedicated Developer", "Dedicated Team", "Custom / Enterprise"]);
  });

  it("reports health and unknown routes", async () => {
    await api().get("/health/ready").expect(200, { status: "ready", database: "up" });
    const res = await api().get("/api/v1/unknown").expect(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });
});
