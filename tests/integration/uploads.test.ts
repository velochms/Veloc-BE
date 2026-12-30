import { describe, expect, it } from "vitest";
import { api, bearer, login, tokenFor } from "../helpers/app.js";

// 1×1 transparent PNG
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=", "base64");

describe("uploads", () => {
  it("stores an image and serves it from /uploads", async () => {
    const auth = bearer(await login());
    const res = await api().post("/api/v1/admin/uploads").set(auth).attach("file", PNG, { filename: "pixel.png", contentType: "image/png" }).expect(201);
    expect(res.body.data).toMatchObject({ mimeType: "image/png", size: PNG.length });
    expect(res.body.data.url).toMatch(/^http:\/\/api\.test\/uploads\/\d{4}\/\d{2}\/[0-9a-f-]{36}\.png$/);
    const path = new URL(res.body.data.url).pathname;
    const file = await api().get(path).expect(200);
    expect(file.headers["content-type"]).toBe("image/png");
    expect(file.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("rejects non-images regardless of the declared type", async () => {
    const auth = bearer(await login());
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const res = await api().post("/api/v1/admin/uploads").set(auth).attach("file", svg, { filename: "x.png", contentType: "image/png" }).expect(422);
    expect(res.body.error.details.fields.file).toBeDefined();
    await api().post("/api/v1/admin/uploads").set(auth).expect(422);
  });

  it("stores an MP4 video and serves it with range support", async () => {
    const auth = bearer(await login());
    // Minimal ISO-BMFF header: an "ftyp" box with the "isom" brand, then filler.
    const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from("ftypisom\0\0\x02\0isomiso2", "latin1"), Buffer.alloc(64)]);
    const res = await api().post("/api/v1/admin/uploads/video").set(auth).attach("file", mp4, { filename: "clip.mp4", contentType: "video/mp4" }).expect(201);
    expect(res.body.data).toMatchObject({ mimeType: "video/mp4", size: mp4.length });
    expect(res.body.data.url).toMatch(/\.mp4$/);
    const file = await api().get(new URL(res.body.data.url).pathname).set("Range", "bytes=0-7").expect(206);
    expect(file.headers["content-type"]).toBe("video/mp4");
  });

  it("stores a WebM video and rejects images and QuickTime on the video endpoint", async () => {
    const auth = bearer(await login());
    const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x82, 0x84]), Buffer.from("webm"), Buffer.alloc(32)]);
    const ok = await api().post("/api/v1/admin/uploads/video").set(auth).attach("file", webm, "clip.webm").expect(201);
    expect(ok.body.data.mimeType).toBe("video/webm");
    await api().post("/api/v1/admin/uploads/video").set(auth).attach("file", PNG, "pixel.png").expect(422);
    const mov = Buffer.concat([Buffer.from([0, 0, 0, 0x14]), Buffer.from("ftypqt  ", "latin1"), Buffer.alloc(32)]);
    const bad = await api().post("/api/v1/admin/uploads/video").set(auth).attach("file", mov, "clip.mov").expect(422);
    expect(bad.body.error.details.fields.file).toMatch(/MP4 or WebM/);
  });

  it("reports server-side uploads when Vercel Blob is not configured", async () => {
    const auth = bearer(await login());
    const res = await api().get("/api/v1/admin/uploads/config").set(auth).expect(200);
    expect(res.body.data).toEqual({ mode: "server", storage: "disk", maxImageMb: 5, maxVideoMb: 50 });
    await api()
      .post("/api/v1/admin/uploads/client")
      .set(auth)
      .send({ type: "blob.generate-client-token", payload: { pathname: "uploads/2026/12/x.png", clientPayload: null, multipart: false } })
      .expect(503);
  });

  it("requires an editor", async () => {
    const viewer = bearer(await tokenFor("viewer"));
    await api().post("/api/v1/admin/uploads/video").set(viewer).attach("file", PNG, "x.mp4").expect(403);
    await api().post("/api/v1/admin/uploads").set(viewer).attach("file", PNG, "pixel.png").expect(403);
  });
});
