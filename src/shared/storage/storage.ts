/*
 * File storage behind a small interface. The local-disk driver suits a single server or a
 * mounted volume; for multiple instances or serverless hosting, add an S3/R2/GCS driver that
 * implements `StorageDriver` and select it here.
 */
import { mkdir, unlink, writeFile } from "node:fs/promises";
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

export const storage: StorageDriver = localDriver;
