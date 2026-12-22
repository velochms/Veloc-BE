/*
 * Updates the five website articles (matched by slug) with the content in
 * seeds/content.data.ts: title, category, excerpt, body, read time and SEO fields.
 * Other posts, status, featured flags and publish dates are left untouched.
 * Run once after upgrading from the placeholder article bodies:  npm run db:sync-insights
 */
import { withTransaction } from "../pool.js";
import { insights } from "../seeds/content.data.js";
import { run } from "./run.js";

await run(async () => {
  await withTransaction(async (tx) => {
    for (const p of insights) {
      const { rowCount } = await tx.query(
        `UPDATE insights
            SET title = $2, category = $3, excerpt = $4, body = $5, read_time = $6, seo_title = $7, seo_description = $8
          WHERE slug = $1`,
        [p.slug, p.title, p.category, p.excerpt, p.body, p.readTime, p.seoTitle, p.seoDescription],
      );
      console.log(`  ${rowCount ? "→ updated" : "· not found"}  ${p.slug}`);
    }
  });
  console.log("✔ Insights synced");
});
