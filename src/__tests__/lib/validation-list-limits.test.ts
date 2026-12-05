/**
 * @jest-environment node
 *
 * An unlimited list lets one oversized request build an error for every bad item
 * (GHSA-mrhx-c7xc-m3w5). In Zod 3, `.max()` alone still checks every item, so the
 * length has to be rejected before the items are looked at.
 */
import {
  blogPostCreateSchema,
  projectCreateSchema,
} from "@/lib/validation-schemas";

const cases = [
  ["blog tags", blogPostCreateSchema.shape.tags],
  ["project technologies", projectCreateSchema.shape.technologies],
] as const;

describe.each(cases)("%s list", (_name, schema) => {
  it("accepts 100 items", () => {
    expect(schema.safeParse(Array(100).fill("x")).success).toBe(true);
  });

  it("rejects 101 items", () => {
    expect(schema.safeParse(Array(101).fill("x")).success).toBe(false);
  });

  it("reports one error for a huge list of bad items, without checking each", () => {
    const result = schema.safeParse(Array(10000).fill(1));

    expect(result.success).toBe(false);
    expect(result.error?.issues).toHaveLength(1);
    expect(result.error?.issues[0].code).toBe("too_big");
  });

  it("still rejects an item that is not text", () => {
    expect(schema.safeParse(["ok", 1]).success).toBe(false);
  });

  it("defaults to an empty list", () => {
    expect(schema.parse(undefined)).toEqual([]);
  });
});
