import { beforeAll, describe, expect, it } from "vitest";
import { api, bearer, login, tokenFor } from "../helpers/app.js";

let auth: Record<string, string>;
beforeAll(async () => {
  auth = bearer(await login());
});

describe("admin content CRUD (projects)", () => {
  it("stores the case-study fields with their own shapes", async () => {
    const body = {
      title: "Case Study",
      headline: "Case Study – A Platform",
      year: "2025",
      overview: ["First paragraph.", "  ", "Second paragraph."],
      technologies: ["Next.js"],
      features: [{ title: "Fast", description: "Loads quickly." }],
      gallery: [{ src: "/images/x/one.png", alt: "Home screen" }],
      seoDescription: "Short summary.",
    };
    const res = await api().post("/api/v1/admin/projects").set(auth).send(body).expect(201);
    expect(res.body.data).toMatchObject({ ...body, overview: ["First paragraph.", "Second paragraph."], client: "" });
    await api().patch(`/api/v1/admin/projects/${res.body.data.id}`).set(auth).send({ year: "25" }).expect(422);
    await api().patch(`/api/v1/admin/projects/${res.body.data.id}`).set(auth).send({ gallery: [{ src: "", alt: "x" }] }).expect(422);
    await api().patch(`/api/v1/admin/projects/${res.body.data.id}`).set(auth).send({ features: [{ title: "", description: "x" }] }).expect(422);
    await api().delete(`/api/v1/admin/projects/${res.body.data.id}`).set(auth).expect(204);
  });

  it("creates with defaults, derives the slug and appends to the manual order", async () => {
    const res = await api().post("/api/v1/admin/projects").set(auth).send({ title: "Acme Portal", types: ["Web App"] }).expect(201);
    expect(res.body.data).toMatchObject({ slug: "acme-portal", status: "draft", featured: false, order: 16, gallery: [] });
    await api().delete(`/api/v1/admin/projects/${res.body.data.id}`).set(auth).expect(204);
  });

  it("validates input with per-field messages", async () => {
    const res = await api()
      .post("/api/v1/admin/projects")
      .set(auth)
      .send({ title: "", slug: "Bad Slug", types: ["VR"], liveUrl: "javascript:alert(1)", thumbnail: "data:image/png;base64,AAA" })
      .expect(422);
    expect(Object.keys(res.body.error.details.fields).sort()).toEqual(["liveUrl", "slug", "thumbnail", "title", "types.0"]);
  });

  it("rejects duplicate slugs on create and update with 409", async () => {
    const res = await api().post("/api/v1/admin/projects").set(auth).send({ title: "X", slug: "crio" }).expect(409);
    expect(res.body.error.details.fields.slug).toBeDefined();
    const created = await api().post("/api/v1/admin/projects").set(auth).send({ title: "Unique One" }).expect(201);
    await api().patch(`/api/v1/admin/projects/${created.body.data.id}`).set(auth).send({ slug: "gymflex" }).expect(409);
    await api().delete(`/api/v1/admin/projects/${created.body.data.id}`).set(auth).expect(204);
  });

  it("patches only the given fields", async () => {
    const created = await api().post("/api/v1/admin/projects").set(auth).send({ title: "Patch Me", tagline: "Keep me" }).expect(201);
    const { id } = created.body.data;
    const res = await api().patch(`/api/v1/admin/projects/${id}`).set(auth).send({ status: "published", featured: true }).expect(200);
    expect(res.body.data).toMatchObject({ title: "Patch Me", tagline: "Keep me", status: "published", featured: true });
    expect(new Date(res.body.data.updatedAt) >= new Date(created.body.data.updatedAt)).toBe(true);
    await api().delete(`/api/v1/admin/projects/${id}`).set(auth).expect(204);
  });

  it("duplicates as a draft with a unique slug", async () => {
    const list = await api().get("/api/v1/admin/projects?q=gymflex").set(auth).expect(200);
    const source = list.body.data[0];
    const a = await api().post(`/api/v1/admin/projects/${source.id}/duplicate`).set(auth).expect(201);
    const b = await api().post(`/api/v1/admin/projects/${source.id}/duplicate`).set(auth).expect(201);
    expect(a.body.data).toMatchObject({ title: "Gymflex (copy)", slug: "gymflex-copy", status: "draft", featured: false });
    expect(b.body.data.slug).toBe("gymflex-copy-2");
    const del = await api().post("/api/v1/admin/projects/bulk-delete").set(auth).send({ ids: [a.body.data.id, b.body.data.id] }).expect(200);
    expect(del.body.data.deleted).toHaveLength(2);
  });

  it("lists with filters, search, sort and pagination (drafts included)", async () => {
    const res = await api().get("/api/v1/admin/projects?type=UI/UX&sort=-title&limit=3").set(auth).expect(200);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 3 });
    const titles = res.body.data.map((p: { title: string }) => p.title);
    expect(titles).toEqual([...titles].sort().reverse());
    await api().get("/api/v1/admin/projects?sort=password").set(auth).expect(422);
  });

  it("returns 404 for unknown ids and 422 for malformed ids", async () => {
    await api().get("/api/v1/admin/projects/00000000-0000-4000-8000-000000000000").set(auth).expect(404);
    await api().get("/api/v1/admin/projects/not-a-uuid").set(auth).expect(422);
  });
});

describe("admin reorder (FAQs)", () => {
  it("persists a new manual order", async () => {
    const list = await api().get("/api/v1/admin/faqs?pageSlug=health-tech&sort=order").set(auth).expect(200);
    const ids = list.body.data.map((f: { id: string }) => f.id).reverse();
    await api().put("/api/v1/admin/faqs/reorder").set(auth).send({ ids }).expect(200, { data: { updated: 4 } });
    const pub = await api().get("/api/v1/faqs?pageSlug=health-tech").expect(200);
    expect(pub.body.data.map((f: { id: string }) => f.id)).toEqual(ids);
    await api().put("/api/v1/admin/faqs/reorder").set(auth).send({ ids: [ids[0], ids[0]] }).expect(422);
  });
});

describe("admin insights", () => {
  it("estimates read time and keeps the publish time", async () => {
    const body = Array.from({ length: 660 }, () => "word").join(" ");
    const res = await api()
      .post("/api/v1/admin/insights")
      .set(auth)
      .send({ title: "Long Read", category: "Startups", excerpt: "E", body, publishedAt: "2026-01-05T10:00:00.000Z" })
      .expect(201);
    expect(res.body.data).toMatchObject({ slug: "long-read", readTime: 3, publishedAt: "2026-01-05T10:00:00.000Z", author: "VELOC Team" });
    await api().delete(`/api/v1/admin/insights/${res.body.data.id}`).set(auth).expect(204);
  });

  it("accepts a plain date as 12:00 UTC", async () => {
    const res = await api().post("/api/v1/admin/insights").set(auth).send({ title: "Date Only", category: "Startups", excerpt: "E", publishedAt: "2026-02-01" }).expect(201);
    expect(res.body.data.publishedAt).toBe("2026-02-01T12:00:00.000Z");
    await api().delete(`/api/v1/admin/insights/${res.body.data.id}`).set(auth).expect(204);
  });

  it("only schedules posts for a future time", async () => {
    const past = new Date(Date.now() - 60_000).toISOString();
    const future = new Date(Date.now() + 3_600_000).toISOString();
    const bad = await api().post("/api/v1/admin/insights").set(auth).send({ title: "Late", category: "Startups", excerpt: "E", status: "scheduled", publishedAt: past }).expect(422);
    expect(bad.body.error.details.fields.publishedAt).toBeDefined();
    const ok = await api().post("/api/v1/admin/insights").set(auth).send({ title: "Soon", category: "Startups", excerpt: "E", status: "scheduled", publishedAt: future }).expect(201);
    await api().patch(`/api/v1/admin/insights/${ok.body.data.id}`).set(auth).send({ status: "scheduled", publishedAt: past }).expect(422);
    await api().delete(`/api/v1/admin/insights/${ok.body.data.id}`).set(auth).expect(204);
  });
});

describe("roles", () => {
  it("lets viewers read but not write", async () => {
    const viewer = bearer(await tokenFor("viewer"));
    await api().get("/api/v1/admin/testimonials").set(viewer).expect(200);
    await api().post("/api/v1/admin/testimonials").set(viewer).send({ name: "A", company: "B", quote: "C" }).expect(403);
  });

  it("lets editors manage content", async () => {
    const editor = bearer(await tokenFor("editor"));
    const res = await api().post("/api/v1/admin/testimonials").set(editor).send({ name: "Ann", company: "Co", quote: "Great", rating: 4 }).expect(201);
    expect(res.body.data).toMatchObject({ rating: 4, showOn: ["home"], status: "draft", order: 6 });
    await api().delete(`/api/v1/admin/testimonials/${res.body.data.id}`).set(editor).expect(204);
  });
});
