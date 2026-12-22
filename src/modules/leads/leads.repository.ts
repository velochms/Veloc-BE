import { pool, type Queryable } from "../../database/pool.js";
import type { SortSpec } from "../../shared/crud/crud.types.js";
import type { Where } from "../../shared/utils/sql.js";
import type { Lead, LeadReply, NewLead } from "./leads.types.js";

const REPLIES = `COALESCE((
  SELECT json_agg(json_build_object(
    'id', r.id, 'subject', r.subject, 'message', r.message, 'templateId', r.template_id,
    'sentAt', r.sent_at, 'sentBy', r.sent_by, 'mode', r.mode) ORDER BY r.sent_at)
  FROM lead_replies r WHERE r.lead_id = l.id), '[]'::json)`;

const SELECT = `l.id, l.type, l.name, l.email, l.phone, l.company, l.stage, l.subject, l.service, l.message,
  l.budget, l.details, l.source, l.status, l.notes, l.assignee,
  l.created_at AS "createdAt", l.updated_at AS "updatedAt", ${REPLIES} AS replies`;

const SORTABLE: Record<string, string> = { createdAt: "l.created_at", updatedAt: "l.updated_at", name: "l.name", status: "l.status" };

export const LEAD_SEARCH_COLUMNS = ["l.name", "l.email", "l.company", "l.subject", "l.message", "l.phone"] as const;

export const leadsRepository = {
  async findMany(where: Where, opts: { sort?: SortSpec; limit: number; offset: number }) {
    const column = opts.sort && SORTABLE[opts.sort.field];
    const order = column ? `${column} ${opts.sort!.desc ? "DESC" : "ASC"}, l.id` : "l.created_at DESC, l.id";
    const limit = where.next(opts.limit);
    const offset = where.next(opts.offset);
    const { rows } = await pool.query<Lead & { _total: number }>(
      `SELECT ${SELECT}, count(*) OVER() AS "_total" FROM leads l ${where.sql} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`,
      where.params,
    );
    return { items: rows.map(({ _total, ...lead }) => lead as Lead), total: rows[0]?._total ?? 0 };
  },

  async findById(id: string, db: Queryable = pool): Promise<Lead | null> {
    const { rows } = await db.query<Lead & Record<string, unknown>>(`SELECT ${SELECT} FROM leads l WHERE l.id = $1`, [id]);
    return rows[0] ?? null;
  },

  async insert(lead: NewLead): Promise<{ id: string }> {
    const { rows } = await pool.query<{ id: string }>(
      `INSERT INTO leads (type, name, email, phone, company, stage, subject, service, message, budget, details, source, ip_address, user_agent)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14) RETURNING id`,
      [
        lead.type,
        lead.name,
        lead.email,
        lead.phone,
        lead.company,
        lead.stage,
        lead.subject,
        lead.service,
        lead.message,
        lead.budget,
        JSON.stringify(lead.details),
        lead.source,
        lead.ipAddress,
        lead.userAgent,
      ],
    );
    return rows[0]!;
  },

  async update(id: string, patch: Partial<Pick<Lead, "status" | "notes" | "assignee">>, db: Queryable = pool) {
    const sets: string[] = [];
    const values: unknown[] = [id];
    for (const key of ["status", "notes", "assignee"] as const) {
      if (patch[key] === undefined) continue;
      values.push(patch[key]);
      sets.push(`${key} = $${values.length}`);
    }
    if (!sets.length) return true;
    const { rowCount } = await db.query(`UPDATE leads SET ${sets.join(", ")} WHERE id = $1`, values);
    return (rowCount ?? 0) > 0;
  },

  async deleteMany(ids: string[]): Promise<string[]> {
    const { rows } = await pool.query<{ id: string }>("DELETE FROM leads WHERE id = ANY($1::uuid[]) RETURNING id", [ids]);
    return rows.map((r) => r.id);
  },

  async insertReply(
    leadId: string,
    reply: Omit<LeadReply, "id" | "sentAt"> & { providerId: string | null; sentById: string },
    db: Queryable,
  ) {
    await db.query(
      `INSERT INTO lead_replies (lead_id, subject, message, template_id, mode, provider_id, sent_by, sent_by_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [leadId, reply.subject, reply.message, reply.templateId, reply.mode, reply.providerId, reply.sentBy, reply.sentById],
    );
    // First reply moves a new lead into the pipeline.
    await db.query("UPDATE leads SET status = 'contacted' WHERE id = $1 AND status = 'new'", [leadId]);
  },
};
