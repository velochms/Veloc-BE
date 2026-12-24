import { readFile } from "node:fs/promises";
import { beforeAll, describe, expect, it } from "vitest";
import { api, bearer, LEADS_KEY, login, tokenFor } from "../helpers/app.js";

let auth: Record<string, string>;
beforeAll(async () => {
  auth = bearer(await login());
});

const submit = (body: object, key = LEADS_KEY) => api().post("/api/v1/leads").set("x-api-key", key).send(body);
/** The fields the website's contact form requires besides name and email. */
const CONTACT = { form: "contact", phone: "+1 415 555 0134", service: "Web Development", subject: "Website rebuild", message: "We would like a quote for a new site." };

describe("lead intake (website)", () => {
  it("requires the API key", async () => {
    await api().post("/api/v1/leads").send({ form: "contact", name: "A", email: "a@b.io" }).expect(401);
    await submit({ form: "contact", name: "A", email: "a@b.io" }, "wrong-key-wrong-key").expect(401);
  });

  it("stores a valid submission and drops honeypot spam", async () => {
    const res = await submit({ ...CONTACT, name: "Lena", email: "lena@acme.io" }).expect(201);
    expect(res.body.data.id).toMatch(/^[0-9a-f-]{36}$/);
    await submit({ form: "contact", name: "Bot", email: "bot@spam.io", website: "x" }).expect(202);
    const list = await api().get("/api/v1/admin/leads?q=bot@spam.io").set(auth).expect(200);
    expect(list.body.data).toHaveLength(0);
  });

  it("rejects invalid JSON and invalid fields", async () => {
    await api().post("/api/v1/leads").set("x-api-key", LEADS_KEY).set("content-type", "application/json").send("{bad").expect(400);
    const res = await submit({ ...CONTACT, name: "", email: "nope" }).expect(422);
    expect(res.body.error.details.fields).toEqual({ name: "Name is required", email: "Email is not valid" });
    const missing = await submit({ form: "contact", name: "A", email: "a@b.io" }).expect(422);
    expect(Object.keys(missing.body.error.details.fields).sort()).toEqual(["message", "phone", "service", "subject"]);
  });
});

describe("leads admin", () => {
  let id: string;

  beforeAll(async () => {
    const res = await submit({
      form: "dedicated-developer", name: "Max Dev", email: "max@ledger.io", teamType: "Dedicated Developer",
      role: "Backend", tech: "Node.js", developerLevel: "Senior", startWindow: "Within 2 weeks",
    }).expect(201);
    id = res.body.data.id;
  });

  it("lists, filters and reads leads with details and replies", async () => {
    const list = await api().get("/api/v1/admin/leads?type=dedicated-developer&status=new").set(auth).expect(200);
    expect(list.body.data.some((l: { id: string }) => l.id === id)).toBe(true);
    const one = await api().get(`/api/v1/admin/leads/${id}`).set(auth).expect(200);
    expect(one.body.data).toMatchObject({ subject: "Dedicated Developer · Backend · Node.js · Senior", replies: [], status: "new" });
    expect(one.body.data.details).toContainEqual({ label: "Start window", value: "Within 2 weeks" });
    expect(one.body.data.ipAddress).toBeUndefined();
  });

  it("updates pipeline fields only", async () => {
    const res = await api()
      .patch(`/api/v1/admin/leads/${id}`)
      .set(auth)
      .send({ status: "qualified", notes: "Strong fit", assignee: "Krinal", email: "hacker@x.io" })
      .expect(200);
    expect(res.body.data).toMatchObject({ status: "qualified", notes: "Strong fit", assignee: "Krinal", email: "max@ledger.io" });
    await api().patch(`/api/v1/admin/leads/${id}`).set(auth).send({ status: "archived" }).expect(422);
    await api().patch(`/api/v1/admin/leads/${id}`).set(auth).send({}).expect(422);
  });

  it("previews and sends a reply (outbox in test), logging it on the lead", async () => {
    const payload = { templateId: "dev-quote", subject: "Your quote\r\n", message: "Hi **Max**,\n\n- one\n- two", includeSummary: true, cta: "Book a call" };
    const preview = await api().post(`/api/v1/admin/leads/${id}/reply/preview`).set(auth).send(payload).expect(200);
    expect(preview.body.data.html).toContain("<strong");
    expect(preview.body.data.html).toContain("Your request");

    const res = await api().post(`/api/v1/admin/leads/${id}/reply`).set(auth).send(payload).expect(201);
    expect(res.body.data.mode).toBe("outbox");
    expect(res.body.data.lead.replies).toHaveLength(1);
    expect(res.body.data.lead.replies[0]).toMatchObject({ subject: "Your quote", templateId: "dev-quote", sentBy: "VELOC Owner", mode: "outbox" });

    await api().post(`/api/v1/admin/leads/${id}/reply`).set(auth).send({ subject: "", message: "" }).expect(422);
  });

  it("moves a new lead to contacted on first reply", async () => {
    const created = await submit({ ...CONTACT, name: "New One", email: "new@one.io" }).expect(201);
    const res = await api()
      .post(`/api/v1/admin/leads/${created.body.data.id}/reply`)
      .set(auth)
      .send({ subject: "Hello", message: "Thanks!" })
      .expect(201);
    expect(res.body.data.lead.status).toBe("contacted");
    expect(res.body.data.lead.replies[0].templateId).toBe("custom");
  });

  it("escapes client text in the rendered email", async () => {
    const created = await submit({ ...CONTACT, name: "<script>x</script>", email: "xss@one.io", message: "<img src=x> in the message" }).expect(201);
    const res = await api()
      .post(`/api/v1/admin/leads/${created.body.data.id}/reply/preview`)
      .set(auth)
      .send({ subject: "S", message: "<b>hi</b>", includeSummary: true })
      .expect(200);
    expect(res.body.data.html).not.toContain("<img src=x>");
    expect(res.body.data.html).not.toContain("<b>hi</b>");
    expect(res.body.data.html).toContain("&lt;img src=x&gt;");
  });

  it("only admins can delete leads", async () => {
    const editor = bearer(await tokenFor("editor"));
    await api().delete(`/api/v1/admin/leads/${id}`).set(editor).expect(403);
    await api().delete(`/api/v1/admin/leads/${id}`).set(auth).expect(204);
    await api().get(`/api/v1/admin/leads/${id}`).set(auth).expect(404);
  });

  it("summarises leads on the dashboard", async () => {
    const res = await api().get("/api/v1/admin/dashboard").set(auth).expect(200);
    expect(res.body.data.leads.total).toBeGreaterThan(0);
    expect(res.body.data.leads.daily).toHaveLength(30);
    expect(res.body.data.content.projects.published).toBe(15);
    expect(res.headers["cache-control"]).toBe("no-store");
  });
});

describe("outbox", () => {
  it("writes the email file to the storage outbox", async () => {
    const { readdir } = await import("node:fs/promises");
    const path = await import("node:path");
    const dir = path.join(process.env.STORAGE_DIR!, "outbox");
    const files = await readdir(dir);
    expect(files.length).toBeGreaterThan(0);
    const html = await readFile(path.join(dir, files[0]!), "utf8");
    expect(html).toContain("VELOC");
  });
});
