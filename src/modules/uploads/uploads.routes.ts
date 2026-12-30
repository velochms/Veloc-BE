import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { Router } from "express";
import multer from "multer";
import { env } from "../../config/env.js";
import { Errors } from "../../shared/errors/app-error.js";
import { created, ok } from "../../shared/http/response.js";
import { BLOB_PREFIX, supportsDirectUpload, usesBlob } from "../../shared/storage/storage.js";
import { requireRole } from "../auth/auth.middleware.js";
import { uploadsService } from "./uploads.service.js";

/** File types the admin may upload straight to Vercel Blob, by extension. */
const DIRECT_TYPES: Record<string, { mime: string; kind: "image" | "video" }> = {
  jpg: { mime: "image/jpeg", kind: "image" },
  png: { mime: "image/png", kind: "image" },
  webp: { mime: "image/webp", kind: "image" },
  gif: { mime: "image/gif", kind: "image" },
  avif: { mime: "image/avif", kind: "image" },
  mp4: { mime: "video/mp4", kind: "video" },
  webm: { mime: "video/webm", kind: "video" },
};
/** uploads/YYYY/MM/<uuid>.<ext>: the same layout as server-side uploads. */
const DIRECT_PATH = new RegExp(`^${BLOB_PREFIX}\\d{4}/\\d{2}/[0-9a-f-]{36}\\.([a-z0-9]+)$`);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_MAX_MB * 1024 * 1024, files: 1 },
});

const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.UPLOAD_VIDEO_MAX_MB * 1024 * 1024, files: 1 },
});

export const uploadsAdminRouter = Router();

/** POST /api/v1/admin/uploads (multipart/form-data, field "file") -> { url, key, size, mimeType } */
uploadsAdminRouter.post("/", requireRole("editor"), upload.single("file"), async (req, res) => {
  created(res, await uploadsService.saveImage(req.file));
});

/** POST /api/v1/admin/uploads/video (multipart/form-data, field "file": MP4 or WebM) -> { url, key, size, mimeType } */
uploadsAdminRouter.post("/video", requireRole("editor"), uploadVideo.single("file"), async (req, res) => {
  created(res, await uploadsService.saveVideo(req.file));
});

/**
 * GET /api/v1/admin/uploads/config -> how the admin should upload.
 * "direct": the browser uploads straight to Vercel Blob (needed on Vercel, whose functions refuse
 * request bodies over 4.5 MB); "server": multipart POST to the routes above.
 */
uploadsAdminRouter.get("/config", (_req, res) => {
  ok(res, {
    mode: supportsDirectUpload ? "direct" : "server",
    storage: usesBlob ? "blob" : "disk",
    maxImageMb: env.UPLOAD_MAX_MB,
    maxVideoMb: env.UPLOAD_VIDEO_MAX_MB,
  });
});

/**
 * POST /api/v1/admin/uploads/client: token endpoint for @vercel/blob/client `upload()`.
 * Only signed-in editors get a token, and only for an image/video path under uploads/ with that
 * type's size limit. No completion callback is used: the admin saves the returned URL itself.
 */
uploadsAdminRouter.post("/client", requireRole("editor"), async (req, res) => {
  if (!supportsDirectUpload) throw Errors.unavailable("Direct uploads are not configured");
  const body = req.body as HandleUploadBody;
  if (body?.type !== "blob.generate-client-token") throw Errors.badRequest("Unsupported upload request");

  const result = await handleUpload({
    body,
    request: req,
    onBeforeGenerateToken: async (pathname) => {
      const ext = DIRECT_PATH.exec(pathname)?.[1];
      const type = ext ? DIRECT_TYPES[ext] : undefined;
      if (!type) throw Errors.validation({ file: "Use a JPG, PNG, WebP, GIF or AVIF image, or an MP4 or WebM video" });
      const maxMb = type.kind === "video" ? env.UPLOAD_VIDEO_MAX_MB : env.UPLOAD_MAX_MB;
      return {
        allowedContentTypes: [type.mime],
        maximumSizeInBytes: maxMb * 1024 * 1024,
        addRandomSuffix: false,
        allowOverwrite: false,
        cacheControlMaxAge: 31_536_000,
        validUntil: Date.now() + 10 * 60_000,
      };
    },
  });
  res.json(result);
});
