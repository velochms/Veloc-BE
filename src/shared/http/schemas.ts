/* Reusable zod building blocks for request validation. */
import { z } from "zod";
import { SLUG_RE } from "../utils/strings.js";

export const idParam = z.object({ id: z.uuid("Invalid id") });
export const slugParam = z.object({ slug: z.string().regex(SLUG_RE, "Invalid slug").max(160) });

export const idsBody = z.object({ ids: z.array(z.uuid("Invalid id")).min(1, "Select at least one item").max(500) });

/** Text with surrounding whitespace removed. */
export const text = (max: number) => z.string().trim().max(max, `Must be at most ${max} characters`);
export const requiredText = (max: number, label = "This field") =>
  text(max).min(1, `${label} is required`);

/** Absolute http(s) URL, site path (/…), anchor, mailto: or tel:, or empty. */
export const link = (max = 2048) =>
  text(max).refine((v) => v === "" || /^(https?:\/\/|\/|#|mailto:|tel:)/.test(v), {
    message: "Use a full URL (https://…) or a site path (/…)",
  });

/** Image reference: absolute URL or site path. Data URLs are rejected (upload the file instead). */
export const imageUrl = () =>
  text(2048).refine((v) => v === "" || /^(https?:\/\/|\/)/.test(v), {
    message: "Upload the image or use a full URL (https://…)",
  });

export const slug = () => z.string().trim().toLowerCase().max(160).regex(SLUG_RE, "Use lowercase letters, numbers and hyphens only");

export const stringList = (maxItems: number, maxLen: number) =>
  z.array(text(maxLen)).max(maxItems).transform((list) => [...new Set(list.filter(Boolean))]);

/** Comma-separated or repeated query parameter, e.g. ?types=AI,Shopify or ?types=AI&types=Shopify. */
export const queryList = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) =>
    v === undefined
      ? undefined
      : (Array.isArray(v) ? v : v.split(","))
          .map((s) => s.trim())
          .filter(Boolean),
  );

export const queryBool = z
  .enum(["true", "false", "1", "0"])
  .optional()
  .transform((v) => (v === undefined ? undefined : v === "true" || v === "1"));

/** `?sort=title` or `?sort=-createdAt`, restricted to `allowed`. */
export const sortParam = <K extends string>(allowed: readonly K[]) =>
  z
    .string()
    .optional()
    .refine((v) => v === undefined || allowed.includes(v.replace(/^-/, "") as K), {
      message: `Sort by one of: ${allowed.join(", ")}`,
    })
    .transform((v) => (v ? { field: v.replace(/^-/, "") as K, desc: v.startsWith("-") } : undefined));

export const reorderBody = z.object({
  ids: z.array(z.uuid("Invalid id")).min(1).max(1000),
});
