import type { Audience } from "@/content/focus";

/** What the admin calls the versions of the site a thing can belong to. */
export const VERSIONS: { value: Audience; label: string }[] = [
  { value: "both", label: "Both versions" },
  { value: "cloud", label: "DevOps version" },
  { value: "data", label: "Data version" },
];
