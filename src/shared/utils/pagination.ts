import { z } from "zod";

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export const paginationSchema = (maxLimit = 100, defaultLimit = 20) =>
  z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
  });

export const toOffset = ({ page, limit }: { page: number; limit: number }) => (page - 1) * limit;

export const pageMeta = (page: number, limit: number, total: number): PageMeta => ({
  page,
  limit,
  total,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});
