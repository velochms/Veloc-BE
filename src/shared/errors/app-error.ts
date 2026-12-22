/** An error with an HTTP status, a stable machine-readable code and optional details. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export type FieldErrors = Record<string, string>;

export const Errors = {
  badRequest: (message = "Bad request", details?: Record<string, unknown>) =>
    new AppError(400, "BAD_REQUEST", message, details),
  unauthorized: (message = "Authentication required") => new AppError(401, "UNAUTHORIZED", message),
  forbidden: (message = "You do not have permission to do this") => new AppError(403, "FORBIDDEN", message),
  notFound: (what = "Resource") => new AppError(404, "NOT_FOUND", `${what} not found`),
  conflict: (message: string, fields?: FieldErrors) =>
    new AppError(409, "CONFLICT", message, fields ? { fields } : undefined),
  validation: (fields: FieldErrors, message = "Validation failed") =>
    new AppError(422, "VALIDATION_ERROR", message, { fields }),
  tooManyRequests: (message = "Too many requests, please try again later") =>
    new AppError(429, "RATE_LIMITED", message),
  unavailable: (message: string) => new AppError(503, "SERVICE_UNAVAILABLE", message),
  upstream: (message: string) => new AppError(502, "UPSTREAM_ERROR", message),
};
