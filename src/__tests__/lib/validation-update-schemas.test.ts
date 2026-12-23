/**
 * @jest-environment node
 *
 * An edit sends only what changed, so an update schema must never fill in a missing
 * field. A default here would unpublish a post or wipe its tags on the next save.
 */
import {
  blogPostCreateSchema,
  blogPostPatchSchema,
  blogPostUpdateSchema,
  newsletterCreateSchema,
  newsletterSendSchema,
  newsletterUpdateSchema,
  projectCreateSchema,
  projectUpdateSchema,
} from "@/lib/validation-schemas";

describe.each([
  ["blog post", blogPostUpdateSchema, { title: "x" }],
  ["project", projectUpdateSchema, { title: "x" }],
  ["newsletter", newsletterUpdateSchema, { subject: "x" }],
] as const)("%s update schema", (_name, schema, oneField) => {
  it("adds nothing to an empty change", () => {
    expect(schema.parse({})).toStrictEqual({});
  });

  it("keeps only the field that was sent", () => {
    expect(schema.parse(oneField)).toStrictEqual(oneField);
  });

  it("still checks a field that is sent", () => {
    expect(schema.safeParse({ status: "gone" }).success).toBe(false);
    expect(schema.safeParse({ content: "" }).success).toBe(false);
  });
});

describe.each([
  ["blog post", blogPostUpdateSchema, "tags"],
  ["project", projectUpdateSchema, "technologies"],
] as const)("%s update list", (_name, schema, key) => {
  it("can be emptied on purpose", () => {
    expect(schema.parse({ [key]: [] })).toStrictEqual({ [key]: [] });
  });

  it("is still limited", () => {
    expect(schema.safeParse({ [key]: Array(101).fill("x") }).success).toBe(
      false,
    );
    expect(schema.safeParse({ [key]: [1] }).success).toBe(false);
  });
});

describe("create schemas", () => {
  const entry = { title: "x", slug: "x", content: "x", author: "x" };

  it("start a new entry as a draft with an empty list", () => {
    expect(blogPostCreateSchema.parse(entry)).toStrictEqual({
      ...entry,
      status: "draft",
      tags: [],
    });
    expect(projectCreateSchema.parse(entry)).toStrictEqual({
      ...entry,
      status: "draft",
      technologies: [],
    });
    expect(
      newsletterCreateSchema.parse({ subject: "x", content: "x" }),
    ).toStrictEqual({ subject: "x", content: "x", status: "draft" });
  });
});

describe("values that must stay accepted or refused", () => {
  it.each([
    "2026-01-01T10:00:00.000Z",
    "2026-01-01T10:00:00Z",
    "2026-01-01T10:00Z",
  ])("accepts the time %s", (publishedAt) => {
    expect(blogPostPatchSchema.parse({ publishedAt })).toStrictEqual({
      publishedAt,
    });
  });

  it.each([
    "2026-01-01",
    "2026-01-01T10:00:00",
    "2026-01-01T10:00:00+01:00",
    "2026-02-30T00:00:00Z",
  ])("refuses the time %s", (publishedAt) => {
    const result = blogPostPatchSchema.safeParse({ publishedAt });
    expect(result.error?.issues[0].message).toBe("Invalid datetime");
  });

  it.each(["https://example.com/a.png", "http://localhost:3001/a.png"])(
    "accepts the image address %s",
    (cover_image) => {
      expect(blogPostUpdateSchema.safeParse({ cover_image }).success).toBe(
        true,
      );
    },
  );

  it.each(["/uploads/a.png", "example.com/a.png", ""])(
    "refuses the image address %j",
    (cover_image) => {
      expect(blogPostUpdateSchema.safeParse({ cover_image }).success).toBe(
        false,
      );
    },
  );

  it("accepts any hex id in the UUID shape, and nothing else", () => {
    const ok = (newsletterId: string) =>
      newsletterSendSchema.safeParse({ newsletterId }).success;

    expect(ok("12345678-1234-1234-1234-123456789012")).toBe(true);
    expect(ok("not-an-id")).toBe(false);
  });
});
