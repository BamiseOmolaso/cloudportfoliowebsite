import { z } from "zod";

// The length is checked first, on its own, so an oversized list is refused with one error
// without looking at its items. Zod 4.6.6 and later also stops early for
// `z.array(z.string()).max()`; this keeps that true whatever the library does.
const textList = z
  .array(z.unknown())
  .max(100, "No more than 100 items")
  .pipe(z.array(z.string()));

// A UTC time, with or without seconds. Zod 4's `.datetime()` alone requires the seconds.
const isoDateTime = z.union(
  [z.iso.datetime(), z.iso.datetime({ precision: -1 })],
  { error: "Invalid datetime" },
);

const entryStatus = z.enum(["draft", "published", "scheduled"]);
const newsletterStatus = z.enum(["draft", "scheduled", "sent"]);

// Each `...Fields` object has no defaults: the update schema is built from it, because Zod 4
// fills in a default even inside `.partial()`, which would overwrite what an edit left out.
// Blog Post Schemas
const blogPostFields = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title must be less than 200 characters"),
  slug: z
    .string()
    .min(1, "Slug is required")
    .regex(
      /^[a-z0-9-]+$/,
      "Slug must contain only lowercase letters, numbers, and hyphens",
    ),
  content: z.string().min(1, "Content is required"),
  excerpt: z
    .string()
    .max(500, "Excerpt must be less than 500 characters")
    .optional()
    .nullable(),
  cover_image: z
    .string()
    .url("Cover image must be a valid URL")
    .optional()
    .nullable(),
  meta_title: z
    .string()
    .max(60, "Meta title must be less than 60 characters")
    .optional()
    .nullable(),
  meta_description: z
    .string()
    .max(160, "Meta description must be less than 160 characters")
    .optional()
    .nullable(),
  tags: textList,
  author: z
    .string()
    .min(1, "Author is required")
    .max(100, "Author name must be less than 100 characters"),
  status: entryStatus,
});

export const blogPostCreateSchema = blogPostFields.extend({
  tags: textList.default([]),
  status: entryStatus.default("draft"),
});

export const blogPostUpdateSchema = blogPostFields.partial();

export const blogPostPatchSchema = z.object({
  status: z.enum(["draft", "published", "scheduled"]).optional(),
  publishedAt: isoDateTime.optional().nullable(),
});

// Project Schemas
const projectFields = z.object({
  title: z
    .string()
    .min(1, "Title is required")
    .max(200, "Title must be less than 200 characters"),
  slug: z
    .string()
    .min(1, "Slug is required")
    .regex(
      /^[a-z0-9-]+$/,
      "Slug must contain only lowercase letters, numbers, and hyphens",
    ),
  excerpt: z
    .string()
    .max(500, "Excerpt must be less than 500 characters")
    .optional()
    .nullable(),
  content: z.string().min(1, "Content is required"),
  cover_image: z
    .string()
    .url("Cover image must be a valid URL")
    .optional()
    .nullable(),
  meta_title: z
    .string()
    .max(60, "Meta title must be less than 60 characters")
    .optional()
    .nullable(),
  meta_description: z
    .string()
    .max(160, "Meta description must be less than 160 characters")
    .optional()
    .nullable(),
  technologies: textList,
  github_url: z
    .string()
    .url("GitHub URL must be a valid URL")
    .optional()
    .nullable(),
  live_url: z
    .string()
    .url("Live URL must be a valid URL")
    .optional()
    .nullable(),
  author: z
    .string()
    .min(1, "Author is required")
    .max(100, "Author name must be less than 100 characters"),
  status: entryStatus,
});

export const projectCreateSchema = projectFields.extend({
  technologies: textList.default([]),
  status: entryStatus.default("draft"),
});

export const projectUpdateSchema = projectFields.partial();

export const projectPatchSchema = z.object({
  status: z.enum(["draft", "published", "scheduled"]).optional(),
  publishedAt: isoDateTime.optional().nullable(),
});

// Newsletter Schemas
const newsletterFields = z.object({
  subject: z
    .string()
    .min(1, "Subject is required")
    .max(200, "Subject must be less than 200 characters"),
  content: z.string().min(1, "Content is required"),
  status: newsletterStatus,
  scheduled_for: isoDateTime.optional().nullable(),
});

export const newsletterCreateSchema = newsletterFields.extend({
  status: newsletterStatus.default("draft"),
});

export const newsletterUpdateSchema = newsletterFields.partial();

// Newsletter Send Schema
export const newsletterSendSchema = z.object({
  newsletterId: z.string().guid("Newsletter ID must be a valid UUID"),
});
