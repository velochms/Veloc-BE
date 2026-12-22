import { pool } from "../../database/pool.js";

type StatusCounts = Record<string, number> & { total: number };

/** Counts per status for one content table. Table names are fixed in code. */
async function contentCounts(table: string): Promise<StatusCounts> {
  const { rows } = await pool.query<{ status: string; count: number }>(
    `SELECT status, count(*) AS count FROM ${table} GROUP BY status`,
  );
  const counts: StatusCounts = { total: 0 };
  for (const r of rows) {
    counts[r.status] = r.count;
    counts.total += r.count;
  }
  return counts;
}

async function leadStats() {
  const [{ rows: byStatus }, { rows: byType }, { rows: totals }, { rows: daily }] = await Promise.all([
    pool.query<{ key: string; count: number }>("SELECT status AS key, count(*) AS count FROM leads GROUP BY status"),
    pool.query<{ key: string; count: number }>("SELECT type AS key, count(*) AS count FROM leads GROUP BY type"),
    pool.query<{ total: number; last7Days: number; last30Days: number }>(
      `SELECT count(*) AS total,
              count(*) FILTER (WHERE created_at >= now() - interval '7 days') AS "last7Days",
              count(*) FILTER (WHERE created_at >= now() - interval '30 days') AS "last30Days"
       FROM leads`,
    ),
    // One row per day for the last 30 days, including days without leads.
    pool.query<{ date: string; count: number }>(
      `SELECT d::date::text AS date, count(l.id) AS count
       FROM generate_series(CURRENT_DATE - 29, CURRENT_DATE, interval '1 day') AS d
       LEFT JOIN leads l ON l.created_at >= d AND l.created_at < d + interval '1 day'
       GROUP BY d ORDER BY d`,
    ),
  ]);
  const toMap = (rows: { key: string; count: number }[]) => Object.fromEntries(rows.map((r) => [r.key, r.count]));
  return { ...totals[0]!, byStatus: toMap(byStatus), byType: toMap(byType), daily };
}

async function recentLeads(limit = 5) {
  const { rows } = await pool.query(
    `SELECT id, type, name, email, company, subject, status, created_at AS "createdAt"
     FROM leads ORDER BY created_at DESC LIMIT $1`,
    [limit],
  );
  return rows;
}

export const dashboardService = {
  async summary() {
    const [projects, testimonials, insights, faqs, pricing, leads, recent] = await Promise.all([
      contentCounts("projects"),
      contentCounts("testimonials"),
      contentCounts("insights"),
      contentCounts("faqs"),
      contentCounts("pricing_plans"),
      leadStats(),
      recentLeads(),
    ]);
    return { content: { projects, testimonials, insights, faqs, pricing }, leads, recentLeads: recent };
  },
};
