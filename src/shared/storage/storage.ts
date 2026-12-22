/*
 * File storage behind a small interface:
 *  - Vercel Blob when BLOB_READ_WRITE_TOKEN is set (serverless hosting such as Vercel, where the
 *    disk is read-only and wiped on every deploy);
 *  - the local disk otherwise (development, or a single server with a persistent volume).
 */
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { del, put } from "@vercel/blob";
import path from "node:path";
import { env } from "../../config/env.js";

export interface StoredFile {
  key: string;
  url: string;
  size: number;
  mimeType: string;
}

export interface StorageDriver {
  put(key: string, data: Buffer, mimeType: string): Promise<StoredFile>;
  delete(key: string): Promise<void>;
}

export const UPLOADS_DIR = path.resolve(env.STORAGE_DIR, "uploads");
export const UPLOADS_ROUTE = "/uploads";

const localDriver: StorageDriver = {
  async put(key, data, mimeType) {
    const file = path.join(UPLOADS_DIR, key);
    if (!file.startsWith(UPLOADS_DIR + path.sep)) throw new Error("Invalid storage key");
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data, { flag: "wx" });
    return { key, url: `${env.PUBLIC_URL}${UPLOADS_ROUTE}/${key}`, size: data.length, mimeType };
  },
  async delete(key) {
    const file = path.join(UPLOADS_DIR, key);
    if (!file.startsWith(UPLOADS_DIR + path.sep)) return;
    await unlink(file).catch(() => undefined);
  },
};

/** Blob pathnames live under "uploads/", e.g. uploads/2026/12/<uuid>.png. */
export const BLOB_PREFIX = "uploads/";

const blobDriver: StorageDriver = {
  async put(key, data, mimeType) {
    const blob = await put(`${BLOB_PREFIX}${key}`, data, {
      access: "public",
      contentType: mimeType,
      addRandomSuffix: false, // the key already holds a random UUID
      cacheControlMaxAge: 31_536_000,
    });
    return { key: blob.pathname, url: blob.url, size: data.length, mimeType };
  },
  async delete(key) {
    await del(key).catch(() => undefined);
  },
};

/** True when files go to Vercel Blob; the admin then uploads straight to Blob (see uploads routes). */
export const usesBlob = Boolean(env.BLOB_READ_WRITE_TOKEN);

export const storage: StorageDriver = usesBlob ? blobDriver : localDriver;
