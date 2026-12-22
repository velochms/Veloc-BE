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

/** CDN/browser caching for public, read-only content. */
export const publicCache = (res: Response, seconds = 60) =>
  res.setHeader("Cache-Control", `public, max-age=${seconds}, s-maxage=${seconds * 5}, stale-while-revalidate=${seconds * 10}`);
