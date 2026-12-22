// Copies non-TypeScript assets (SQL migrations, email logo) into dist/ after `tsc`.
import { cpSync } from "node:fs";

cpSync("src/database/migrations", "dist/database/migrations", { recursive: true });
cpSync("src/shared/mail/assets", "dist/shared/mail/assets", { recursive: true });
console.log("Copied SQL migrations and email assets to dist/");
