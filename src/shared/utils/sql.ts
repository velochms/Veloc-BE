/*
 * Tiny helper for building parameterised WHERE clauses.
 * Column names and SQL fragments come from code only; every value goes through a $n placeholder.
 *
 *   const w = new Where().eq("status", "published").raw("? = ANY(types)", "AI");
 *   pool.query(`SELECT * FROM projects ${w.sql}`, w.params)
 */
export class Where {
  private readonly clauses: string[] = [];
  readonly params: unknown[] = [];

  /** Adds `fragment`, replacing each `?` with the next positional parameter. */
  raw(fragment: string, ...values: unknown[]): this {
    let i = 0;
    const sql = fragment.replace(/\?/g, () => {
      if (i >= values.length) throw new Error(`Missing value for placeholder in: ${fragment}`);
      this.params.push(values[i++]);
      return `$${this.params.length}`;
    });
    this.clauses.push(`(${sql})`);
    return this;
  }

  eq(column: string, value: unknown): this {
    return value === undefined ? this : this.raw(`${column} = ?`, value);
  }

  in(column: string, values: readonly unknown[] | undefined): this {
    return values && values.length ? this.raw(`${column} = ANY(?)`, values) : this;
  }

  /** Array column contains the value. */
  has(column: string, value: string | undefined): this {
    return value === undefined ? this : this.raw(`? = ANY(${column})`, value);
  }

  /** Case-insensitive substring match across several text columns. */
  search(columns: readonly string[], term: string | undefined): this {
    const q = term?.trim();
    if (!q || !columns.length) return this;
    const like = `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    const params = columns.map(() => like);
    return this.raw(columns.map((c) => `${c}::text ILIKE ?`).join(" OR "), ...params);
  }

  /** The next placeholder index, for appending LIMIT/OFFSET after the WHERE params. */
  next(value: unknown): string {
    this.params.push(value);
    return `$${this.params.length}`;
  }

  get sql(): string {
    return this.clauses.length ? `WHERE ${this.clauses.join(" AND ")}` : "";
  }
}
