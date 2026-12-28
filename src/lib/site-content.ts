import { cache } from "react";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { withOverrides } from "@/content/editable";
import { FOCUS_KEY, VIEW_COOKIE, focusOf, isFocus } from "@/content/focus";
import { withEdits } from "@/content/lists";
import { contact, profile, record } from "@/content/portfolio";

/** The version chosen by a /for/devops or /for/data link, if the visitor opened one. */
async function linkedView(): Promise<Record<string, string>> {
  try {
    const view = (await cookies()).get(VIEW_COOKIE)?.value;
    return isFocus(view) ? { [FOCUS_KEY]: view } : {};
  } catch {
    return {}; // no visitor: a script or a test
  }
}

/**
 * The text edited in the admin panel, as { path: text }. If the database cannot be
 * reached the site shows the text in the code, so a database problem never takes a
 * page down. Cached for the length of one request.
 */
export const getOverrides = cache(async (): Promise<Record<string, string>> => {
  const view = await linkedView();
  try {
    const rows = await db.siteContent.findMany();
    return {
      ...Object.fromEntries(rows.map((r) => [r.key, r.value])),
      ...view,
    };
  } catch (error) {
    console.error("Could not read edited site text:", error);
    return view;
  }
});

import {
  forFocus,
  isShown,
  layoutKey,
  resolveSections,
  type PageKey,
  type SectionState,
} from "@/content/sections";

/** A page's sections in the order the admin chose, from the edits already read for this request. */
export const layoutFor = (
  page: PageKey,
  overrides: Record<string, string>,
): SectionState[] =>
  forFocus(
    page,
    resolveSections(page, overrides[layoutKey(page)]),
    focusOf(overrides),
  );

/**
 * The contact section's text. The sentence about client work is left out completely (not just
 * hidden) unless it is switched on, because this text is sent to the browser.
 */
export function contactFor(overrides: Record<string, string>): typeof contact {
  const all = withEdits("contact", contact, overrides);
  // The YouTube channel teaches cloud, so the data version leaves it out.
  const content =
    focusOf(overrides) === "data"
      ? { ...all, links: all.links.filter((l) => l.label !== "YouTube") }
      : all;
  return isShown(layoutFor("contact", overrides), "clientWork")
    ? content
    : { ...content, clientWork: "" };
}

/** The record's headings, with the GMC line left out unless it is switched on. */
export function recordFor(overrides: Record<string, string>): typeof record {
  const content = withEdits("record", record, overrides);
  return isShown(layoutFor("about", overrides), "registration")
    ? content
    : { ...content, registration: "" };
}

/** The location shown in every footer: the one saved in the admin, or the default. */
export const footerLocation = (overrides: Record<string, string>): string =>
  withOverrides("profile", { location: profile.location }, overrides).location;
