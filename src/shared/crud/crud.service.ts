/*
 * Generic admin service: not-found handling, slug uniqueness, duplication and reordering
 * on top of a CrudRepository. Business rules specific to a resource live in its module.
 */
import { withTransaction } from "../../database/pool.js";
import { Errors } from "../errors/app-error.js";
import { Where } from "../utils/sql.js";
import type { CrudRepository } from "./crud.repository.js";
import type { BaseEntity, EntityInput, ListResult, SortSpec } from "./crud.types.js";

export interface AdminListQuery {
  page: number;
  limit: number;
  sort?: SortSpec;
}

export function createCrudService<T extends BaseEntity>(repo: CrudRepository<T>) {
  const { def } = repo;
  const slugOf = (data: Partial<EntityInput<T>>) =>
    def.slugField ? (data[def.slugField] as string | undefined) : undefined;

  async function assertSlugFree(slug: string | undefined, excludeId?: string) {
    if (slug && (await repo.slugExists(slug, excludeId))) {
      throw Errors.conflict(`A ${def.label.toLowerCase()} with this slug already exists`, {
        [def.slugField!]: "This slug is already in use",
      });
    }
  }

  /** "my-slug" -> "my-slug-copy", "my-slug-copy-2", … until free. */
  async function freeSlug(base: string) {
    let candidate = `${base}-copy`.slice(0, 160);
    for (let i = 2; await repo.slugExists(candidate); i++) candidate = `${base}-copy-${i}`.slice(0, 160);
    return candidate;
  }

  return {
    async list(where: Where, q: AdminListQuery): Promise<ListResult<T>> {
      return repo.findMany(where, { sort: q.sort, limit: q.limit, offset: (q.page - 1) * q.limit });
    },

    async get(id: string): Promise<T> {
      const item = await repo.findById(id);
      if (!item) throw Errors.notFound(def.label);
      return item;
    },

    async create(data: EntityInput<T>): Promise<T> {
      await assertSlugFree(slugOf(data));
      const input = { ...data } as Partial<EntityInput<T>> & { order?: number };
      if (def.orderable && !input.order) input.order = await repo.nextOrder();
      return repo.insert(input as Partial<EntityInput<T>>);
    },

    async update(id: string, patch: Partial<EntityInput<T>>): Promise<T> {
      await assertSlugFree(slugOf(patch), id);
      const item = await repo.update(id, patch);
      if (!item) throw Errors.notFound(def.label);
      return item;
    },

    async remove(ids: string[]): Promise<{ deleted: string[] }> {
      const deleted = await repo.deleteMany(ids);
      if (!deleted.length) throw Errors.notFound(def.label);
      return { deleted };
    },

    /** Copies an item as a draft: "(copy)" title, unique slug, placed last. */
    async duplicate(id: string): Promise<T> {
      const source = await repo.findById(id);
      if (!source) throw Errors.notFound(def.label);
      const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = source;
      const copy = rest as Record<string, unknown>;
      copy[def.titleField] = `${String(copy[def.titleField])} (copy)`;
      if (def.slugField) copy[def.slugField] = await freeSlug(String(copy[def.slugField]));
      if ("status" in copy) copy.status = "draft";
      if ("featured" in copy) copy.featured = false;
      if (def.orderable) copy.order = await repo.nextOrder();
      return repo.insert(copy as Partial<EntityInput<T>>);
    },

    /** Persists a manual order; `ids` is the full list in its new order. */
    async reorder(ids: string[]): Promise<{ updated: number }> {
      if (!def.orderable) throw Errors.badRequest(`${def.label} items cannot be reordered`);
      if (new Set(ids).size !== ids.length) throw Errors.validation({ ids: "Ids must be unique" });
      const updated = await withTransaction((tx) => repo.reorder(ids, tx));
      return { updated };
    },

    where: () => new Where(),
  };
}

export type CrudService<T extends BaseEntity> = ReturnType<typeof createCrudService<T>>;
