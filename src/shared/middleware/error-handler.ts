import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { logger } from "../../config/logger.js";
import { AppError } from "../errors/app-error.js";
import { fieldErrors } from "../http/validate.js";

interface PgError {
  code?: string;
  constraint?: string;
  detail?: string;
}

/** Translates known error types to the API error envelope; logs and hides everything else. */
function toAppError(err: unknown): AppError | null {
  if (err instanceof AppError) return err;
  if (err instanceof ZodError) return new AppError(422, "VALIDATION_ERROR", "Validation failed", { fields: fieldErrors(err) });

  const e = err as { type?: string; status?: number; code?: string; field?: string } & PgError;

  // body-parser
  if (e.type === "entity.parse.failed") return new AppError(400, "INVALID_JSON", "Request body is not valid JSON");
  if (e.type === "entity.too.large") return new AppError(413, "PAYLOAD_TOO_LARGE", "Request body is too large");

  // multer
  if (e.code === "LIMIT_FILE_SIZE") return new AppError(413, "PAYLOAD_TOO_LARGE", "File is too large");
  if (e.code === "LIMIT_UNEXPECTED_FILE") return new AppError(400, "BAD_REQUEST", `Unexpected file field "${e.field}"`);

  // postgres
  if (e.code === "23505") {
    const field = /\((?:lower\()?(\w+)\)?\)=/.exec(e.detail ?? "")?.[1] ?? "value";
    return new AppError(409, "CONFLICT", `That ${field} is already in use`, { fields: { [field]: `This ${field} is already in use` } });
  }
  if (e.code === "23514" || e.code === "22P02" || e.code === "23502")
    return new AppError(422, "VALIDATION_ERROR", "A value is not valid for this field");
  if (e.code === "23503") return new AppError(409, "CONFLICT", "Referenced record does not exist");

  return null;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const appError = toAppError(err);
  if (!appError) {
    (req.log ?? logger).error({ err }, "Unhandled error");
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong" } });
    return;
  }
  if (appError.status >= 500) (req.log ?? logger).error({ err }, appError.message);
  res.status(appError.status).json({
    error: { code: appError.code, message: appError.message, ...(appError.details ? { details: appError.details } : {}) },
  });
};

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: `Route ${req.method} ${req.path} not found` } });
};
