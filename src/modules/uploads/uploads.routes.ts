import { Router } from "express";
import multer from "multer";
import { env } from "../../config/env.js";
import { created } from "../../shared/http/response.js";
import { requireRole } from "../auth/auth.middleware.js";
import { uploadsService } from "./uploads.service.js";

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
