/*
 * Vercel entry point. `npm run build` compiles src/ to dist/ with the project's own tsconfig;
 * this plain-JS file serves that output, so Vercel never re-compiles the TypeScript itself.
 * Every path is routed here by vercel.json. Long-running servers use dist/server.js instead.
 *
 * If the app cannot start (usually a missing or invalid environment variable), every request
 * gets a 500 naming the problem (variable names only, never values) instead of Vercel's
 * opaque FUNCTION_INVOCATION_FAILED page. The full error is also in the function logs.
 */
let handler;
try {
  const { createApp } = await import("../dist/app.js");
  handler = createApp();
} catch (err) {
  console.error("VELOC API failed to start:", err);
  const message = err instanceof Error ? err.message : String(err);
  handler = (_req, res) => {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: { code: "SERVER_MISCONFIGURED", message } }));
  };
}

export default handler;
