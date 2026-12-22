import { z } from "zod";
import { sortParam } from "../http/schemas.js";

/** Common admin list params: ?page=&limit=&q=&sort=. Modules `.extend()` it with their filters. */
export const adminListQuery = <K extends string>(sortKeys: readonly K[]) =>
  z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(500).default(50),
    q: z.string().trim().max(200).optional(),
    sort: sortParam(sortKeys),
  });
