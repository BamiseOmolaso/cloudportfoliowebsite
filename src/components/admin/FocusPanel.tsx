"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { Audience, Focus } from "@/content/focus";
import { Card, ErrorBanner, button, inputClass } from "./ui";
import { VERSIONS } from "./versions";

interface Item {
  key: string;
  kind: "project" | "post" | "cv";
  title: string;
  audience: Audience;
}

const CHOICES: { value: Focus; label: string; note: string }[] = [
  { value: "both", label: "Both", note: "Everyone sees the whole site." },
  {
    value: "cloud",
    label: "DevOps only",
    note: "Everyone sees the DevOps side. Data projects and pages are hidden.",
  },
  {
    value: "data",
    label: "Data only",
    note: "Everyone sees the data side. DevOps projects and pages are hidden.",
  },
];
const LINKS = [
  { path: "/for/devops", label: "DevOps version" },
  { path: "/for/data", label: "Data version" },
];
const KINDS = [
  { kind: "project", title: "Project pages" },
  { kind: "post", title: "Blog posts" },
  { kind: "cv", title: "CVs" },
] as const;

/**
 * One choice for the whole site: both sides, DevOps only or data only. With `full`, also the two
 * links that show one side to whoever opens them, and which side each project, post and CV is on.
 */
export default function FocusPanel({ full = false }: { full?: boolean }) {
  const [focus, setFocus] = useState<Focus | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/admin/focus");
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { focus: Focus; items: Item[] };
      setFocus(data.focus);
      setItems(data.items);
    } catch {
      setError("Could not load the site focus");
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (
    body: { focus?: Focus; marks?: Record<string, Audience> },
    done: string,
  ) => {
    setSaving(true);
    setMessage("");
    setError(null);
    try {
      const res = await fetch("/api/admin/focus", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error();
      if (body.focus) setFocus(body.focus);
      const marks = body.marks;
      if (marks)
        setItems((prev) =>
          prev.map((i) => ({ ...i, audience: marks[i.key] ?? i.audience })),
        );
      setMessage(done);
    } catch {
      setError("Could not save. Nothing was changed.");
    } finally {
      setSaving(false);
    }
  };

  const copy = async (path: string) => {
    const url = `${window.location.origin}${path}`;
    try {
      await navigator.clipboard.writeText(url);
      setMessage(`Copied ${url}`);
    } catch {
      setMessage(`Copy this address: ${url}`);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <ErrorBanner message={error} onRetry={focus ? undefined : load} />
      )}
      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1 basis-60">
            <h2 className="text-base font-semibold text-white">Site focus</h2>
            <p className="mt-1 text-sm text-gray-400">
              {CHOICES.find((c) => c.value === focus)?.note ?? "Loading"}
              {!full && focus && (
                <>
                  {" "}
                  <Link
                    href="/admin/focus"
                    className="text-gray-200 underline hover:text-white"
                  >
                    Links and details
                  </Link>
                </>
              )}
            </p>
          </div>
          <div
            role="group"
            aria-label="Site focus"
            className="flex flex-wrap gap-2"
          >
            {CHOICES.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-pressed={focus === c.value}
                disabled={!focus || saving}
                className={button(focus === c.value ? "primary" : "secondary")}
                onClick={() =>
                  focus !== c.value &&
                  save({ focus: c.value }, `Saved. ${c.note}`)
                }
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
        <p role="status" className="text-sm text-emerald-300">
          {message && <span className="mt-3 block">{message}</span>}
        </p>
      </Card>

      {full && (
        <>
          <Card className="p-5">
            <h2 className="text-base font-semibold text-white">
              Links for applications
            </h2>
            <p className="mb-4 mt-1 text-sm text-gray-400">
              Put one on a CV. Whoever opens it sees only that side until they
              close their browser, whatever the site focus is. Other visitors
              are not affected.
            </p>
            <ul className="divide-y divide-gray-800 rounded-lg border border-gray-800">
              {LINKS.map((l) => (
                <li
                  key={l.path}
                  className="flex flex-wrap items-center gap-3 px-3 py-3"
                >
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="text-sm font-medium text-white">{l.label}</p>
                    <p className="text-xs text-gray-500">{l.path}</p>
                  </div>
                  <button
                    type="button"
                    className={button("secondary")}
                    aria-label={`Copy the ${l.label} link`}
                    onClick={() => copy(l.path)}
                  >
                    Copy link
                  </button>
                  {/* Not a Next link: that would load it early and switch this browser over. */}
                  <a
                    className={button("ghost")}
                    href={l.path}
                    target="_blank"
                    rel="noopener"
                  >
                    Open ↗
                  </a>
                </li>
              ))}
            </ul>
            <p className="mt-4 flex flex-wrap items-center gap-3 text-sm text-gray-400">
              Opened one yourself?
              <a
                className={button("ghost")}
                href="/for/all"
                target="_blank"
                rel="noopener"
              >
                Go back to the normal site ↗
              </a>
            </p>
          </Card>
          {KINDS.map(({ kind, title }) => {
            const rows = items.filter((i) => i.kind === kind);
            if (rows.length === 0) return null;
            return (
              <Card key={kind} className="p-5">
                <h2 className="mb-4 text-base font-semibold text-white">
                  {title}
                </h2>
                <ul className="divide-y divide-gray-800 rounded-lg border border-gray-800">
                  {rows.map((i) => (
                    <li
                      key={i.key}
                      className="flex flex-wrap items-center gap-3 px-3 py-3"
                    >
                      <span className="min-w-0 flex-1 basis-48 text-sm text-white">
                        {i.title}
                      </span>
                      <select
                        className={`${inputClass} !w-auto`}
                        aria-label={`Show ${i.title} in`}
                        value={i.audience}
                        disabled={saving}
                        onChange={(e) =>
                          save(
                            {
                              marks: { [i.key]: e.target.value as Audience },
                            },
                            `Saved: ${i.title}`,
                          )
                        }
                      >
                        {VERSIONS.map((v) => (
                          <option key={v.value} value={v.value}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </li>
                  ))}
                </ul>
              </Card>
            );
          })}
          <p className="text-sm text-gray-400">
            Sections, project cards, timeline entries and other lists have the
            same choice under{" "}
            <Link
              href="/admin/pages"
              className="text-gray-200 underline hover:text-white"
            >
              Pages
            </Link>
            . The headline and intro of each version are under{" "}
            <Link
              href="/admin/pages/focus"
              className="text-gray-200 underline hover:text-white"
            >
              DevOps and data versions
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}
