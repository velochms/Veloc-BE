import type { Response } from "express";
import type { PageMeta } from "../utils/pagination.js";

/*
 * Response envelope used by every endpoint:
 *   success: { data, meta? }
 *   failure: { error: { code, message, details? } }   (see error-handler.ts)
 */
export const ok = <T>(res: Response, data: T, meta?: PageMeta | Record<string, unknown>) =>
  res.status(200).json(meta ? { data, meta } : { data });

export const created = <T>(res: Response, data: T) => res.status(201).json({ data });

export const noContent = (res: Response) => res.status(204).end();

/**
 * Caching for public, read-only content. Browsers always revalidate (max-age=0); the CDN keeps a copy
 * for `seconds` and may serve it stale for up to `seconds * 3` more while it refreshes in the background.
 * Keep it short: what is saved in the admin should reach the website within seconds.
 */
export const publicCache = (res: Response, seconds = 10) =>
  res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${seconds}, stale-while-revalidate=${seconds * 3}`);
