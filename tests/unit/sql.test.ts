import { describe, expect, it } from "vitest";
import { Where } from "../../src/shared/utils/sql.js";

describe("Where", () => {
  it("numbers placeholders in order and skips undefined filters", () => {
    const w = new Where().eq("status", "published").eq("page", undefined).has("types", "AI").in("id", ["a", "b"]);
    expect(w.sql).toBe("WHERE (status = $1) AND ($2 = ANY(types)) AND (id = ANY($3))");
    expect(w.params).toEqual(["published", "AI", ["a", "b"]]);
    expect(w.next(10)).toBe("$4");
  });

  it("escapes LIKE wildcards in search terms", () => {
    const w = new Where().search(["title", "body"], " 100%_done ");
    expect(w.sql).toBe("WHERE (title::text ILIKE $1 OR body::text ILIKE $2)");
    expect(w.params).toEqual(["%100\\%\\_done%", "%100\\%\\_done%"]);
  });

  it("produces no WHERE clause when empty", () => {
    expect(new Where().search(["title"], "  ").sql).toBe("");
  });
});
