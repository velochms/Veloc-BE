/*
 * Vercel entry point. `npm run build` compiles src/ to dist/ with the project's own tsconfig;
 * this plain-JS file serves that output, so Vercel never re-compiles the TypeScript itself.
 * Every path is routed here by vercel.json. Long-running servers use dist/server.js instead.
 */
import { createApp } from "../dist/app.js";

export default createApp();
