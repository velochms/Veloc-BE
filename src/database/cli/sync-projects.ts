/*
 * Fills existing projects (matched by slug) with the case-study content in
 * seeds/content.data.ts: heading, summary, year, client, industry, product type, services,
 * technology, hero video, overview, requirements, solution, key features, gallery, live
 * link and SEO. Name, tagline, types, thumbnail, order, featured and status are kept.
 * Also renames three slugs that never matched the website's URLs.
 * Run after migration 003:  npm run db:sync-projects
 */
import { withTransaction } from "../pool.js";
import { projects } from "../seeds/content.data.js";
import { run } from "./run.js";

/** Old seed slug -> slug used by the website. */
const RENAMED: Record<string, string> = { "crypto-hub": "cryptohub", gameshub: "game-web", peerme: "peer-me" };

await run(async () => {
  await withTransaction(async (tx) => {
    for (const [from, to] of Object.entries(RENAMED)) {
      const { rowCount } = await tx.query(
        "UPDATE projects SET slug = $2 WHERE slug = $1 AND NOT EXISTS (SELECT 1 FROM projects WHERE slug = $2)",
        [from, to],
      );
      if (rowCount) console.log(`  → renamed  ${from} → ${to}`);
    }
    for (const p of projects) {
      const { rowCount } = await tx.query(
        `UPDATE projects
            SET headline = $2, summary = $3, year = $4, client = $5, category = $6, label = $7, services = $8,
                technologies = $9, hero_video = $10, overview = $11, challenge = $12, delivered = $13,
                features = $14, gallery = $15, live_url = $16, seo_title = $17, seo_description = $18
          WHERE slug = $1`,
        [p.slug, p.headline, p.summary, p.year, p.client, p.category, p.label, p.services, p.technologies, p.heroVideo,
          p.overview, p.challenge, p.delivered, JSON.stringify(p.features), JSON.stringify(p.gallery), p.liveUrl, p.seoTitle, p.seoDescription],
      );
      console.log(`  ${rowCount ? "→ updated" : "· not found"}  ${p.slug}`);
    }
  });
  console.log("✔ Projects synced");
});
