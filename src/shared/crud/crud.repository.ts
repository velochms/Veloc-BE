/*
 * Generic repository: parameterised CRUD SQL generated from a ResourceDefinition.
 * Module repositories spread this and add their own queries (e.g. public listings).
 */
import { pool, type Queryable } from "../../database/pool.js";
import type { Where } from "../utils/sql.js";
import type { BaseEntity, EntityInput, ListResult, ResourceDefinition, SortSpec } from "./crud.types.js";

export function createRepository<T extends BaseEntity>(def: ResourceDefinition<T>) {
  const entries = Object.entries(def.columns) as [string, string][];
  const columnOf = new Map(entries);
  const jsonFields = new Set<string>((def.jsonColumns ?? []) as readonly string[]);

  /** SELECT list aliasing every column to its API field name. */
  const select = [
    "id",
    ...entries.map(([field, column]) => (field === column ? column : `${column} AS "${field}"`)),
    `created_at AS "createdAt"`,
    `updated_at AS "updatedAt"`,
  ].join(", ");

  /** Keeps only known fields, returning [columns, values] ready for SQL. */
  function toColumns(data: Partial<EntityInput<T>>) {
    const cols: string[] = [];
    const values: unknown[] = [];
    for (const [field, value] of Object.entries(data)) {
      const column = columnOf.get(field);
      if (!column || value === undefined) continue;
      cols.push(column);
      values.push(jsonFields.has(field) ? JSON.stringify(value) : value);
    }
    return { cols, values };
  }

  const orderBy = (sort?: SortSpec) => {
    const column = sort && def.sortable[sort.field];
    return column ? `${column} ${sort.desc ? "DESC" : "ASC"} NULLS LAST, id` : def.defaultOrder;
  };

  const repo = {
    def,
    select,

    async findMany(
      where: Where,
      opts: { sort?: SortSpec; limit?: number; offset?: number; order?: string } = {},
      db: Queryable = pool,
    ): Promise<ListResult<T>> {
      const limit = opts.limit !== undefined ? ` LIMIT ${where.next(opts.limit)}` : "";
      const offset = opts.offset ? ` OFFSET ${where.next(opts.offset)}` : "";
      const { rows } = await db.query<T & { _total: number }>(
        `SELECT ${select}, count(*) OVER() AS "_total" FROM ${def.table} ${where.sql}
         ORDER BY ${opts.order ?? orderBy(opts.sort)}${limit}${offset}`,
        where.params,
      );
      const total = rows[0]?._total ?? 0;
      return { items: rows.map(({ _total, ...item }) => item as unknown as T), total };
    },

    async findOne(where: Where, db: Queryable = pool): Promise<T | null> {
      const { rows } = await db.query<T & Record<string, unknown>>(`SELECT ${select} FROM ${def.table} ${where.sql} LIMIT 1`, where.params);
      return rows[0] ?? null;
    },

    async findById(id: string, db: Queryable = pool): Promise<T | null> {
      const { rows } = await db.query<T & Record<string, unknown>>(`SELECT ${select} FROM ${def.table} WHERE id = $1`, [id]);
      return rows[0] ?? null;
    },

    async insert(data: Partial<EntityInput<T>>, db: Queryable = pool): Promise<T> {
      const { cols, values } = toColumns(data);
      const placeholders = values.map((_, i) => `$${i + 1}`).join(", ");
      const { rows } = await db.query<T & Record<string, unknown>>(
        cols.length
          ? `INSERT INTO ${def.table} (${cols.join(", ")}) VALUES (${placeholders}) RETURNING ${select}`
          : `INSERT INTO ${def.table} DEFAULT VALUES RETURNING ${select}`,
        values,
      );
      return rows[0]!;
    },

    async update(id: string, patch: Partial<EntityInput<T>>, db: Queryable = pool): Promise<T | null> {
      const { cols, values } = toColumns(patch);
      if (!cols.length) return repo.findById(id, db);
      const sets = cols.map((c, i) => `${c} = $${i + 2}`).join(", ");
      const { rows } = await db.query<T & Record<string, unknown>>(
        `UPDATE ${def.table} SET ${sets} WHERE id = $1 RETURNING ${select}`,
        [id, ...values],
      );
      return rows[0] ?? null;
    },

    /** Deletes the given ids; returns the ids that existed. */
    async deleteMany(ids: string[], db: Queryable = pool): Promise<string[]> {
      const { rows } = await db.query<{ id: string }>(`DELETE FROM ${def.table} WHERE id = ANY($1::uuid[]) RETURNING id`, [ids]);
      return rows.map((r) => r.id);
    },

    async slugExists(slug: string, excludeId?: string, db: Queryable = pool): Promise<boolean> {
      if (!def.slugField) return false;
      const column = columnOf.get(def.slugField)!;
      const { rows } = await db.query(`SELECT 1 FROM ${def.table} WHERE ${column} = $1 AND ($2::uuid IS NULL OR id <> $2) LIMIT 1`, [
        slug,
        excludeId ?? null,
      ]);
      return rows.length > 0;
    },

    /** Next `order` value, so new items go to the end of manually ordered lists. */
    async nextOrder(db: Queryable = pool): Promise<number> {
      const { rows } = await db.query<{ next: number }>(`SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM ${def.table}`);
      return rows[0]?.next ?? 1;
    },

    /** Sets sort_order = position (1-based) for the given ids, in one statement. */
    async reorder(ids: string[], db: Queryable = pool): Promise<number> {
      const { rowCount } = await db.query(
        `UPDATE ${def.table} AS t SET sort_order = v.position
         FROM unnest($1::uuid[]) WITH ORDINALITY AS v(id, position)
         WHERE t.id = v.id`,
        [ids],
      );
      return rowCount ?? 0;
    },
  };
  return repo;
}

export type CrudRepository<T extends BaseEntity> = ReturnType<typeof createRepository<T>>;
