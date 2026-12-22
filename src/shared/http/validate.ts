import type { z } from "zod";
import { Errors, type FieldErrors } from "../errors/app-error.js";

/** Converts zod issues to `{ "field.path": "message" }` (first message per field). */
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? issue.path.join(".") : "_";
    out[key] ??= issue.message;
  }
  return out;
}

/** Parses `input` with `schema` or throws a 422 with per-field messages. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw Errors.validation(fieldErrors(result.error));
  return result.data;
}
