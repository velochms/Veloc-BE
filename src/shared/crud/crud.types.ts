export interface BaseEntity {
  id: string;
  createdAt: Date | string;
  updatedAt: Date | string;
}

/** Writable fields of an entity (everything except id and timestamps). */
export type EntityInput<T extends BaseEntity> = Omit<T, keyof BaseEntity>;

/**
 * Describes how an API entity maps to a table. Keys are camelCase API field names; values are
 * column names. Every column/SQL string here is trusted code, never user input.
 */
export interface ResourceDefinition<T extends BaseEntity> {
  table: string;
  /** Singular, human-readable name for messages ("Project"). */
  label: string;
  columns: { [K in keyof EntityInput<T>]-?: string };
  /** Columns stored as jsonb (values are JSON-encoded on write). */
  jsonColumns?: readonly (keyof EntityInput<T>)[];
  /** Columns matched by the `q` search parameter. */
  searchColumns: readonly string[];
  /** API sort keys allowed in `?sort=`, mapped to columns. */
  sortable: Record<string, string>;
  /** ORDER BY used when no sort is requested. */
  defaultOrder: string;
  /** Unique slug column (API field name), if the entity has one. */
  slugField?: keyof EntityInput<T> & string;
  /** Field used for "(copy)" when duplicating. */
  titleField: keyof EntityInput<T> & string;
  /** Entity has a manual `order` (sort_order) column. */
  orderable?: boolean;
}

export interface ListResult<T> {
  items: T[];
  total: number;
}

export interface SortSpec {
  field: string;
  desc: boolean;
}
