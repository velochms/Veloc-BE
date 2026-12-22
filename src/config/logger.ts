import { pino } from "pino";
import { env } from "./env.js";

export const logger = pino({
  level: env.LOG_LEVEL ?? (env.isTest ? "silent" : env.isProd ? "info" : "debug"),
  base: { service: "veloc-backend" },
  redact: {
    paths: ["req.headers.authorization", "req.headers.cookie", "req.headers['x-api-key']", "*.password", "*.passwordHash"],
    censor: "[redacted]",
  },
  ...(env.isProd || env.isTest
    ? {}
    : { transport: { target: "pino-pretty", options: { colorize: true, translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname,service" } } }),
});
