/**
 * Which sections each public page is made of, in their default order, and how the admin
 * panel's choices (show / hide, move up / down) are applied to them.
 *
 * The choice for a page is stored as one row in `site_content`: key "layout.<page>", value
 * a JSON list such as [{"id":"work","visible":false},{"id":"tools","visible":true}]. The
 * list's order is the page's order. No row means "the default order and visibility".
 * Sections that are pinned (the page's opening) always come first and are always shown.
 */

export type PageKey = "home" | "about" | "learning" | "platform" | "contact";

export interface SectionDef {
  id: string;
  label: string;
  description: string;
  /** Stays at the top of the page, shown, and cannot be moved or hidden. */
  pinned?: boolean;
  /** Off until it is switched on in the admin. */
  hiddenByDefault?: boolean;
}

export const SECTIONS: Record<PageKey, SectionDef[]> = {
  home: [
    {
      id: "hero",
      label: "Hero",
      description: "The headline, intro and the two buttons.",
      pinned: true,
    },
    {
      id: "tracks",
      label: "Choose a path",
      description: "Two doors: the data projects and the cloud projects.",
    },
    {
      id: "platform",
      label: "The platform",
      description: "This site's platform, with its diagram and three steps.",
    },
    {
      id: "work",
      label: "Projects",
      description: "The three featured projects.",
    },
    {
      id: "timeline",
      label: "Timeline",
      description: "The newest three entries, with a link to the rest.",
    },
    {
      id: "contact",
      label: "Contact",
      description: "The closing call to action and copy-email button.",
    },
    // Off to keep Home short. Each can be switched on at Admin > Pages > Home.
    {
      id: "tools",
      label: "Technical tools",
      description: "The moving row of tool logos.",
      hiddenByDefault: true,
    },
    {
      id: "results",
      label: "Numbers",
      description: "The headline figures.",
      hiddenByDefault: true,
    },
    {
      id: "pipeline",
      label: "Commit to production",
      description: "The deployment pipeline you can run.",
      hiddenByDefault: true,
    },
    {
      id: "patterns",
      label: "Infrastructure patterns",
      description: "Two patterns, with a link to the rest.",
      hiddenByDefault: true,
    },
    {
      id: "posts",
      label: "Latest posts",
      description: "The newest blog posts.",
      hiddenByDefault: true,
    },
    {
      id: "youtube",
      label: "YouTube",
      description: "The teaching channel.",
      hiddenByDefault: true,
    },
  ],
  about: [
    {
      id: "record",
      label: "Experience and certifications",
      description: "Where I have worked and what I hold.",
    },
    {
      id: "clinical",
      label: "Why a doctor",
      description: "The clinical habits that carry into operations.",
    },
    {
      id: "contact",
      label: "Contact",
      description: "The closing call to action.",
    },
  ],
  learning: [
    {
      id: "active",
      label: "Active projects",
      description: "What I am building now.",
    },
    {
      id: "hosting",
      label: "Hosting",
      description: "Vercel, then AWS, then my own Kubernetes.",
    },
    {
      id: "labs",
      label: "How the labs are built",
      description:
        "The AI-native way of working, and the DevOps lab in numbers.",
    },
    {
      id: "timeline",
      label: "Timeline",
      description: "From medicine to now, newest first.",
    },
    {
      id: "journey",
      label: "Terraform journey",
      description: "From one server to a production stack.",
    },
    {
      id: "patterns",
      label: "Infrastructure patterns",
      description: "Every pattern, drawn.",
    },
  ],
  platform: [
    {
      id: "proof",
      label: "Figures",
      description: "The measured figures under the diagram.",
    },
    {
      id: "release",
      label: "How a change goes live",
      description: "From pull request to Argo CD.",
    },
    {
      id: "pipeline",
      label: "Run the pipeline",
      description: "The release pipeline a visitor can run.",
    },
    {
      id: "layers",
      label: "What I built",
      description: "One card for each layer, with its guide.",
    },
    {
      id: "decisions",
      label: "Kubernetes decisions",
      description: "Each choice and the reason for it.",
    },
    {
      id: "broke",
      label: "Incidents",
      description: "What happened, the cause and the fix.",
    },
  ],
  contact: [
    {
      id: "clientWork",
      label: "Client work line",
      description: "The sentence that says I take on client work.",
      hiddenByDefault: true,
    },
  ],
};

export const PAGE_KEYS = Object.keys(SECTIONS) as PageKey[];
export const isPageKey = (v: string): v is PageKey =>
  (PAGE_KEYS as string[]).includes(v);

export const layoutKey = (page: PageKey) => `layout.${page}`;

export interface SectionState {
  id: string;
  visible: boolean;
}

/** Turn a stored value (JSON text, or already parsed) into a list of entries, ignoring anything malformed. */
function entriesOf(stored: unknown): SectionState[] {
  let value = stored;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(value)) return [];
  return value.flatMap((e) =>
    e && typeof e === "object" && typeof (e as SectionState).id === "string"
      ? [
          {
            id: (e as SectionState).id,
            visible: (e as SectionState).visible !== false,
          },
        ]
      : [],
  );
}

/**
 * The page's sections in the order to show them, each with whether to show it. Pinned
 * sections come first and are always visible. Unknown or repeated ids in the stored value
 * are dropped, and a section the stored value does not mention (one added to the site
 * since) goes at the end, shown unless it is hidden by default.
 */
export function resolveSections(
  page: PageKey,
  stored?: unknown,
): SectionState[] {
  const defs = SECTIONS[page];
  const known = new Map(defs.map((d) => [d.id, d]));
  const pinned = defs
    .filter((d) => d.pinned)
    .map((d) => ({ id: d.id, visible: true }));

  const seen = new Set(pinned.map((p) => p.id));
  const ordered: SectionState[] = [];
  for (const e of entriesOf(stored)) {
    if (!known.has(e.id) || seen.has(e.id)) continue;
    seen.add(e.id);
    ordered.push(e);
  }
  for (const d of defs) {
    if (!seen.has(d.id))
      ordered.push({ id: d.id, visible: !d.hiddenByDefault });
  }
  return [...pinned, ...ordered];
}

export const isDefaultLayout = (
  page: PageKey,
  layout: SectionState[],
): boolean => {
  const base = resolveSections(page);
  return (
    base.length === layout.length &&
    base.every(
      (b, i) => b.id === layout[i].id && b.visible === layout[i].visible,
    )
  );
};

/** Is a section currently shown on a page? */
export const isShown = (layout: SectionState[], id: string): boolean =>
  layout.find((s) => s.id === id)?.visible ?? false;
