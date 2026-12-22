import { randomUUID } from "node:crypto";
import { Errors } from "../../shared/errors/app-error.js";
import { storage } from "../../shared/storage/storage.js";

/** Detects the real image type from the file's first bytes (the client's MIME type is not trusted). */
export function sniffImage(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (buf.subarray(0, 6).toString("ascii") === "GIF87a" || buf.subarray(0, 6).toString("ascii") === "GIF89a")
    return { ext: "gif", mime: "image/gif" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP")
    return { ext: "webp", mime: "image/webp" };
  if (buf.subarray(4, 8).toString("ascii") === "ftyp" && /^avi[fs]$/.test(buf.subarray(8, 12).toString("ascii")))
    return { ext: "avif", mime: "image/avif" };
  return null; // SVG is deliberately not accepted: it can carry scripts.
}

/** ISO-BMFF brands that are images or QuickTime, not browser-playable MP4 video. */
const NON_MP4_BRANDS = new Set(["avif", "avis", "heic", "heix", "hevc", "mif1", "msf1", "qt  "]);

/** Detects MP4 or WebM video from the file's first bytes. MOV/MKV are refused: browsers play them unreliably. */
export function sniffVideo(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf.subarray(4, 8).toString("ascii") === "ftyp") {
    return NON_MP4_BRANDS.has(buf.subarray(8, 12).toString("latin1")) ? null : { ext: "mp4", mime: "video/mp4" };
  }
  // EBML header; the DocType ("webm" vs "matroska") sits in the first few dozen bytes.
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return buf.subarray(0, 64).includes("webm", 0, "ascii") ? { ext: "webm", mime: "video/webm" } : null;
  }
  return null;
}

function datedKey(ext: string) {
  const now = new Date();
  return `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${ext}`;
}

export const uploadsService = {
  async saveImage(file: Express.Multer.File | undefined) {
    if (!file) throw Errors.validation({ file: "Choose an image to upload" });
    const type = sniffImage(file.buffer);
    if (!type) throw Errors.validation({ file: "Use a JPG, PNG, WebP, GIF or AVIF image" });
    return storage.put(datedKey(type.ext), file.buffer, type.mime);
  },

  async saveVideo(file: Express.Multer.File | undefined) {
    if (!file) throw Errors.validation({ file: "Choose a video to upload" });
    const type = sniffVideo(file.buffer);
    if (!type) throw Errors.validation({ file: "Use an MP4 or WebM video" });
    return storage.put(datedKey(type.ext), file.buffer, type.mime);
  },
};
