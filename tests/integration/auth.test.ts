import { describe, expect, it } from "vitest";
import { api, bearer, login, OWNER, tokenFor } from "../helpers/app.js";

describe("auth", () => {
  it("signs in, sets an HttpOnly session cookie and returns the user", async () => {
    const res = await api().post("/api/v1/auth/login").send(OWNER).expect(200);
    expect(res.body.data.user).toMatchObject({ email: OWNER.email, role: "owner" });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    const cookie = String(res.headers["set-cookie"]);
    expect(cookie).toMatch(/veloc_admin_session=/);
    expect(cookie).toMatch(/HttpOnly/i);

    const me = await api().get("/api/v1/auth/me").set("Cookie", cookie.split(";")[0]!).expect(200);
    expect(me.body.data.user.email).toBe(OWNER.email);
  });

  it("rejects wrong credentials with a generic message", async () => {
    const res = await api().post("/api/v1/auth/login").send({ email: OWNER.email, password: "nope" }).expect(401);
    expect(res.body.error.message).toBe("Incorrect email or password");
    await api().post("/api/v1/auth/login").send({ email: "ghost@veloc.test", password: "nope" }).expect(401);
  });

  it("validates the login body", async () => {
    const res = await api().post("/api/v1/auth/login").send({ email: "bad" }).expect(422);
    expect(res.body.error.details.fields).toMatchObject({ email: expect.any(String), password: expect.any(String) });
  });

  it("rejects missing, malformed and tampered tokens", async () => {
    await api().get("/api/v1/admin/projects").expect(401);
    await api().get("/api/v1/admin/projects").set(bearer("not-a-jwt")).expect(401);
    const token = await login();
    await api().get("/api/v1/admin/projects").set(bearer(token.slice(0, -2) + "xx")).expect(401);
  });

  it("blocks cookie-authenticated writes from foreign origins (CSRF)", async () => {
    const res = await api().post("/api/v1/auth/login").send(OWNER);
    const cookie = String(res.headers["set-cookie"]).split(";")[0]!;
    await api().post("/api/v1/admin/faqs").set("Cookie", cookie).set("Origin", "https://evil.example").send({}).expect(403);
    await api()
      .post("/api/v1/admin/faqs")
      .set("Cookie", cookie)
      .set("Origin", "http://localhost:3000")
      .send({ question: "Q?", answer: "A", page: "general" })
      .expect(201);
  });

  it("logs out (clears the cookie) even with a missing, foreign or invalid session", async () => {
    for (const cookie of [undefined, "veloc_admin_session=not-a-real-token"]) {
      const req = api().post("/api/v1/auth/logout").set("Origin", "http://elsewhere.test");
      if (cookie) req.set("Cookie", cookie);
      const res = await req.expect(204);
      expect(String(res.headers["set-cookie"])).toMatch(/veloc_admin_session=;/);
    }
    // Revoking every session still needs a signed-in request.
    await api().post("/api/v1/auth/logout?everywhere=true").expect(401);
  });

  it("changing the password revokes existing sessions", async () => {
    const editor = await tokenFor("editor", "pwchange");
    await api()
      .patch("/api/v1/auth/password")
      .set(bearer(editor))
      .send({ currentPassword: "wrong", newPassword: "brand-new-pass-1" })
      .expect(422);
    const res = await api()
      .patch("/api/v1/auth/password")
      .set(bearer(editor))
      .send({ currentPassword: "pwchange-password-1", newPassword: "brand-new-pass-1" })
      .expect(200);
    await api().get("/api/v1/auth/me").set(bearer(editor)).expect(401);
    await api().get("/api/v1/auth/me").set(bearer(res.body.data.token)).expect(200);
  });
});
